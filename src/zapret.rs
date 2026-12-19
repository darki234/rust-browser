//! Обход блокировок Zapret (Flowseal/zapret-discord-youtube): установка, запуск и остановка.
//! Готовый набор стратегий (general*.bat, bin/winws2.exe, списки и lua-скрипты) скачивается
//! в папку данных браузера. Запуск идёт через Windows PowerShell с правами администратора —
//! WinDivert без них не работает, поэтому Windows показывает запрос UAC.

use std::path::{Path, PathBuf};
use std::process::Command;

use serde_json::Value;

const REPO: &str = "Flowseal/zapret-discord-youtube";
const TASK_NAME: &str = "Alloy Zapret";

/// В CommandExt нет «без окна» по умолчанию: без флага мелькнуло бы чёрное окно консоли.
trait NoWindow {
    fn no_window(&mut self) -> &mut Self;
}

impl NoWindow for Command {
    fn no_window(&mut self) -> &mut Self {
        use std::os::windows::process::CommandExt;
        self.creation_flags(0x0800_0000) // CREATE_NO_WINDOW
    }
}

/// Папка zapret в данных браузера.
pub fn dir_in(data: &Path) -> PathBuf {
    data.join("zapret")
}

/// Установлен ли набор: есть winws2.exe.
pub fn installed(dir: &Path) -> bool {
    dir.join("bin").join("winws2.exe").exists()
}

/// Версия установленного набора, если рядом сохранена метка.
pub fn version(dir: &Path) -> String {
    std::fs::read_to_string(dir.join("version.txt")).unwrap_or_default().trim().to_string()
}

/// Стратегии — все general*.bat (service.bat — меню установщика, он не стратегия).
/// general.bat идёт первой, остальные по имени.
pub fn strategies(dir: &Path) -> Vec<String> {
    let Ok(entries) = std::fs::read_dir(dir) else { return Vec::new() };
    let mut names: Vec<String> = entries
        .filter_map(|e| e.ok())
        .filter_map(|e| {
            let name = e.file_name().to_string_lossy().to_string();
            (name.to_lowercase().ends_with(".bat") && !name.to_lowercase().starts_with("service"))
                .then_some(name)
        })
        .collect();
    names.sort_by(|a, b| {
        let rank = |n: &str| if n.eq_ignore_ascii_case("general.bat") { 0 } else { 1 };
        rank(a).cmp(&rank(b)).then_with(|| a.to_lowercase().cmp(&b.to_lowercase()))
    });
    names
}

/// Имя стратегии из настроек, если такой файл есть.
fn strategy_file(dir: &Path, strategy: &str) -> Result<PathBuf, String> {
    if !strategies(dir).iter().any(|s| s == strategy) {
        return Err("Выберите стратегию из списка".into());
    }
    Ok(dir.join(strategy))
}

