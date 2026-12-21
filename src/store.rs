//! Закладки, история и настройки: хранение в JSON-файлах.

use std::{
    collections::{BTreeMap, HashMap, HashSet},
    fs,
    path::PathBuf,
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{de::DeserializeOwned, Deserialize, Serialize};

const MAX_HISTORY: usize = 5000;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Bookmark {
    pub title: String,
    pub url: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Visit {
    pub url: String,
    pub title: String,
    /// Время посещения, секунды Unix.
    pub time: u64,
}

/// Своё сочетание клавиш: действие, код клавиши (VK), модификаторы (1 Ctrl, 2 Shift, 4 Alt), подпись.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Shortcut {
    pub action: String,
    pub key: u32,
    pub mods: u8,
    pub label: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct CustomButton {
    pub name: String,
    pub url: String,
}

/// Фильтр адресной строки: совпавшее ключевое слово ведёт на сайт или его поиск.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SearchShortcut {
    pub name: String,
    pub keywords: Vec<String>,
    pub home_url: String,
    /// Пусто — открывать главную; иначе URL-шаблон, куда подставляется кодированный запрос.
    pub search_url: String,
    #[serde(default = "default_enabled")]
    pub enabled: bool,
}

fn default_enabled() -> bool { true }

fn preset(name: &str, keywords: &str, home_url: &str, search_url: &str) -> SearchShortcut {
    SearchShortcut {
        name: name.into(),
        keywords: keywords.split(',').map(str::trim).filter(|s| !s.is_empty()).map(str::to_owned).collect(),
        home_url: home_url.into(),
        search_url: search_url.into(),
        enabled: true,
    }
}

pub fn default_search_shortcuts() -> Vec<SearchShortcut> {
    vec![
        preset("ВКонтакте", "вк, вконтакте, vk, vkontakte", "https://vk.com/", "https://vk.com/search?c[q]={query}"),
        preset("YouTube", "ютуб, ьтуб, ютубе, ютюб, youtube, youtube.com", "https://www.youtube.com/", "https://www.youtube.com/results?search_query={query}"),
        preset("Google", "гугл, google", "https://www.google.com/", "https://www.google.com/search?q={query}"),
        preset("Яндекс", "яндекс, yandex", "https://yandex.ru/", "https://yandex.ru/search/?text={query}"),
        preset("DuckDuckGo", "duckduckgo, дакдакго", "https://duckduckgo.com/", "https://duckduckgo.com/?q={query}"),
        preset("Википедия", "википедия, вики, wikipedia, wiki", "https://ru.wikipedia.org/", "https://ru.wikipedia.org/w/index.php?search={query}"),
        preset("GitHub", "github, github.com, гитхаб", "https://github.com/", "https://github.com/search?q={query}"),
        preset("Google Карты", "google maps, гугл карты, карты, карта, maps", "https://maps.google.com/", "https://www.google.com/maps/search/?api=1&query={query}"),
        preset("Яндекс Карты", "яндекс карты, yandex maps", "https://yandex.ru/maps/", "https://yandex.ru/maps/?text={query}"),
        preset("Twitch", "твич, twitch", "https://www.twitch.tv/", "https://www.twitch.tv/search?term={query}"),
        preset("Reddit", "реддит, reddit", "https://www.reddit.com/", "https://www.reddit.com/search/?q={query}"),
        preset("X / Twitter", "твиттер, twitter", "https://x.com/", "https://x.com/search?q={query}"),
        preset("Instagram", "инстаграм, инста, instagram, insta", "https://www.instagram.com/", ""),
        preset("TikTok", "тикток, tiktok", "https://www.tiktok.com/", "https://www.tiktok.com/search?q={query}"),
        preset("Telegram", "телеграм, телега, telegram, tg", "https://web.telegram.org/", ""),
        preset("Facebook", "фейсбук, facebook, fb", "https://www.facebook.com/", "https://www.facebook.com/search/top?q={query}"),
        preset("LinkedIn", "linkedin, линкедин", "https://www.linkedin.com/", "https://www.linkedin.com/search/results/all/?keywords={query}"),
        preset("Pinterest", "pinterest, пинтерест", "https://www.pinterest.com/", "https://www.pinterest.com/search/pins/?q={query}"),
        preset("Amazon", "amazon, амазон", "https://www.amazon.com/", "https://www.amazon.com/s?k={query}"),
        preset("Ozon", "ozon, озон", "https://www.ozon.ru/", "https://www.ozon.ru/search/?text={query}"),
        preset("Wildberries", "wildberries, вайлдберриз, wb", "https://www.wildberries.ru/", "https://www.wildberries.ru/catalog/0/search.aspx?search={query}"),
        preset("Avito", "авито, avito", "https://www.avito.ru/", "https://www.avito.ru/all?q={query}"),
        preset("AliExpress", "aliexpress, алиэкспресс", "https://www.aliexpress.com/", "https://www.aliexpress.com/wholesale?SearchText={query}"),
        preset("Steam", "steam, стим", "https://store.steampowered.com/", "https://store.steampowered.com/search/?term={query}"),
        preset("Spotify", "spotify, спотифай", "https://open.spotify.com/", "https://open.spotify.com/search/{query}"),
        preset("Netflix", "netflix, нетфликс", "https://www.netflix.com/", ""),
        preset("Rutube", "rutube, рутуб", "https://rutube.ru/", "https://rutube.ru/search/?query={query}"),
        preset("Gmail", "gmail, джимейл", "https://mail.google.com/", ""),
        preset("Microsoft Bing", "bing, бинг", "https://www.bing.com/", "https://www.bing.com/search?q={query}"),
    ]
}

pub fn validate_search_shortcuts(list: Vec<SearchShortcut>) -> Vec<SearchShortcut> {
    list.into_iter().take(60).filter_map(|mut item| {
        item.name = item.name.trim().chars().take(50).collect();
        item.keywords = item.keywords.into_iter().map(|s| s.trim().chars().take(60).collect::<String>())
            .filter(|s| !s.is_empty()).take(12).collect();
        let valid_http = |url: &str| (url.starts_with("https://") || url.starts_with("http://"))
            && url.len() <= 2048 && !url.chars().any(char::is_whitespace);
        if item.name.is_empty() || item.keywords.is_empty() || !valid_http(&item.home_url)
            || (!item.search_url.is_empty() && (!valid_http(&item.search_url) || !item.search_url.contains("{query}")))
        { return None; }
        Some(item)
    }).collect()
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct Settings {
    pub adblock: bool,
    pub blocked_total: u64,
    /// Идентификатор поисковой системы, см. ENGINES в main.rs.
    pub search: String,
    /// Слова-маркеры адресной строки и URL-шаблоны для перехода к сайтам.
    pub search_shortcuts: Vec<SearchShortcut>,
    /// "system" | "light" | "dark"
    pub theme: String,
    /// Открывать вкладки прошлого сеанса при запуске.
    pub restore_session: bool,
    /// Панель избранного под адресной строкой.
    pub favbar: bool,
    /// Через сколько минут усыплять фоновую вкладку; 0 — никогда.
    pub sleep_minutes: u32,
    /// Папка загрузок; пустая строка — папка «Загрузки» Windows.
    pub download_dir: String,
    /// Предлагать сохранять пароли.
    pub passwords: bool,
    /// Режим эффективности Windows для процессов фоновых вкладок.
    pub efficiency_mode: bool,
    /// От батареи вкладки засыпают через 5 минут.
    pub battery_saver: bool,
    /// Цвет акцента "#rrggbb"; пусто — фирменный индиго.
    pub accent: String,
    /// Пользовательский цвет верхней панели; пустая строка — цвета темы.
    pub panel_color: String,
    /// Подкрашивать рамку окна цветом акцента.
    pub tint_frame: bool,
    /// Подкрашивать панели цветом сайта под активной вкладкой.
    pub site_tint: bool,
    /// Прозрачность панелей в процентах (0 — непрозрачные).
    pub glass: u32,
    /// «Остров»: ширина в процентах окна, скругление в процентах, вкладки внутри.
    pub island_width: u32,
    pub island_radius: u32,
    pub island_tabs: bool,
    /// Тёмная тема для сайтов: список сайтов и «для всех».
    pub dark_sites: Vec<String>,
    /// Усиление звука по сайтам: хост → громкость в процентах (100 — как есть).
    pub site_boost: std::collections::BTreeMap<String, u32>,
    pub dark_all: bool,
    /// Ссылки «в новой вкладке» открываются в фоне и по обычному щелчку
    /// (колёсико и Ctrl+щелчок — в фоне всегда).
    pub left_click_background: bool,
    /// Какие кнопки спрятаны с панели инструментов (id кнопок).
    pub hidden_tools: Vec<String>,
    /// Какие пункты спрятаны из главного меню.
    pub hidden_menu: Vec<String>,
    /// Обновляться самому и откуда брать новые сборки.
    pub auto_update: bool,
    /// Лимит процессов страниц (0 — сам движок решает).
    pub process_limit: u32,
    /// Компактный режим: панели спрятаны в тонкую полоску сверху.
    pub compact: bool,
    /// Адрес прямо в активной вкладке (как в Safari): отдельной адресной строки нет.
    pub url_in_tab: bool,
    /// Свои сочетания клавиш.
    pub shortcuts: Vec<Shortcut>,
    pub update_source: String,
    /// Свои кнопки на панели: сайт одним нажатием.
    pub buttons: Vec<CustomButton>,
    /// Когда журнал очищали (секунды Unix) — чтобы очистка дошла до других компьютеров.
    pub history_cleared: u64,
    /// Заставка при запуске (см. SPLASHES в app.js) или off.
    pub splash: String,
    /// "smooth" | "fast" | "bouncy" | "off"
    pub motion: String,
    /// "classic" | "compact" | "floating" | "vertical"
    pub bar_style: String,
    /// "clock" | "minimal" | "tiles" | "greeting"
    pub newtab_layout: String,
    /// Размер плиток на стартовой: "s" | "m" | "l".
    pub tile_size: String,
    /// Живые обои двигаются всё время, а не только пока человек что-то делает.
    pub wallpaper_always: bool,
    /// Сами переводить страницы на русский, если сайт не по-русски.
    pub auto_translate: bool,
    /// Показывать подсказки при вводе в адресной строке.
    pub search_suggestions: bool,
    /// Стратегия Zapret (файл general*.bat) и автозапуск при входе в Windows.
    pub zapret_strategy: String,
    pub zapret_autostart: bool,
    /// "off" | "http" | "socks5"
    pub proxy_mode: String,
    pub proxy_host: String,
    pub proxy_port: u16,
    /// Боковая панель справа открыта.
    pub sidebar_open: bool,
    /// "notes" | "calc" | "telegram" | "whatsapp"
    pub sidebar_app: String,
    /// Обои новой вкладки: имя готового варианта или "image" — своё фото.
    pub wallpaper: String,
    /// Как помещать фотообои в окно: cover (заполнить) или contain (целиком).
    pub wallpaper_fit: String,
    /// Затемнение своего фото, 0–85 %, чтобы текст на нём читался.
    pub wallpaper_dim: u32,
    /// Растёт при каждой смене фото: интерфейс не возьмёт старую картинку из кэша.
    pub wallpaper_version: u64,
    /// Какая версия uBlock Origin Lite установлена в профиль.
    pub ubol_version: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            adblock: true,
            blocked_total: 0,
            search: "google".to_string(),
            search_shortcuts: default_search_shortcuts(),
            theme: "system".to_string(),
            restore_session: true,
            favbar: false,
            sleep_minutes: 15,
            download_dir: String::new(),
            passwords: true,
            efficiency_mode: true,
            battery_saver: true,
            accent: String::new(),
            panel_color: String::new(),
            tint_frame: false,
            site_tint: false,
            glass: 0,
            island_width: 62,
            island_radius: 100,
            island_tabs: false,
            dark_sites: Vec::new(),
            site_boost: Default::default(),
            dark_all: false,
            left_click_background: false,
            hidden_tools: Vec::new(),
            hidden_menu: Vec::new(),
            auto_update: true,
            process_limit: 0,
            compact: false,
            url_in_tab: false,
            shortcuts: Vec::new(),
            update_source: String::new(),
            buttons: Vec::new(),
            history_cleared: 0,
            splash: "oxidize".to_string(),
            motion: "smooth".to_string(),
            bar_style: "classic".to_string(),
            newtab_layout: "clock".to_string(),
            tile_size: "m".to_string(),
            wallpaper_always: false,
            auto_translate: false,
            search_suggestions: true,
            zapret_strategy: "general.bat".to_string(),
            zapret_autostart: false,
            proxy_mode: "off".to_string(),
            proxy_host: String::new(),
            proxy_port: 0,
            sidebar_open: false,
            sidebar_app: "notes".to_string(),
            wallpaper: "mono".to_string(),
            wallpaper_fit: "cover".to_string(),
            wallpaper_dim: 35,
            wallpaper_version: 0,
            ubol_version: String::new(),
        }
    }
}

