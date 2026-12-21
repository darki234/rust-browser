package dev.rustbrowser

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.util.concurrent.Executors

data class Bookmark(val url: String, val title: String)
data class Visit(val url: String, val title: String, val time: Long)
data class SavedTab(val url: String, val title: String)

val DEFAULT_BOOKMARKS = listOf(
    Bookmark("https://www.youtube.com/", "YouTube"),
    Bookmark("https://ya.ru/", "Яндекс"),
    Bookmark("https://ru.wikipedia.org/", "Википедия"),
    Bookmark("https://github.com/", "GitHub"),
)

/** Поисковые системы — те же, что у настольной версии. */
val ENGINES = listOf(
    Triple("google", "Google", "https://www.google.com/search?q="),
    Triple("yandex", "Яндекс", "https://yandex.ru/search/?text="),
    Triple("duckduckgo", "DuckDuckGo", "https://duckduckgo.com/?q="),
)

data class SearchShortcut(
    val name: String,
    val keywords: List<String>,
    val homeUrl: String,
    val searchUrl: String = "",
    val enabled: Boolean = true,
)

private fun shortcut(name: String, words: String, home: String, search: String = "") =
    SearchShortcut(name, words.split(',').map(String::trim).filter(String::isNotEmpty), home, search)

fun defaultSearchShortcuts() = listOf(
    shortcut("ВКонтакте", "вк, вконтакте, vk, vkontakte", "https://vk.com/", "https://vk.com/search?c[q]={query}"),
    shortcut("YouTube", "ютуб, ютубе, ютюб, youtube, youtube.com", "https://www.youtube.com/", "https://www.youtube.com/results?search_query={query}"),
    shortcut("Google", "гугл, google", "https://www.google.com/", "https://www.google.com/search?q={query}"),
    shortcut("Яндекс", "яндекс, yandex", "https://yandex.ru/", "https://yandex.ru/search/?text={query}"),
    shortcut("DuckDuckGo", "duckduckgo, дакдакго", "https://duckduckgo.com/", "https://duckduckgo.com/?q={query}"),
    shortcut("Википедия", "википедия, вики, wikipedia, wiki", "https://ru.wikipedia.org/", "https://ru.wikipedia.org/w/index.php?search={query}"),
    shortcut("GitHub", "github, github.com, гитхаб", "https://github.com/", "https://github.com/search?q={query}"),
    shortcut("Google Карты", "google maps, гугл карты, карты, карта, maps", "https://maps.google.com/", "https://www.google.com/maps/search/?api=1&query={query}"),
    shortcut("Яндекс Карты", "яндекс карты, yandex maps", "https://yandex.ru/maps/", "https://yandex.ru/maps/?text={query}"),
    shortcut("Twitch", "твич, twitch", "https://www.twitch.tv/", "https://www.twitch.tv/search?term={query}"),
    shortcut("Reddit", "реддит, reddit", "https://www.reddit.com/", "https://www.reddit.com/search/?q={query}"),
    shortcut("X / Twitter", "твиттер, twitter", "https://x.com/", "https://x.com/search?q={query}"),
    shortcut("Instagram", "инстаграм, инста, instagram, insta", "https://www.instagram.com/"),
    shortcut("TikTok", "тикток, tiktok", "https://www.tiktok.com/", "https://www.tiktok.com/search?q={query}"),
    shortcut("Telegram", "телеграм, телега, telegram, tg", "https://web.telegram.org/"),
    shortcut("Facebook", "фейсбук, facebook, fb", "https://www.facebook.com/", "https://www.facebook.com/search/top?q={query}"),
    shortcut("LinkedIn", "linkedin, линкедин", "https://www.linkedin.com/", "https://www.linkedin.com/search/results/all/?keywords={query}"),
    shortcut("Pinterest", "pinterest, пинтерест", "https://www.pinterest.com/", "https://www.pinterest.com/search/pins/?q={query}"),
    shortcut("Amazon", "amazon, амазон", "https://www.amazon.com/", "https://www.amazon.com/s?k={query}"),
    shortcut("Ozon", "ozon, озон", "https://www.ozon.ru/", "https://www.ozon.ru/search/?text={query}"),
    shortcut("Wildberries", "wildberries, вайлдберриз, wb", "https://www.wildberries.ru/", "https://www.wildberries.ru/catalog/0/search.aspx?search={query}"),
    shortcut("Avito", "авито, avito", "https://www.avito.ru/", "https://www.avito.ru/all?q={query}"),
    shortcut("AliExpress", "aliexpress, алиэкспресс", "https://www.aliexpress.com/", "https://www.aliexpress.com/wholesale?SearchText={query}"),
    shortcut("Steam", "steam, стим", "https://store.steampowered.com/", "https://store.steampowered.com/search/?term={query}"),
    shortcut("Spotify", "spotify, спотифай", "https://open.spotify.com/", "https://open.spotify.com/search/{query}"),
    shortcut("Netflix", "netflix, нетфликс", "https://www.netflix.com/"),
    shortcut("Rutube", "rutube, рутуб", "https://rutube.ru/", "https://rutube.ru/search/?query={query}"),
    shortcut("Gmail", "gmail, джимейл", "https://mail.google.com/"),
    shortcut("Microsoft Bing", "bing, бинг", "https://www.bing.com/", "https://www.bing.com/search?q={query}"),
)