/// Выполняет PowerShell-команду без окна; Err — текст ошибки.
fn powershell(script: &str) -> Result<(), String> {
    let out = Command::new("powershell")
        .args(["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script])
        .no_window()
        .output()
        .map_err(|e| format!("не запустился PowerShell: {e}"))?;
    if out.status.success() {
        return Ok(());
    }
    let text = String::from_utf8_lossy(&out.stderr).trim().to_string();
    let text = if text.is_empty() { String::from_utf8_lossy(&out.stdout).trim().to_string() } else { text };
    Err(if text.is_empty() { "Windows отклонил запуск".into() } else { text })
}

/// Запускает стратегию: cmd /c "<папка>\<стратегия>" от имени администратора, без окна.
pub fn start(dir: &Path, strategy: &str) -> Result<(), String> {
    let bat = strategy_file(dir, strategy)?;
    let dir_text = dir.display().to_string().replace('\'', "''");
    let bat_text = bat.display().to_string().replace('\'', "''");
    let script = format!(
        "$ErrorActionPreference = 'Stop'; Start-Process -FilePath 'cmd.exe' -ArgumentList '/c','\"\"{bat_text}\"\"' -WorkingDirectory '{dir_text}' -WindowStyle Hidden -Verb RunAs"
    );
    powershell(&script).map_err(|e| {
        if e.to_lowercase().contains("canceled") || e.to_lowercase().contains("отмен") {
            "Запуск отменён: нужны права администратора".into()
        } else {
            e
        }
    })
}

/// Останавливает обход: закрывает процессы winws2.exe / winws.exe.
pub fn stop() -> Result<(), String> {
    let out = Command::new("taskkill")
        .args(["/IM", "winws2.exe", "/IM", "winws.exe", "/F"])
        .no_window()
        .output()
        .map_err(|e| format!("не запустился taskkill: {e}"))?;
    // «не найден процесс» — это тоже остановлено
    let text = String::from_utf8_lossy(&out.stdout).to_lowercase();
    if out.status.success() || text.contains("not found") || text.contains("не найден") {
        Ok(())
    } else {
        Err("Не удалось остановить Zapret".into())
    }
}

/// Запущен ли обход прямо сейчас.
pub fn running() -> bool {
    let Ok(out) = Command::new("tasklist")
        .args(["/FI", "IMAGENAME eq winws2.exe", "/NH"])
        .no_window()
        .output()
    else {
        return false;
    };
    String::from_utf8_lossy(&out.stdout).to_lowercase().contains("winws2.exe")
}

/// Автозапуск стратегии при входе в Windows (задача планировщика с повышенными правами).
pub fn set_autostart(dir: &Path, strategy: &str, on: bool) -> Result<(), String> {
    if !on {
        let _ = Command::new("schtasks")
            .args(["/Delete", "/TN", TASK_NAME, "/F"])
            .no_window()
            .output();
        return Ok(());
    }
    let bat = strategy_file(dir, strategy)?;
    let bat_text = bat.display().to_string().replace('\'', "''");
    let script = format!(
        "$ErrorActionPreference = 'Stop'; Start-Process -FilePath 'schtasks.exe' -ArgumentList '/Create','/TN','{TASK_NAME}','/TR','\"{bat_text}\"','/SC','ONLOGON','/RL','HIGHEST','/F' -WindowStyle Hidden -Verb RunAs -Wait"
    );
    powershell(&script)
}

/// Адрес последнего zip-архива Zapret с GitHub (имя файла содержит версию).
fn latest_zip_url() -> Result<String, String> {
    let (body, _) = crate::icons::curl(&format!("https://api.github.com/repos/{REPO}/releases/latest"), 400_000, 20)
        .ok_or("GitHub не ответил — проверьте интернет")?;
    let value: Value = serde_json::from_slice(&body).map_err(|_| "GitHub ответил непонятно")?;
    let url = value["assets"].as_array().and_then(|assets| {
        assets.iter().find_map(|a| {
            let name = a["name"].as_str()?;
            name.to_lowercase().ends_with(".zip").then(|| a["browser_download_url"].as_str())?
        })
    });
    let url = url.ok_or("В последнем выпуске нет архива .zip")?;
    if !url.starts_with("https://github.com/") && !url.starts_with("https://objects.githubusercontent.com/") {
        return Err("Неожиданный адрес выпуска".into());
    }
    Ok(url.to_string())
}

/// Скачивает и распаковывает Zapret в `dir`. Возвращает версию (метку выпуска).
pub fn install(dir: &Path) -> Result<String, String> {
    let url = latest_zip_url()?;
    let version = url.rsplit('/').next().and_then(|f| f.strip_suffix(".zip")).unwrap_or("zapret").to_string();
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let archive = dir.join("zapret.zip");
    let status = Command::new("curl.exe")
        .args(["-sSLf", "--retry", "2", "--max-time", "240", "-o"])
        .arg(&archive)
        .arg(&url)
        .no_window()
        .status()
        .map_err(|e| format!("не запустился curl: {e}"))?;
    let bytes = std::fs::read(&archive).unwrap_or_default();
    let _ = std::fs::remove_file(&archive);
    if !status.success() || bytes.is_empty() {
        return Err("Не удалось скачать Zapret — проверьте интернет".into());
    }
    let partial = dir.join("files.partial");
    let _ = std::fs::remove_dir_all(&partial);
    unzip(&bytes, &partial).map_err(|e| format!("не распаковался архив: {e}"))?;
    if !partial.join("bin").join("winws2.exe").exists() {
        let _ = std::fs::remove_dir_all(&partial);
        return Err("В архиве нет bin/winws2.exe".into());
    }
    // заменяем старые файлы новыми, настройки списков пользователя не трогаем
    for entry in std::fs::read_dir(&partial).map_err(|e| e.to_string())?.flatten() {
        let name = entry.file_name();
        let target = dir.join(&name);
        if target.is_dir() {
            let _ = std::fs::remove_dir_all(&target);
        }
        std::fs::rename(entry.path(), &target).map_err(|e| e.to_string())?;
    }
    let _ = std::fs::remove_dir_all(&partial);
    let _ = std::fs::write(dir.join("version.txt"), &version);
    Ok(version)
}

fn unzip(archive: &[u8], into: &Path) -> std::io::Result<()> {
    let mut zip = zip::ZipArchive::new(std::io::Cursor::new(archive)).map_err(std::io::Error::other)?;
    for index in 0..zip.len() {
        let mut file = zip.by_index(index).map_err(std::io::Error::other)?;
        let Some(relative) = file.enclosed_name() else { continue };
        let path = into.join(relative);
        if file.is_dir() {
            std::fs::create_dir_all(&path)?;
            continue;
        }
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let mut out = std::fs::File::create(path)?;
        std::io::copy(&mut file, &mut out)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn strategies_list_general_first() {
        let dir = std::env::temp_dir().join(format!("zapret-test-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        std::fs::create_dir_all(&dir).unwrap();
        for name in ["service.bat", "general (ALT).bat", "general.bat", "readme.txt"] {
            std::fs::write(dir.join(name), "x").unwrap();
        }
        assert_eq!(strategies(&dir), vec!["general.bat", "general (ALT).bat"]);
        assert!(strategy_file(&dir, "service.bat").is_err());
        assert!(strategy_file(&dir, "../general.bat").is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