/// Вкладка в сохранённом сеансе.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SessionTab {
    pub url: String,
    pub title: String,
    #[serde(default)]
    pub pinned: bool,
    /// Группа вкладки (0 — без группы).
    #[serde(default)]
    pub group: u32,
}

/// Группа вкладок: название, цвет, свёрнута ли.
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct TabGroup {
    pub id: u32,
    pub name: String,
    pub color: String,
    #[serde(default)]
    pub collapsed: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Session {
    pub tabs: Vec<SessionTab>,
    /// Номер активной вкладки.
    pub active: usize,
    #[serde(default)]
    pub groups: Vec<TabGroup>,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Suggestion {
    pub title: String,
    pub url: String,
    /// "bookmark" или "history".
    pub kind: &'static str,
}

pub struct Store {
    /// None — ничего не пишем на диск (тесты).
    dir: Option<PathBuf>,
    pub bookmarks: Vec<Bookmark>,
    /// От старых посещений к новым.
    pub history: Vec<Visit>,
    /// Посещения, ещё не записанные на диск. При сохранении с диском сливаются
    /// только они: так удалённое в другом окне не возвращается.
    pending: Vec<Visit>,
    pub settings: Settings,
    /// Масштаб по сайтам, как в Edge: сайт → коэффициент (100 % не храним).
    pub site_zoom: BTreeMap<String, f64>,
}

impl Store {
    pub fn load(dir: PathBuf) -> Self {
        let _ = fs::create_dir_all(&dir);
        let original_bookmarks: Vec<Bookmark> = read_json(&dir.join("bookmarks.json"));
        let original_bookmark_count = original_bookmarks.len();
        let bookmarks = deduplicate_bookmarks(original_bookmarks);
        let changed_bookmarks = bookmarks.len() != original_bookmark_count;
        let mut store = Self {
            bookmarks,
            history: read_json(&dir.join("history.json")),
            pending: Vec::new(),
            settings: read_json(&dir.join("settings.json")),
            site_zoom: read_json(&dir.join("zoom.json")),
            dir: Some(dir),
        };
        if changed_bookmarks { store.save_bookmarks(); }
        store.settings.search_shortcuts = validate_search_shortcuts(std::mem::take(&mut store.settings.search_shortcuts));
        store
    }

    #[cfg(test)]
    pub fn in_memory() -> Self {
        Self {
            dir: None,
            bookmarks: Vec::new(),
            history: Vec::new(),
            pending: Vec::new(),
            settings: Settings::default(),
            site_zoom: BTreeMap::new(),
        }
    }

    pub fn save_bookmarks(&self) {
        self.write("bookmarks.json", &self.bookmarks);
    }

    /// Сохраняет журнал, сливая его с тем, что на диске: в других окнах
    /// браузера (отдельных процессах) тоже могли появиться посещения.
    pub fn save_history(&mut self) {
        if let Some(dir) = &self.dir {
            let disk: Vec<Visit> = read_json(&dir.join("history.json"));
            self.history = merge_history(disk, std::mem::take(&mut self.pending));
        }
        self.write("history.json", &self.history);
    }

    /// Перезаписывает журнал на диске ровно тем, что в памяти (после удаления записей).
    fn overwrite_history(&self) {
        self.write("history.json", &self.history);
    }

    pub fn save_settings(&self) {
        self.write("settings.json", &self.settings);
    }

    pub fn save_all(&mut self) {
        self.save_bookmarks();
        self.save_history();
        self.save_settings();
    }

    /// Запоминает масштаб сайта; true — значение изменилось.
    pub fn set_site_zoom(&mut self, host: &str, zoom: f64) -> bool {
        let changed = if (zoom - 1.0).abs() < 0.005 {
            self.site_zoom.remove(host).is_some()
        } else {
            self.site_zoom.insert(host.to_string(), zoom) != Some(zoom)
        };
        if changed {
            self.write("zoom.json", &self.site_zoom);
        }
        changed
    }

    pub fn zoom_for(&self, host: &str) -> f64 {
        self.site_zoom.get(host).copied().unwrap_or(1.0)
    }

    /// Произвольный JSON-файл в папке данных (например, список загрузок).
    pub fn read_named<T: DeserializeOwned + Default>(&self, name: &str) -> T {
        match &self.dir {
            Some(dir) => read_json(&dir.join(name)),
            None => T::default(),
        }
    }

    pub fn write_named<T: Serialize>(&self, name: &str, value: &T) {
        self.write(name, value);
    }

    pub fn load_session(&self) -> Session {
        match &self.dir {
            Some(dir) => read_json(&dir.join("session.json")),
            None => Session::default(),
        }
    }

    pub fn save_session(&self, session: &Session) {
        self.write("session.json", session);
    }

    /// Перечитывает закладки с диска: их могло изменить окно InPrivate.
    pub fn reload_bookmarks(&mut self) {
        if let Some(dir) = &self.dir {
            let loaded: Vec<Bookmark> = read_json(&dir.join("bookmarks.json"));
            let loaded_count = loaded.len();
            self.bookmarks = deduplicate_bookmarks(loaded);
            if self.bookmarks.len() != loaded_count { self.save_bookmarks(); }
        }
    }

    /// Пишет во временный файл и переименовывает, чтобы не испортить данные при сбое.
    fn write<T: Serialize>(&self, name: &str, value: &T) {
        let Some(dir) = &self.dir else { return };
        let Ok(text) = serde_json::to_string(value) else { return };
        let tmp = dir.join(format!("{name}.tmp"));
        if fs::write(&tmp, text).is_ok() {
            let _ = fs::rename(&tmp, dir.join(name));
        }
    }

    pub fn is_bookmarked(&self, url: &str) -> bool {
        self.bookmarks.iter().any(|b| same_url(&b.url, url))
    }

    /// Добавляет или убирает закладку. Возвращает true, если она теперь есть.
    pub fn toggle_bookmark(&mut self, url: &str, title: &str) -> bool {
        if self.is_bookmarked(url) {
            self.remove_bookmark(url);
            false
        } else {
            let title = if title.is_empty() { url } else { title };
            self.bookmarks.push(Bookmark { title: title.to_string(), url: url.to_string() });
            true
        }
    }

    /// Добавляет закладки, которых ещё нет. Возвращает, сколько добавлено.
    pub fn add_bookmarks(&mut self, list: Vec<Bookmark>) -> usize {
        // Импорт браузерных закладок может содержать тысячи записей. Индекс сохраняет
        // те же правила same_url, но не сравнивает каждую запись со всем списком.
        let mut seen: HashSet<BookmarkKey> = self.bookmarks.iter().map(|b| bookmark_key(&b.url)).collect();
        let mut added = 0;
        for bookmark in list {
            if seen.insert(bookmark_key(&bookmark.url)) {
                self.bookmarks.push(bookmark);
                added += 1;
            }
        }
        added
    }

    /// Журнал после синхронизации: уже слитый с облаком, заменяет текущий.
    pub fn replace_history(&mut self, mut visits: Vec<Visit>) {
        visits.sort_by_key(|v| v.time);
        let extra = visits.len().saturating_sub(MAX_HISTORY);
        self.history = visits.split_off(extra);
        self.pending.clear();
        self.overwrite_history();
    }

    pub fn remove_bookmark(&mut self, url: &str) {
        self.bookmarks.retain(|b| !same_url(&b.url, url));
    }

    pub fn add_visit(&mut self, url: &str, title: &str) {
        self.add_visit_at(url, title, now());
    }

    fn add_visit_at(&mut self, url: &str, title: &str, time: u64) {
        match self.pending.last_mut() {
            Some(last) if last.url == url => {
                last.time = time;
                if !title.is_empty() {
                    last.title = title.to_string();
                }
            }
            _ => self.pending.push(Visit { url: url.to_string(), title: title.to_string(), time }),
        }
        // Обновление страницы не плодит записи.
        if let Some(last) = self.history.last_mut() {
            if last.url == url {
                last.time = time;
                if !title.is_empty() {
                    last.title = title.to_string();
                }
                return;
            }
        }
        self.history.push(Visit { url: url.to_string(), title: title.to_string(), time });
        if self.history.len() > MAX_HISTORY {
            let extra = self.history.len() - MAX_HISTORY;
            self.history.drain(..extra);
        }
    }

    /// Заголовок приходит позже адреса — дописываем его в последнее посещение.
    pub fn set_title(&mut self, url: &str, title: &str) {
        if let Some(visit) = self.pending.iter_mut().rev().find(|v| v.url == url) {
            visit.title = title.to_string();
        }
        if let Some(visit) = self.history.iter_mut().rev().find(|v| v.url == url) {
            visit.title = title.to_string();
        }
    }

    /// Удаление сразу пишется на диск: иначе слияние с диском вернуло бы запись.
    pub fn remove_visit(&mut self, url: &str, time: u64) {
        if let Some(dir) = &self.dir {
            self.history = read_json(&dir.join("history.json"));
        }
        self.history.retain(|v| !(v.url == url && v.time == time));
        self.pending.retain(|v| !(v.url == url && v.time == time));
        self.overwrite_history();
    }

    pub fn clear_history(&mut self) {
        self.history.clear();
        self.pending.clear();
        self.overwrite_history();
        // для синхронизации: всё, что старше, удалить и на других компьютерах
        self.settings.history_cleared = now();
        self.save_settings();
    }

    /// Посещения от новых к старым, отфильтрованные по подстроке.
    pub fn search_history(&self, query: &str, limit: usize) -> Vec<Visit> {
        let query = query.trim().to_lowercase();
        self.history
            .iter()
            .rev()
            .filter(|v| query.is_empty() || matches(&query, &v.url, &v.title))
            .take(limit)
            .cloned()
            .collect()
    }

    /// Подсказки для адресной строки: закладки и часто посещаемые страницы.
    pub fn suggest(&self, query: &str, limit: usize) -> Vec<Suggestion> {
        let query = query.trim().to_lowercase();
        if query.is_empty() {
            return Vec::new();
        }

        // url -> (оценка, заголовок, вид)
        let mut found: HashMap<&str, (u64, &str, &'static str)> = HashMap::new();

        for (index, visit) in self.history.iter().enumerate() {
            if !matches(&query, &visit.url, &visit.title) {
                continue;
            }
            let entry = found.entry(&visit.url).or_insert((0, "", "history"));
            entry.0 += 10; // каждое посещение добавляет вес
            entry.0 = entry.0.max(10 + index as u64 / 100); // свежие чуть выше
            if !visit.title.is_empty() {
                entry.1 = &visit.title;
            }
        }
        for bookmark in &self.bookmarks {
            if !matches(&query, &bookmark.url, &bookmark.title) {
                continue;
            }
            let entry = found.entry(&bookmark.url).or_insert((0, "", "bookmark"));
            entry.0 += 500;
            entry.1 = &bookmark.title;
            entry.2 = "bookmark";
        }

        let mut list: Vec<_> = found
            .into_iter()
            .map(|(url, (mut score, title, kind))| {
                if bare(url).starts_with(&query) {
                    score += 1000; // адрес начинается с набранного
                }
                (score, url, title, kind)
            })
            .collect();
        list.sort_by(|a, b| b.0.cmp(&a.0).then_with(|| a.1.cmp(b.1)));
        list.into_iter()
            .take(limit)
            .map(|(_, url, title, kind)| Suggestion {
                title: title.to_string(),
                url: url.to_string(),
                kind,
            })
            .collect()
    }
}

/// Объединяет два журнала: без повторов, по времени, обновление той же страницы
/// в пределах 10 минут считается одним посещением.
fn merge_history(disk: Vec<Visit>, memory: Vec<Visit>) -> Vec<Visit> {
    let mut all: Vec<Visit> = disk;
    for visit in memory {
        match all.iter_mut().find(|v| v.url == visit.url && v.time == visit.time) {
            Some(existing) => {
                if !visit.title.is_empty() {
                    existing.title = visit.title;
                }
            }
            None => all.push(visit),
        }
    }
    all.sort_by_key(|v| v.time);
    let mut merged: Vec<Visit> = Vec::with_capacity(all.len());
    for visit in all {
        if let Some(last) = merged.last_mut() {
            if last.url == visit.url && visit.time.saturating_sub(last.time) < 600 {
                last.time = visit.time;
                if !visit.title.is_empty() {
                    last.title = visit.title;
                }
                continue;
            }
        }
        merged.push(visit);
    }
    if merged.len() > MAX_HISTORY {
        let extra = merged.len() - MAX_HISTORY;
        merged.drain(..extra);
    }
    merged
}

fn read_json<T: DeserializeOwned + Default>(path: &PathBuf) -> T {
    fs::read_to_string(path)
        .ok()
        // Блокнот и PowerShell пишут UTF-8 с меткой BOM — без её снятия файл не прочитать
        .and_then(|text| serde_json::from_str(text.trim_start_matches('\u{feff}')).ok())
        .unwrap_or_default()
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

/// Адрес без схемы и www — так его обычно набирают.
fn bare(url: &str) -> &str {
    let url = url.split_once("://").map_or(url, |(_, rest)| rest);
    url.strip_prefix("www.").unwrap_or(url)
}

#[derive(Hash, Eq, PartialEq)]
enum BookmarkKey {
    Web(String, String),
    Exact(String),
}

fn bookmark_key(url: &str) -> BookmarkKey {
    match canonical_url(url) {
        Some((host, path)) => BookmarkKey::Web(host, path),
        None => BookmarkKey::Exact(url.to_string()),
    }
}

/// Удаляет повторные закладки по той же канонизации, что используется в поиске и импорте.
pub fn deduplicate_bookmarks(bookmarks: Vec<Bookmark>) -> Vec<Bookmark> {
    let mut seen: HashSet<BookmarkKey> = HashSet::with_capacity(bookmarks.len());
    bookmarks.into_iter().filter(|bookmark| seen.insert(bookmark_key(&bookmark.url))).collect()
}

/// Один и тот же адрес, даже если записан чуть иначе: http и https считаются одним
/// сайтом, регистр хоста и «www.» не важны, порт по умолчанию отбрасывается, «/» в
/// конце, якорь и метки слежения (utm_source и т. п.) не влияют. Так
/// «example.com», «https://www.example.com/» и «https://example.com/?utm_source=…#top»
/// — один сайт. Регистр пути и остальные параметры значимы: /A и /a, ?id=1 и ?id=2 —
/// разные страницы.
pub fn same_url(a: &str, b: &str) -> bool {
    if a == b {
        return true;
    }
    match (canonical_url(a), canonical_url(b)) {
        (Some(x), Some(y)) => x == y,
        _ => false,
    }
}

/// (хост без www, порт если не по умолчанию, путь без хвоста запроса и «/» в конце).
fn canonical_url(url: &str) -> Option<(String, String)> {
    let (scheme, rest) = url.split_once("://")?;
    let scheme = scheme.to_ascii_lowercase();
    if !matches!(scheme.as_str(), "http" | "https") {
        return None;
    }
    let rest = rest.split('#').next().unwrap_or(rest);
    let (authority, path) = rest.split_once('/').unwrap_or((rest, ""));
    let authority = authority.rsplit_once('@').map_or(authority, |(_, host)| host).to_ascii_lowercase();
    let (host, port) = if let Some(rest) = authority.strip_prefix('[') {
        let end = rest.find(']').map_or(authority.len(), |i| i + 2);
        (&authority[..end], authority[end..].strip_prefix(':').unwrap_or(""))
    } else {
        authority.split_once(':').unwrap_or((authority.as_str(), ""))
    };
    let host = host.strip_prefix("www.").unwrap_or(host);
    if host.is_empty() || port.parse::<u16>().is_err() && !port.is_empty() {
        return None;
    }
    let default_port = (scheme == "http" && port == "80") || (scheme == "https" && port == "443");
    let host = if port.is_empty() || default_port { host.to_string() } else { format!("{host}:{port}") };
    let (path, query) = path.split_once('?').unwrap_or((path, ""));
    let path = format!("/{}", path.trim_end_matches('/'));
    let query: Vec<&str> = query
        .split('&')
        .filter(|p| {
            let name = p.split('=').next().unwrap_or(p);
            !p.is_empty() && !name.starts_with("utm_") && !matches!(name, "fbclid" | "gclid")
        })
        .collect::<std::collections::BTreeSet<_>>()
        .into_iter()
        .collect();
    Some((host, if query.is_empty() { path } else { format!("{path}?{}", query.join("&")) }))
}

fn matches(query_lower: &str, url: &str, title: &str) -> bool {
    url.to_lowercase().contains(query_lower) || title.to_lowercase().contains(query_lower)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn old_settings_file_gets_new_defaults() {
        let settings: Settings = serde_json::from_str(r#"{"adblock":false,"search":"google"}"#).unwrap();
        assert!(!settings.adblock);
        assert_eq!(settings.search, "google");
        assert_eq!(settings.theme, "system");
        assert!(settings.panel_color.is_empty());
        assert!(settings.restore_session);
        assert_eq!(settings.sleep_minutes, 15);
        assert!(settings.search_shortcuts.len() >= 24);
    }

    #[test]
    fn duplicate_bookmarks_are_removed_without_losing_first_title() {
        let unique = deduplicate_bookmarks(vec![
            Bookmark { title: "Первый заголовок".into(), url: "https://example.com/".into() },
            Bookmark { title: "Дубликат".into(), url: "http://www.example.com/?utm_source=test".into() },
            Bookmark { title: "Другой сайт".into(), url: "https://other.example/".into() },
        ]);
        assert_eq!(unique.len(), 2);
        assert_eq!(unique[0].title, "Первый заголовок");
        assert_eq!(unique[1].url, "https://other.example/");
    }

    #[test]
    fn loading_bookmarks_persists_the_deduplicated_list() {
        let dir = std::env::temp_dir().join(format!("rust-browser-bookmarks-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        fs::create_dir_all(&dir).unwrap();
        let repeated = vec![
            Bookmark { title: "One".into(), url: "https://example.com/".into() },
            Bookmark { title: "Duplicate".into(), url: "http://www.example.com/?utm_source=test".into() },
        ];
        fs::write(dir.join("bookmarks.json"), serde_json::to_vec(&repeated).unwrap()).unwrap();
        let store = Store::load(dir.clone());
        assert_eq!(store.bookmarks.len(), 1);
        let saved: Vec<Bookmark> = read_json(&dir.join("bookmarks.json"));
        assert_eq!(saved.len(), 1);
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn bookmark_toggles() {
        let mut store = Store::in_memory();
        assert!(store.toggle_bookmark("https://a.com/", "A"));
        assert!(store.is_bookmarked("https://a.com/"));
        assert!(!store.toggle_bookmark("https://a.com/", "A"));
        assert!(store.bookmarks.is_empty());
    }

    #[test]
    fn reads_files_saved_with_bom() {
        let dir = std::env::temp_dir().join(format!("rust-browser-bom-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("settings.json"), "\u{feff}{\"search\":\"yandex\"}").unwrap();
        assert_eq!(Store::load(dir.clone()).settings.search, "yandex");
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn site_zoom_is_remembered_and_100_is_not_stored() {
        let mut store = Store::in_memory();
        assert_eq!(store.zoom_for("a.com"), 1.0);
        assert!(store.set_site_zoom("a.com", 1.25));
        assert!(!store.set_site_zoom("a.com", 1.25), "то же значение — без записи");
        assert_eq!(store.zoom_for("a.com"), 1.25);
        assert!(store.set_site_zoom("a.com", 1.0));
        assert!(store.site_zoom.is_empty());
    }

    #[test]
    fn import_skips_existing_bookmarks() {
        let mut store = Store::in_memory();
        store.toggle_bookmark("https://a.com/", "A");
        let list = vec![
            Bookmark { title: "A".into(), url: "https://a.com/".into() },
            Bookmark { title: "B".into(), url: "https://b.com/".into() },
            Bookmark { title: "B2".into(), url: "https://b.com/".into() },
        ];
        assert_eq!(store.add_bookmarks(list), 1);
        assert_eq!(store.bookmarks.len(), 2);
    }

    #[test]
    fn bookmark_without_title_uses_url() {
        let mut store = Store::in_memory();
        store.toggle_bookmark("https://a.com/", "");
        assert_eq!(store.bookmarks[0].title, "https://a.com/");
    }

    #[test]
    fn bookmark_dedup_ignores_www_scheme_slash_and_tracking() {
        assert!(same_url("https://example.com/", "https://www.example.com"));
        assert!(same_url("https://Example.COM/a/", "http://example.com/a#top"));
        assert!(same_url("https://example.com/a?utm_source=x&b=1", "https://example.com/a?b=1"));
        assert!(same_url("https://example.com/?fbclid=1", "https://example.com"));
        assert!(same_url("https://example.com/a?gclid=abc&utm_medium=cpc&id=7", "https://example.com/a?id=7"));
        assert!(!same_url("https://example.com/a?id=7&fbclid2=1", "https://example.com/a?id=7")); // только точное имя метки
        assert!(same_url("https://example.com:443/a", "https://example.com/a"));
        // значимое различие остаётся различием
        assert!(!same_url("https://example.com/A", "https://example.com/a"));
        assert!(!same_url("https://example.com/a?id=1", "https://example.com/a?id=2"));
        assert!(!same_url("https://example.com/a", "https://example.com/b"));
        assert!(!same_url("https://example.com:8443/", "https://example.com/"));
        assert!(same_url("file:///C:/a.html", "file:///C:/a.html")); // не http — только точное совпадение
        assert!(!same_url("file:///C:/a.html", "file:///C:/A.html"));
        let mut store = Store::in_memory();
        assert!(store.toggle_bookmark("https://example.com/", "A"));
        assert!(store.is_bookmarked("https://www.example.com"));
        assert!(!store.toggle_bookmark("https://example.com/?utm_source=test", ""));
        assert!(store.bookmarks.is_empty());
        // повторное добавление той же страницы разными адресами не плодит копии
        assert!(store.toggle_bookmark("https://www.example.com/page", "P"));
        assert!(store.is_bookmarked("http://example.com/page/"));
        let added = store.add_bookmarks(vec![
            Bookmark { title: "P".into(), url: "https://example.com/page#a".into() },
            Bookmark { title: "Q".into(), url: "https://example.com/other".into() },
        ]);
        assert_eq!(added, 1);
        store.remove_bookmark("http://example.com/page");
        assert!(store.bookmarks.is_empty() || store.bookmarks.iter().all(|b| b.url != "https://www.example.com/page"));
    }

    #[test]
    fn reload_does_not_duplicate_visit() {
        let mut store = Store::in_memory();
        store.add_visit_at("https://a.com/", "A", 1);
        store.add_visit_at("https://a.com/", "", 2);
        store.add_visit_at("https://b.com/", "B", 3);
        assert_eq!(store.history.len(), 2);
        assert_eq!(store.history[0].time, 2);
        assert_eq!(store.history[0].title, "A");
    }

    #[test]
    fn history_is_capped() {
        let mut store = Store::in_memory();
        for i in 0..MAX_HISTORY + 10 {
            store.add_visit_at(&format!("https://a.com/{i}"), "", i as u64);
        }
        assert_eq!(store.history.len(), MAX_HISTORY);
        assert_eq!(store.history[0].url, "https://a.com/10");
    }

    #[test]
    fn search_is_newest_first_and_case_insensitive() {
        let mut store = Store::in_memory();
        store.add_visit_at("https://a.com/", "Котики", 1);
        store.add_visit_at("https://b.com/", "Собаки", 2);
        store.add_visit_at("https://c.com/", "КОТ учёный", 3);
        let found = store.search_history("кот", 10);
        assert_eq!(found.len(), 2);
        assert_eq!(found[0].url, "https://c.com/");
        assert_eq!(store.search_history("", 2).len(), 2);
    }

    #[test]
    fn remove_visit_and_set_title() {
        let mut store = Store::in_memory();
        store.add_visit_at("https://a.com/", "", 1);
        store.set_title("https://a.com/", "A");
        assert_eq!(store.history[0].title, "A");
        store.remove_visit("https://a.com/", 1);
        assert!(store.history.is_empty());
    }

    #[test]
    fn suggestions_rank_prefix_then_bookmarks() {
        let mut store = Store::in_memory();
        store.add_visit_at("https://news.com/rust", "Rust news", 1);
        store.add_visit_at("https://www.rust-lang.org/", "Rust", 2);
        store.toggle_bookmark("https://doc.rust-lang.org/book/", "The Rust Book");
        let list = store.suggest("rust", 5);
        assert_eq!(list.len(), 3);
        assert_eq!(list[0].url, "https://www.rust-lang.org/"); // начинается с запроса
        assert_eq!(list[1].kind, "bookmark");
        assert!(store.suggest("  ", 5).is_empty());
    }

    #[test]
    fn suggestions_dedupe_by_url() {
        let mut store = Store::in_memory();
        store.add_visit_at("https://a.com/", "A", 1);
        store.add_visit_at("https://b.com/", "B", 2);
        store.add_visit_at("https://a.com/", "A", 3);
        store.toggle_bookmark("https://a.com/", "A");
        let list = store.suggest("a.com", 5);
        assert_eq!(list.len(), 1);
        assert_eq!(list[0].kind, "bookmark");
    }

    #[test]
    fn two_windows_do_not_lose_each_others_history() {
        let dir = std::env::temp_dir().join(format!("rust-browser-merge-{}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);
        let mut first = Store::load(dir.clone());
        let mut second = Store::load(dir.clone());
        first.add_visit_at("https://a.com/", "A", 100);
        second.add_visit_at("https://b.com/", "B", 200);
        first.save_history();
        second.save_history();
        first.add_visit_at("https://c.com/", "C", 300);
        first.save_history();
        let urls: Vec<String> = Store::load(dir.clone()).history.into_iter().map(|v| v.url).collect();
        assert_eq!(urls, ["https://a.com/", "https://b.com/", "https://c.com/"]);

        // удалённое в одном окне не возвращается при сохранении из другого
        first.remove_visit("https://b.com/", 200);
        second.save_history();
        let urls: Vec<String> = Store::load(dir.clone()).history.into_iter().map(|v| v.url).collect();
        assert!(!urls.contains(&"https://b.com/".to_string()), "{urls:?}");
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn merge_folds_reloads_of_the_same_page() {
        let visit = |url: &str, time| Visit { url: url.into(), title: String::new(), time };
        let merged = merge_history(vec![visit("a", 100)], vec![visit("a", 300), visit("b", 400)]);
        assert_eq!(merged.len(), 2);
        assert_eq!(merged[0].time, 300);
    }

    #[test]
    fn saves_and_loads_from_disk() {
        let dir = std::env::temp_dir().join(format!("rust-browser-test-{}", std::process::id()));
        let mut store = Store::load(dir.clone());
        store.toggle_bookmark("https://a.com/", "A");
        store.add_visit_at("https://a.com/", "A", 7);
        store.settings.adblock = false;
        store.settings.theme = "dark".into();
        store.save_all();
        let session = Session {
            tabs: vec![SessionTab { url: "https://a.com/".into(), title: "A".into(), pinned: true, group: 1 }],
            active: 0,
            groups: vec![TabGroup { id: 1, name: "Работа".into(), color: "blue".into(), collapsed: true }],
        };
        store.save_session(&session);

        let loaded = Store::load(dir.clone());
        assert_eq!(loaded.bookmarks, store.bookmarks);
        assert_eq!(loaded.history, store.history);
        assert!(!loaded.settings.adblock);
        assert_eq!(loaded.settings.theme, "dark");
        assert_eq!(loaded.load_session(), session);
        let _ = fs::remove_dir_all(dir);
    }
}