private data class SearchMatch(
    val shortcut: SearchShortcut,
    val start: Int,
    val length: Int,
    val quality: Int,
    val aliasChars: Int,
)

private const val EN_LAYOUT_KEYS = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`"
private const val RU_LAYOUT_KEYS = "йцукенгшщзхъфывапролджэячсмитьбюё"

/** Переключает токен между русской ЙЦУКЕН и английской QWERTY раскладками. */
private fun keyboardLayoutSwap(word: String): String? {
    val from = when {
        word.all { it in RU_LAYOUT_KEYS } -> RU_LAYOUT_KEYS
        word.all { it in EN_LAYOUT_KEYS } -> EN_LAYOUT_KEYS
        else -> return null
    }
    val to = if (from == RU_LAYOUT_KEYS) EN_LAYOUT_KEYS else RU_LAYOUT_KEYS
    val converted = StringBuilder(word.length)
    for (char in word) {
        val index = from.indexOf(char)
        if (index < 0) return null
        converted.append(to[index])
    }
    return converted.toString()
}

/** Damerau–Levenshtein: соседняя перестановка, вставка, удаление и замена — по одной правке. */
private fun shortcutEditDistance(left: String, right: String): Int {
    val a = left.toCharArray()
    val b = right.toCharArray()
    val d = Array(a.size + 1) { IntArray(b.size + 1) }
    for (i in 0..a.size) d[i][0] = i
    for (j in 0..b.size) d[0][j] = j
    for (i in 1..a.size) for (j in 1..b.size) {
        val cost = if (a[i - 1] == b[j - 1]) 0 else 1
        d[i][j] = minOf(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
        if (i > 1 && j > 1 && a[i - 1] == b[j - 2] && a[i - 2] == b[j - 1]) {
            d[i][j] = minOf(d[i][j], d[i - 2][j - 2] + 1)
        }
    }
    return d[a.size][b.size]
}

/** Короткие слова разрешаем только с соседней перестановкой («ютбу» → «ютуб»). */
private fun isAdjacentTransposition(input: String, alias: String): Boolean {
    if (input.length != alias.length) return false
    val different = input.indices.filter { input[it] != alias[it] }
    if (different.size != 2) return false
    val i = different[0]
    return different[1] == i + 1 && input[i] == alias[i + 1] && input[i + 1] == alias[i]
}

/** Координаты физической клавиши в русской раскладке со смещением рядов. */
private fun russianKeyPosition(key: Char): Pair<Int, Int>? {
    val index = RU_LAYOUT_KEYS.indexOf(key)
    if (index < 0) return null
    val row = when (index) { in 0..11 -> 0; in 12..22 -> 1; else -> 2 }
    val column = when (row) { 0 -> index; 1 -> index - 12; else -> index - 23 }
    return row to (column * 2 + row)
}

/** Одна русская опечатка по соседней клавише; короткие латинские слова не угадываем. */
private fun nearbyRussianKeyTypo(input: String, alias: String): Boolean {
    if (input.length != alias.length || !input.all { it in RU_LAYOUT_KEYS } || !alias.all { it in RU_LAYOUT_KEYS }) return false
    val different = input.indices.filter { input[it] != alias[it] }
    if (different.size != 1) return false
    val i = different[0]
    val a = russianKeyPosition(input[i]) ?: return false
    val b = russianKeyPosition(alias[i]) ?: return false
    val rowGap = kotlin.math.abs(a.first - b.first)
    val columnGap = kotlin.math.abs(a.second - b.second)
    return rowGap == 0 && columnGap <= 4 || rowGap == 1 && columnGap <= 3
}

/** Замены/пропуски ищем только у маркеров от пяти букв — с защитой коротких слов. */
private fun shortcutTypoDistance(input: String, alias: String): Int? {
    val maxLength = maxOf(input.length, alias.length)
    if (maxLength <= 4) return if (isAdjacentTransposition(input, alias) || nearbyRussianKeyTypo(input, alias)) 1 else null
    val allowed = if (maxLength <= 10) 1 else 2
    val distance = shortcutEditDistance(input, alias)
    return distance.takeIf { it in 1..allowed }
}

private fun validSearchShortcut(s: SearchShortcut): Boolean =
    s.name.isNotBlank() && s.name.length <= 50 && s.keywords.size <= 12 && s.keywords.any { it.isNotBlank() } &&
        listOf(s.homeUrl, s.searchUrl).all { it.isEmpty() || (it.startsWith("https://") || it.startsWith("http://")) && it.length <= 2048 && it.none { c -> c.isWhitespace() } } &&
        s.homeUrl.isNotEmpty() && "{query}" !in s.homeUrl && (s.searchUrl.isEmpty() || "{query}" in s.searchUrl)

private fun sanitizeSearchShortcuts(list: List<SearchShortcut>) = list.take(60).map { s ->
    s.copy(name = s.name.trim().take(50), keywords = s.keywords.map { it.trim().take(60) }.filter { it.isNotEmpty() }.take(12))
}.filter(::validSearchShortcut)

private fun smartSearchUrl(input: String, shortcuts: List<SearchShortcut>): String? {
    val words = input.trim().split(Regex("\\s+")).filter { it.isNotEmpty() }
    val normalized = words.map { it.trim { c -> !c.isLetterOrDigit() }.lowercase(java.util.Locale.ROOT) }
    var best: SearchMatch? = null
    for (shortcut in shortcuts.filter { it.enabled && validSearchShortcut(it) }) {
        for (keyword in shortcut.keywords) {
            val alias = keyword.trim().split(Regex("\\s+")).map { it.trim { c -> !c.isLetterOrDigit() }.lowercase(java.util.Locale.ROOT) }.filter(String::isNotEmpty)
            val count = alias.size
            if (count == 0 || count > words.size) continue
            val aliasChars = alias.sumOf { it.length }
            for (start in 0..(words.size - count)) {
                var quality = 0
                var typoWords = 0
                var matches = true
                for (offset in 0 until count) {
                    val typed = normalized[start + offset]
                    val expected = alias[offset]
                    if (typed == expected) continue
                    val canBeLayout = typed.length >= 4 && expected.length >= 4
                    if (canBeLayout && (keyboardLayoutSwap(typed) == expected || keyboardLayoutSwap(expected) == typed)) {
                        quality += 1
                    } else {
                        val distance = shortcutTypoDistance(typed, expected)
                        if (distance == null) {
                            matches = false
                            break
                        }
                        typoWords++
                        quality += 2 + distance
                    }
                }
                if (!matches || typoWords > 1) continue
                val old = best
                val better = when {
                    old == null -> true
                    count != old.length -> count > old.length
                    quality != old.quality -> quality < old.quality
                    aliasChars != old.aliasChars -> aliasChars > old.aliasChars
                    else -> start < old.start
                }
                if (better) best = SearchMatch(shortcut, start, count, quality, aliasChars)
            }
        }
    }
    val match = best ?: return null
    val query = (words.take(match.start) + words.drop(match.start + match.length)).joinToString(" ")
    if (query.isBlank() || match.shortcut.searchUrl.isEmpty()) return match.shortcut.homeUrl
    return match.shortcut.searchUrl.replace("{query}", java.net.URLEncoder.encode(query, "UTF-8"))
}

/**
 * Настройки, закладки, история и сеанс — JSON-файлы в папке приложения.
 * Пишутся в отдельном потоке: интерфейс никогда не ждёт диска.
 */
class Store(private val dir: File) {
    private val io = Executors.newSingleThreadExecutor()

    // ---------- настройки (Compose следит за ними и перерисовывает экран) ----------
    var theme by mutableStateOf("auto")          // auto | light | dark | amoled
    var engine by mutableStateOf("google")
    var searchShortcuts by mutableStateOf(defaultSearchShortcuts())
    var adblock by mutableStateOf(true)
    var darkSites by mutableStateOf(true)        // тёмная тема для сайтов силами движка
    /** Автоматический обмен при возвращении в приложение и поиск компьютера в локальной сети. */
    var autoSync by mutableStateOf(true)
    var syncBookmarks by mutableStateOf(true)
    var syncHistory by mutableStateOf(true)
    var syncPasswords by mutableStateOf(true)
    var syncSentTabs by mutableStateOf(true)
    var accent by mutableStateOf(0)
    var blockedTotal by mutableStateOf(0L)
    /** Когда историю очистили (секунды Unix) — как history_cleared у компьютера: старое не вернётся из облака. */
    var historyCleared = 0L

    val bookmarks = mutableStateListOf<Bookmark>()
    /** Вкладки, отправленные между телефоном и компьютером (раздел синхронизации sent_tabs). */
    var sentTabs = JSONArray()
    /** Пришедшие сюда и уже открытые — второй раз не откроются. */
    val sentHandled = HashSet<String>()
    val history = mutableStateListOf<Visit>()

    init {
        read("settings.json")?.let { s ->
            theme = s.optString("theme", theme)
            engine = s.optString("engine", engine).let { if (it == "bing") ENGINES.first().first else it }
            s.optJSONArray("searchShortcuts")?.let { array ->
                searchShortcuts = (0 until array.length()).mapNotNull { i ->
                    array.optJSONObject(i)?.let { item ->
                        val words = item.optJSONArray("keywords") ?: JSONArray()
                        SearchShortcut(
                            item.optString("name"),
                            (0 until words.length()).map { words.optString(it) },
                            item.optString("homeUrl"), item.optString("searchUrl"), item.optBoolean("enabled", true),
                        )
                    }
                }.take(60).filter(::validSearchShortcut)
            }
            adblock = s.optBoolean("adblock", adblock)
            darkSites = s.optBoolean("darkSites", darkSites)
            autoSync = s.optBoolean("autoSync", autoSync)
            syncBookmarks = s.optBoolean("syncBookmarks", syncBookmarks)
            syncHistory = s.optBoolean("syncHistory", syncHistory)
            syncPasswords = s.optBoolean("syncPasswords", syncPasswords)
            syncSentTabs = s.optBoolean("syncSentTabs", syncSentTabs)
            accent = s.optInt("accent", accent)
            blockedTotal = s.optLong("blockedTotal", 0)
            historyCleared = s.optLong("historyCleared", 0)
        }
        readArray("bookmarks.json")?.let { a ->
            for (i in 0 until a.length()) a.optJSONObject(i)?.let { bookmarks += Bookmark(it.optString("url"), it.optString("title")) }
        }
        if (!File(dir, "bookmarks.json").exists()) bookmarks += DEFAULT_BOOKMARKS
        readArray("sent_tabs.json")?.let { sentTabs = it }
        readArray("sent_handled.json")?.let { a -> for (i in 0 until a.length()) sentHandled += a.optString(i) }
        readArray("history.json")?.let { a ->
            for (i in 0 until a.length()) a.optJSONObject(i)?.let { history += Visit(it.optString("url"), it.optString("title"), it.optLong("time")) }
        }
    }

    fun searchUrl(query: String): String {
        smartSearchUrl(query, searchShortcuts)?.let { return it }
        val base = ENGINES.firstOrNull { it.first == engine }?.third ?: ENGINES[0].third
        return base + java.net.URLEncoder.encode(query, "UTF-8")
    }

    fun saveSearchShortcuts(list: List<SearchShortcut>) {
        searchShortcuts = sanitizeSearchShortcuts(list)
        saveSettings()
    }

    fun saveSettings() {
        val json = JSONObject()
            .put("theme", theme).put("engine", engine).put("adblock", adblock)
            .put("darkSites", darkSites).put("autoSync", autoSync)
            .put("syncBookmarks", syncBookmarks).put("syncHistory", syncHistory)
            .put("syncPasswords", syncPasswords).put("syncSentTabs", syncSentTabs)
            .put("searchShortcuts", JSONArray().apply { searchShortcuts.forEach { shortcut ->
                put(JSONObject().put("name", shortcut.name).put("keywords", JSONArray(shortcut.keywords))
                    .put("homeUrl", shortcut.homeUrl).put("searchUrl", shortcut.searchUrl).put("enabled", shortcut.enabled))
            } })
            .put("accent", accent).put("blockedTotal", blockedTotal)
            .put("historyCleared", historyCleared)
        write("settings.json", json.toString())
    }

    /** Плитки остались те, что телефон поставил сам, — пользователь их не трогал. */
    fun bookmarksAreDefaults() = bookmarks.toList() == DEFAULT_BOOKMARKS

    fun replaceBookmarks(list: List<Bookmark>) {
        bookmarks.clear(); bookmarks.addAll(list); saveBookmarks()
    }

    fun replaceHistory(list: List<Visit>, cleared: Long) {
        history.clear(); history.addAll(list.take(5000))
        historyCleared = maxOf(historyCleared, cleared)
        saveSettings(); saveHistorySoon()
    }

    fun replaceSentTabs(list: JSONArray) {
        sentTabs = list
        write("sent_tabs.json", list.toString())
    }

    fun markHandled(ids: Collection<String>) {
        sentHandled += ids
        write("sent_handled.json", JSONArray(sentHandled.toList()).toString())
    }

    /** «На компьютер»: запись в sent_tabs, при синхронизации вкладка откроется на компьютере. */
    fun addSentTab(url: String, title: String, device: String) {
        val id = ByteArray(8).also { java.security.SecureRandom().nextBytes(it) }.joinToString("") { "%02x".format(it) }
        sentTabs.put(JSONObject().put("id", id).put("url", url).put("title", title).put("from", device)
            .put("to", "pc").put("time", System.currentTimeMillis() / 1000))
        write("sent_tabs.json", sentTabs.toString())
    }

    fun isBookmarked(url: String) = bookmarks.any { it.url == url }

    fun toggleBookmark(url: String, title: String) {
        val i = bookmarks.indexOfFirst { it.url == url }
        if (i >= 0) bookmarks.removeAt(i) else bookmarks += Bookmark(url, title.ifBlank { url })
        saveBookmarks()
    }

    fun removeBookmark(b: Bookmark) { bookmarks.remove(b); saveBookmarks() }

    private fun saveBookmarks() {
        val a = JSONArray()
        bookmarks.forEach { a.put(JSONObject().put("url", it.url).put("title", it.title)) }
        write("bookmarks.json", a.toString())
    }

    /** Посещение: тот же адрес подряд не дублируется, журнал — до 3000 записей. */
    fun addVisit(url: String, title: String) {
        if (!url.startsWith("http")) return
        val last = history.firstOrNull()
        if (last?.url == url) {
            if (title.isNotBlank() && last.title != title) history[0] = last.copy(title = title)
        } else {
            history.add(0, Visit(url, title, System.currentTimeMillis()))
            if (history.size > 3000) history.removeRange(3000, history.size)
        }
        saveHistorySoon()
    }

    fun clearHistory() {
        history.clear(); write("history.json", "[]")
        historyCleared = System.currentTimeMillis() / 1000 // на компьютерах она тоже очистится
        saveSettings()
    }

    private val main = android.os.Handler(android.os.Looper.getMainLooper())
    private var historyQueued = false

    /** Журнал пишется пачкой через 3 секунды после перехода, а не на каждый переход. */
    private fun saveHistorySoon() {
        if (historyQueued) return
        historyQueued = true
        main.postDelayed({
            historyQueued = false
            val a = JSONArray()
            history.forEach { a.put(JSONObject().put("url", it.url).put("title", it.title).put("time", it.time)) }
            write("history.json", a.toString())
        }, 3000)
    }

    // ---------- сеанс: открытые вкладки ----------
    fun saveSession(tabs: List<SavedTab>, active: Int) {
        val a = JSONArray()
        tabs.forEach { a.put(JSONObject().put("url", it.url).put("title", it.title)) }
        write("session.json", JSONObject().put("tabs", a).put("active", active).toString())
    }

    fun loadSession(): Pair<List<SavedTab>, Int> {
        val s = read("session.json") ?: return emptyList<SavedTab>() to 0
        val a = s.optJSONArray("tabs") ?: JSONArray()
        val tabs = (0 until a.length()).mapNotNull { a.optJSONObject(it) }.map { SavedTab(it.optString("url"), it.optString("title")) }
        return tabs to s.optInt("active", 0)
    }

    private fun read(name: String): JSONObject? = runCatching { JSONObject(File(dir, name).readText()) }.getOrNull()
    private fun readArray(name: String): JSONArray? = runCatching { JSONArray(File(dir, name).readText()) }.getOrNull()
    private fun write(name: String, text: String) = io.execute {
        // сначала во временный файл: оборвавшаяся запись не испортит старый
        val tmp = File(dir, "$name.tmp")
        tmp.writeText(text)
        tmp.renameTo(File(dir, name))
    }
}
