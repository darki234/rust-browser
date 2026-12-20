//! Local Alloy plugin packs. Packs are data-only JSON: no executable JavaScript, HTML, or CSS.
//! This keeps community themes/widgets useful without giving a pack access to pages or passwords.
use serde::{Deserialize, Serialize};
use std::{fs, io::Read, path::{Path, PathBuf}};

const MAX_PACK_BYTES: u64 = 256 * 1024;
const MAX_PLUGINS: usize = 32;

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(deny_unknown_fields)]
pub struct Manifest {
    pub id: String,
    pub name: String,
    #[serde(default = "default_version")]
    pub version: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub theme: Option<Theme>,
    #[serde(default)]
    pub icon: Option<PixelIcon>,
    #[serde(default)]
    pub wallpaper: Option<Wallpaper>,
    #[serde(default)]
    pub splash: Option<Splash>,
    #[serde(default)]
    pub widgets: Vec<Widget>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(deny_unknown_fields)]
pub struct PixelIcon {
    /// 1–16 colors; pixels address these using 0–9 and a–f. `.` is transparent.
    pub palette: Vec<String>,
    /// Exactly 16 rows of 16 characters, nearest-neighbour enlarged by the host.
    pub pixels: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(deny_unknown_fields)]
pub struct Theme {
    #[serde(default)] pub accent: Option<String>,
    #[serde(default)] pub background: Option<String>,
    #[serde(default)] pub frame: Option<String>,
    #[serde(default)] pub toolbar: Option<String>,
    #[serde(default)] pub surface: Option<String>,
    #[serde(default)] pub text: Option<String>,
    #[serde(default)] pub muted: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(deny_unknown_fields)]
pub struct Wallpaper {
    pub name: String,
    pub colors: Vec<String>,
    #[serde(default = "default_angle")]
    pub angle: u16,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(deny_unknown_fields)]
pub struct Splash {
    pub title: String,
    #[serde(default)] pub subtitle: String,
    #[serde(default)] pub colors: Vec<String>,
    #[serde(default = "default_splash_ms")] pub duration_ms: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(deny_unknown_fields)]
pub struct Widget {
    pub id: String,
    pub title: String,
    #[serde(default)] pub text: String,
    #[serde(default)] pub url: String,
    #[serde(default)] pub wide: bool,
}

fn default_version() -> String { "1.0.0".into() }
fn default_angle() -> u16 { 135 }
fn default_splash_ms() -> u32 { 2200 }

impl Manifest {
    pub fn validate(&self) -> Result<(), String> {
        if !valid_id(&self.id) { return Err("ID: только строчные латинские буквы, цифры и дефисы (1–48 знаков)".into()); }
        if self.name.trim().is_empty() || self.name.chars().count() > 80 { return Err("Название должно содержать от 1 до 80 знаков".into()); }
        if self.version.len() > 32 || self.description.chars().count() > 500 { return Err("Слишком длинная версия или описание".into()); }
        if let Some(icon) = &self.icon {
            if !(1..=16).contains(&icon.palette.len()) || icon.palette.iter().any(|color| !valid_color(color)) || icon.pixels.len() != 16 {
                return Err("Значок: палитра должна содержать 1–16 цветов, сетка — 16 строк".into());
            }
            for row in &icon.pixels {
                if row.chars().count() != 16 || !row.chars().all(|pixel| pixel == '.' || pixel.to_digit(16).is_some_and(|i| i < icon.palette.len() as u32)) {
                    return Err("Значок: каждая строка должна содержать 16 символов '.', 0–9 или a–f из палитры".into());
                }
            }
        }
        if let Some(theme) = &self.theme {
            for color in [&theme.accent, &theme.background, &theme.frame, &theme.toolbar, &theme.surface, &theme.text, &theme.muted].into_iter().flatten() {
                if !valid_color(color) { return Err(format!("Некорректный цвет темы: {color}")); }
            }
        }
        if let Some(wall) = &self.wallpaper {
            if wall.name.trim().is_empty() || wall.name.chars().count() > 60 { return Err("Название обоев должно содержать от 1 до 60 знаков".into()); }
            if !(2..=5).contains(&wall.colors.len()) || wall.colors.iter().any(|c| !valid_color(c)) || wall.angle > 359 {
                return Err("Обои: укажите от 2 до 5 цветов #RRGGBB и угол от 0 до 359".into());
            }
        }
        if let Some(splash) = &self.splash {
            if splash.title.trim().is_empty() || splash.title.chars().count() > 48 || splash.subtitle.chars().count() > 120 {
                return Err("Заставка: заголовок — 1–48 символов, подзаголовок — не длиннее 120".into());
            }
            if !(2..=4).contains(&splash.colors.len()) || splash.colors.iter().any(|c| !valid_color(c)) || !(800..=8000).contains(&splash.duration_ms) {
                return Err("Заставка: укажите 2–4 цвета #RRGGBB и длительность 800–8000 мс".into());
            }
        }
        if self.widgets.len() > 12 { return Err("В одном пакете можно объявить не больше 12 виджетов".into()); }
        let mut ids = std::collections::HashSet::new();
        for widget in &self.widgets {
            if !valid_id(&widget.id) || !ids.insert(&widget.id) { return Err("ID каждого виджета должен быть уникальным и состоять из строчных латинских букв, цифр и дефисов".into()); }
            if widget.title.trim().is_empty() || widget.title.chars().count() > 60 || widget.text.chars().count() > 1000 {
                return Err(format!("Некорректный заголовок или слишком длинный текст виджета {}", widget.id));
            }
            if !widget.url.is_empty() && !(widget.url.starts_with("https://") || widget.url.starts_with("http://")) {
                return Err(format!("Ссылка виджета {} должна начинаться с https:// или http://", widget.id));
            }
            if widget.url.chars().any(char::is_control) { return Err("Ссылка содержит управляющие символы".into()); }
        }
        if self.theme.is_none() && self.icon.is_none() && self.wallpaper.is_none() && self.splash.is_none() && self.widgets.is_empty() {
            return Err("Пакет должен содержать тему, обои или хотя бы один виджет".into());
        }
        Ok(())
    }
}

impl PixelIcon {
    pub fn rgba_64(&self) -> Vec<u8> {
        let mut out = vec![0u8; 64 * 64 * 4];
        for (y, row) in self.pixels.iter().enumerate().take(16) {
            for (x, symbol) in row.chars().enumerate().take(16) {
                let rgba = if symbol == '.' {
                    [0, 0, 0, 0]
                } else {
                    let index = symbol.to_digit(16).unwrap_or(0) as usize;
                    let color = self.palette.get(index).map(String::as_str).unwrap_or("#000000");
                    [
                        u8::from_str_radix(&color[1..3], 16).unwrap_or(0),
                        u8::from_str_radix(&color[3..5], 16).unwrap_or(0),
                        u8::from_str_radix(&color[5..7], 16).unwrap_or(0),
                        255,
                    ]
                };
                for dy in 0..4 {
                    for dx in 0..4 {
                        let at = (((y * 4 + dy) * 64) + x * 4 + dx) * 4;
                        out[at..at + 4].copy_from_slice(&rgba);
                    }
                }
            }
        }
        out
    }
}

pub fn valid_id(value: &str) -> bool {
    !value.is_empty() && value.len() <= 48 && value.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-')
}

fn valid_color(value: &str) -> bool {
    value.len() == 7 && value.starts_with('#') && value[1..].bytes().all(|b| b.is_ascii_hexdigit())
}

pub fn read_pack(path: &Path) -> Result<Manifest, String> {
    // Bound the actual read, not just metadata: the selected file can change between stat and read.
    let file = fs::File::open(path).map_err(|e| format!("Не удалось прочитать файл: {e}"))?;
    let mut bytes = Vec::with_capacity((MAX_PACK_BYTES as usize).min(16 * 1024));
    file.take(MAX_PACK_BYTES + 1).read_to_end(&mut bytes).map_err(|e| format!("Не удалось прочитать файл: {e}"))?;
    if bytes.len() as u64 > MAX_PACK_BYTES { return Err("Файл плагина больше 256 КБ".into()); }
    let text = String::from_utf8(bytes).map_err(|e| format!("Файл должен быть JSON в кодировке UTF-8: {e}"))?;
    let manifest: Manifest = serde_json::from_str(&text).map_err(|e| format!("Ошибка JSON: {e}"))?;
    manifest.validate()?;
    Ok(manifest)
}

pub fn directory(data_dir: &Path) -> PathBuf { data_dir.join("plugins") }

pub fn load_all(data_dir: &Path) -> Vec<Manifest> {
    let dir = directory(data_dir);
    let Ok(entries) = fs::read_dir(dir) else { return Vec::new() };
    let mut packs: Vec<Manifest> = entries.flatten().filter_map(|entry| {
        let path = entry.path();
        (path.is_file() && path.extension().is_some_and(|ext| ext.to_string_lossy().eq_ignore_ascii_case("json"))).then(|| read_pack(&path).ok()).flatten()
    }).collect();
    packs.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    packs.truncate(MAX_PLUGINS);
    packs
}

pub fn install(source: &Path, data_dir: &Path) -> Result<Manifest, String> {
    let manifest = read_pack(source)?;
    let dir = directory(data_dir);
    fs::create_dir_all(&dir).map_err(|e| format!("Не удалось создать папку plugins: {e}"))?;
    if !dir.join(format!("{}.json", manifest.id)).exists() && load_all(data_dir).len() >= MAX_PLUGINS {
        return Err(format!("Можно установить не больше {MAX_PLUGINS} плагинов"));
    }
    let target = dir.join(format!("{}.json", manifest.id));
    let temp = dir.join(format!("{}.json.tmp", manifest.id));
    let backup = dir.join(format!("{}.json.bak", manifest.id));
    let contents = serde_json::to_vec_pretty(&manifest).map_err(|e| format!("Не удалось сериализовать плагин: {e}"))?;
    fs::write(&temp, contents).map_err(|e| format!("Не удалось записать плагин: {e}"))?;
    if target.exists() {
        let _ = fs::remove_file(&backup);
        if let Err(error) = fs::rename(&target, &backup) {
            let _ = fs::remove_file(&temp);
            return Err(format!("Не удалось обновить установленный плагин: {error}"));
        }
        if let Err(error) = fs::rename(&temp, &target) {
            let _ = fs::rename(&backup, &target);
            let _ = fs::remove_file(&temp);
            return Err(format!("Не удалось сохранить плагин: {error}"));
        }
        let _ = fs::remove_file(&backup);
    } else if let Err(error) = fs::rename(&temp, &target) {
        let _ = fs::remove_file(&temp);
        return Err(format!("Не удалось сохранить плагин: {error}"));
    }
    Ok(manifest)
}

pub fn remove(id: &str, data_dir: &Path) -> Result<(), String> {
    if !valid_id(id) { return Err("Недопустимый ID плагина".into()); }
    let path = directory(data_dir).join(format!("{id}.json"));
    match fs::remove_file(path) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Err("Плагин уже удалён".into()),
        Err(e) => Err(format!("Не удалось удалить плагин: {e}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn validates_data_only_pack() {
        let pack: Manifest = serde_json::from_str(r##"{"id":"warm-theme","name":"Warm","theme":{"accent":"#ee8866"},"wallpaper":{"name":"Sunset","colors":["#ff8844","#442266"]},"widgets":[{"id":"welcome","title":"Welcome","text":"Hello"}]}"##).unwrap();
        assert!(pack.validate().is_ok());
    }
    #[test]
    fn rejects_scripts_and_unsafe_colors() {
        assert!(serde_json::from_str::<Manifest>(r#"{"id":"bad","name":"Bad","script":"alert(1)"}"#).is_err());
        let pack: Manifest = serde_json::from_str(r##"{"id":"bad","name":"Bad","theme":{"accent":"url(javascript:1)"}}"##).unwrap();
        assert!(pack.validate().is_err());
    }
    #[test]
    fn pixel_icon_expands_to_rgba_without_external_assets() {
        let icon = PixelIcon {
            palette: vec!["#ff0000".into()],
            pixels: (0..16).map(|y| if y == 8 { "0000000000000000".into() } else { "................".into() }).collect(),
        };
        assert_eq!(icon.rgba_64().len(), 64 * 64 * 4);
        assert_eq!(&icon.rgba_64()[0..4], &[0, 0, 0, 0]);
        assert_eq!(&icon.rgba_64()[(32 * 64 + 32) * 4..(32 * 64 + 32) * 4 + 4], &[255, 0, 0, 255]);
    }

    #[test]
    fn rejects_non_http_links_and_duplicate_widgets() {
        let pack: Manifest = serde_json::from_str(r#"{"id":"bad","name":"Bad","widgets":[{"id":"x","title":"A","url":"javascript:alert(1)"}]}"#).unwrap();
        assert!(pack.validate().is_err());
        let duplicate: Manifest = serde_json::from_str(r#"{"id":"bad","name":"Bad","widgets":[{"id":"x","title":"A"},{"id":"x","title":"B"}]}"#).unwrap();
        assert!(duplicate.validate().is_err());
    }
}
