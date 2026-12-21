package dev.rustbrowser.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.rustbrowser.Browser
import dev.rustbrowser.SearchShortcut

@Composable
fun SearchFiltersList(b: Browser, p: Palette) {
    val store = b.store
    var editing by remember { mutableStateOf<Pair<Int?, SearchShortcut?>?>(null) }
    Column(Modifier.fillMaxSize().background(p.bg)) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Text("Ключевые слова ведут на сайт; близкие опечатки и неверная раскладка тоже распознаются. Для поиска используйте {query}.", color = p.muted, fontSize = 12.sp, modifier = Modifier.weight(1f))
            TextButton(onClick = { editing = null to null }) { Text("Добавить", color = p.accent) }
        }
        LazyColumn(contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            itemsIndexed(store.searchShortcuts, key = { i, item -> "$i:${item.name}" }) { index, filter ->
                Column(Modifier.fillMaxWidth().background(p.surface2, androidx.compose.foundation.shape.RoundedCornerShape(18.dp)).padding(14.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(filter.name, color = p.text, fontSize = 15.sp)
                            Text(filter.keywords.joinToString(", "), color = p.muted, fontSize = 12.sp)
                        }
                        TextButton(onClick = { editing = index to filter }) { Text("Изменить", color = p.accent) }
                        Switch(filter.enabled, { enabled ->
                            store.saveSearchShortcuts(store.searchShortcuts.toMutableList().also { it[index] = filter.copy(enabled = enabled) })
                        })
                    }
                }
            }
        }
    }
    editing?.let { (index, item) ->
        SearchShortcutEditor(item, onClose = { editing = null }, onDelete = {
            if (index != null) store.saveSearchShortcuts(store.searchShortcuts.filterIndexed { i, _ -> i != index })
            editing = null
        }, onSave = { updated ->
            val next = store.searchShortcuts.toMutableList()
            if (index == null) next += updated else next[index] = updated
            store.saveSearchShortcuts(next)
            editing = null
        })
    }
}

@Composable
private fun SearchShortcutEditor(
    initial: SearchShortcut?,
    onClose: () -> Unit,
    onDelete: () -> Unit,
    onSave: (SearchShortcut) -> Unit,
) {
    var name by remember(initial) { mutableStateOf(initial?.name.orEmpty()) }
    var keywords by remember(initial) { mutableStateOf(initial?.keywords?.joinToString(", ").orEmpty()) }
    var home by remember(initial) { mutableStateOf(initial?.homeUrl.orEmpty()) }
    var search by remember(initial) { mutableStateOf(initial?.searchUrl.orEmpty()) }
    var enabled by remember(initial) { mutableStateOf(initial?.enabled ?: true) }
    var error by remember { mutableStateOf("") }
    AlertDialog(
        onDismissRequest = onClose,
        title = { Text(if (initial == null) "Новый фильтр" else "Изменить фильтр") },
        text = {
            Column(Modifier.heightIn(max = 480.dp).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                androidx.compose.material3.OutlinedTextField(name, { name = it }, label = { Text("Название") }, singleLine = true)
                androidx.compose.material3.OutlinedTextField(keywords, { keywords = it }, label = { Text("Ключевые слова через запятую") }, supportingText = { Text("Например: вк, vk, в контакте") })
                androidx.compose.material3.OutlinedTextField(home, { home = it }, label = { Text("Главная страница") }, singleLine = true)
                androidx.compose.material3.OutlinedTextField(search, { search = it }, label = { Text("Шаблон поиска") }, supportingText = { Text("Необязательно. Вставьте {query} на место запроса") })
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("Фильтр включён", modifier = Modifier.weight(1f))
                    Switch(enabled, { enabled = it })
                }
                if (error.isNotEmpty()) Text(error, color = Color(0xFFE5484D), fontSize = 12.sp)
            }
        },
        confirmButton = {
            TextButton(onClick = {
                val terms = keywords.split(',').map(String::trim).filter(String::isNotEmpty)
                val validHome = home.startsWith("https://") || home.startsWith("http://")
                val validSearch = search.isBlank() || ((search.startsWith("https://") || search.startsWith("http://")) && "{query}" in search)
                if (name.isBlank() || terms.isEmpty() || !validHome || !validSearch || home.any(Char::isWhitespace) || search.any(Char::isWhitespace)) {
                    error = "Проверьте название, ключевые слова и URL. Для поиска нужен {query}."
                } else {
                    onSave(SearchShortcut(name.trim().take(50), terms.take(12).map { it.take(60) }, home.trim(), search.trim(), enabled))
                }
            }) { Text("Сохранить") }
        },
        dismissButton = {
            Row {
                if (initial != null) TextButton(onClick = onDelete) { Text("Удалить", color = Color(0xFFE5484D)) }
                Spacer(Modifier.width(4.dp))
                TextButton(onClick = onClose) { Text("Отмена") }
            }
        },
    )
}
