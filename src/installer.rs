//! Установка в систему и обновление.
//!
//! Установка — без прав администратора, только для текущего пользователя:
//! %LOCALAPPDATA%\Programs\Rust Browser, ярлыки в «Пуске» и на рабочем
//! столе, запись в «Параметры → Приложения» (оттуда же удаление).
//!
//! Обновление: своего сервера нет, поэтому браузер следит за «источником» — exe, из
//! которого его установили (или любым выбранным). Появилась новая сборка — работающий
//! exe переименовывается (Windows это разрешает), на его место кладётся новый; со
//! следующего запуска работает новая версия, старый файл удаляется сам.

use std::{
    fs,
    path::{Path, PathBuf},
    time::SystemTime,
};

pub const EXE_NAME: &str = "Rust Browser.exe";
/// Ярлыки в «Пуске» и на рабочем столе; старое имя — до переименования в Alloy.
const LINK: &str = "Alloy.lnk";
const OLD_LINK: &str = "Rust Browser.lnk";
const UNINSTALL_KEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\RustBrowser";

pub fn install_dir() -> PathBuf {
    let local = std::env::var_os("LOCALAPPDATA").map(PathBuf::from).unwrap_or_default();
    local.join("Programs").join("Rust Browser")
}

pub fn current_exe() -> PathBuf {
    std::env::current_exe().unwrap_or_default()
}

/// Запущен ли браузер из папки установки.
pub fn is_installed_copy() -> bool {
    let exe = current_exe();
    exe.parent().is_some_and(|dir| same_path(dir, &install_dir()))
}

pub fn is_installed() -> bool {
    install_dir().join(EXE_NAME).is_file()
}

fn same_path(a: &Path, b: &Path) -> bool {
    let norm = |p: &Path| p.to_string_lossy().trim_end_matches(['\\', '/']).to_lowercase();
    norm(a) == norm(b)
}

/// Копирует браузер, создаёт ярлыки и запись для удаления.
pub fn install() -> Result<PathBuf, String> {
    let dir = install_dir();
    fs::create_dir_all(&dir).map_err(|e| format!("не создать папку: {e}"))?;
    let target = dir.join(EXE_NAME);
    let source = current_exe();
    if !same_path(&source, &target) {
        replace_exe(&source, &target)?;
    }
    let programs = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_default()
        .join(r"Microsoft\Windows\Start Menu\Programs");
    // браузер переименован: ярлыки со старым именем заменяются новыми
    let _ = fs::remove_file(programs.join(OLD_LINK));
    shortcut(&programs.join(LINK), &target)?;
    if let Some(desktop) = desktop_dir() {
        let old = desktop.join(OLD_LINK);
        if link_target(&old).is_some_and(|t| t.starts_with(install_dir())) {
            let _ = fs::remove_file(old);
        }
        shortcut(&desktop.join(LINK), &target)?;
    }
    let exe = target.to_string_lossy().to_string();
    let size_kb = fs::metadata(&target).map(|m| m.len() / 1024).unwrap_or(0) as u32;
    let values = [
        ("DisplayName", "Alloy".to_string()),
        ("DisplayIcon", format!("{exe},0")),
        ("DisplayVersion", env!("CARGO_PKG_VERSION").to_string()),
        ("Publisher", "Alloy".to_string()),
        ("InstallLocation", dir.to_string_lossy().to_string()),
        ("UninstallString", format!("\"{exe}\" --uninstall")),
    ];
    for (name, value) in values {
        crate::system::set_string(UNINSTALL_KEY, Some(name), &value);
    }
    crate::system::set_dword(UNINSTALL_KEY, "EstimatedSize", size_kb);
    crate::system::set_dword(UNINSTALL_KEY, "NoModify", 1);
    crate::system::set_dword(UNINSTALL_KEY, "NoRepair", 1);
    Ok(target)
}

/// Удаление: ярлыки, запись в «Приложениях», регистрация браузера; папку стирает
/// отдельная команда после выхода (работающий exe удалить нельзя). Данные пользователя
/// (%APPDATA%\RustBrowser) остаются.
pub fn uninstall() {
    let programs = std::env::var_os("APPDATA")
        .map(PathBuf::from)
        .unwrap_or_default()
        .join(r"Microsoft\Windows\Start Menu\Programs");
    for name in [LINK, OLD_LINK] {
        let _ = fs::remove_file(programs.join(name));
        if let Some(desktop) = desktop_dir() {
            let link = desktop.join(name);
            // ярлык на рабочем столе убираем, только если он ведёт в папку установки
            if link_target(&link).is_some_and(|t| t.starts_with(install_dir())) {
                let _ = fs::remove_file(link);
            }
        }
    }
    crate::system::delete_key(UNINSTALL_KEY);
    crate::system::unregister();
    let dir = install_dir();
    let script = format!("ping -n 3 127.0.0.1 >nul & rmdir /s /q \"{}\"", dir.display());
    use std::os::windows::process::CommandExt;
    let _ = std::process::Command::new("cmd").args(["/c", &script]).creation_flags(0x0800_0000).spawn();
}

/// Подмена exe, даже работающего: старый переименовывается в «.old».
pub fn replace_exe(source: &Path, target: &Path) -> Result<(), String> {
    let old = target.with_extension("old");
    let _ = fs::remove_file(&old);
    if target.exists() {
        fs::rename(target, &old).map_err(|e| format!("не переименовать прежнюю версию: {e}"))?;
    }
    let partial = target.with_extension("new");
    let copied = fs::copy(source, &partial).and_then(|_| fs::rename(&partial, target));
    if let Err(error) = copied {
        // вернуть как было
        let _ = fs::remove_file(&partial);
        if old.exists() && !target.exists() {
            let _ = fs::rename(&old, target);
        }
        return Err(format!("не скопировать новую версию: {error}"));
    }
    Ok(())
}

/// Остатки прошлого обновления.
pub fn cleanup_old() {
    let old = current_exe().with_extension("old");
    let _ = fs::remove_file(old);
    // видеообоев больше нет — их папку в установленной копии убираем (около 120 МБ)
    if is_installed_copy() {
        let _ = fs::remove_dir_all(install_dir().join("wallpapers"));
    }
}

fn modified(path: &Path) -> Option<SystemTime> {
    fs::metadata(path).and_then(|m| m.modified()).ok()
}

/// Новее ли источник, чем работающий exe (и отличается ли по содержимому).
pub fn update_available(source: &Path) -> bool {
    let exe = current_exe();
    if !source.is_file() || same_path(source, &exe) {
        return false;
    }
    let (Some(src), Some(cur)) = (modified(source), modified(&exe)) else { return false };
    if src <= cur {
        return false;
    }
    let size = |p: &Path| fs::metadata(p).map(|m| m.len()).unwrap_or(0);
    size(source) != size(&exe) || fs::read(source).ok() != fs::read(&exe).ok()
}

// ---------- обновления с GitHub ----------

/// Репозиторий с релизами: у людей, поставивших браузер установщиком, новые версии
/// приходят отсюда (у разработчика источником может быть exe из папки проекта).
pub const REPO: &str = "darki234/rust-browser";

/// Релиз на GitHub: версия и exe для обновления (переносная сборка).
pub struct Release {
    pub version: String,
    pub url: String,
    /// SHA-256 файла из GitHub (поле digest), если GitHub его дал.
    pub sha256: Option<String>,
}

fn curl_text(args: &[&str]) -> Result<(Vec<u8>, String), String> {
    use std::os::windows::process::CommandExt;
    let output = std::process::Command::new("curl.exe")
        .args(["-s", "-L", "--proto", "=https", "--proto-redir", "=https", "-A", "RustBrowser-Updater", "-w", "\n%{http_code}"])
        .args(args)
        .creation_flags(0x0800_0000)
        .output()
        .map_err(|_| "нет curl.exe".to_string())?;
    let mut body = output.stdout;
    let split = body.iter().rposition(|&b| b == b'\n').ok_or("пустой ответ")?;
    let code = String::from_utf8_lossy(&body[split + 1..]).trim().to_string();
    body.truncate(split);
    Ok((body, code))
}

/// Последний релиз. None — релизов ещё нет.
pub fn latest_release() -> Result<Option<Release>, String> {
    let url = format!("https://api.github.com/repos/{REPO}/releases/latest");
    let (body, code) = curl_text(&["-m", "20", "-H", "Accept: application/vnd.github+json", &url])?;
    if code == "404" {
        return Ok(None);
    }
    if code != "200" {
        return Err(format!("GitHub ответил {code}"));
    }
    let value: serde_json::Value = serde_json::from_slice(&body).map_err(|_| "GitHub ответил непонятно")?;
    let version = value["tag_name"].as_str().unwrap_or("").trim_start_matches(['v', 'V']).to_string();
    // exe для обновления: переносная сборка, а не установщик
    let assets: Vec<&serde_json::Value> = value["assets"].as_array().into_iter().flatten().collect();
    let name = |a: &serde_json::Value| a["name"].as_str().unwrap_or("").to_lowercase();
    let asset = assets
        .iter()
        .find(|a| name(a).ends_with(".exe") && name(a).contains("portable"))
        .or_else(|| assets.iter().find(|a| name(a).ends_with(".exe") && !name(a).contains("setup")))
        .copied();
    let Some(asset) = asset else { return Ok(None) };
    let url = asset["browser_download_url"].as_str().unwrap_or("").to_string();
    if !url.starts_with("https://github.com/") || version.is_empty() {
        return Ok(None);
    }
    let sha256 = asset["digest"].as_str().and_then(|d| d.strip_prefix("sha256:")).map(str::to_lowercase);
    Ok(Some(Release { version, url, sha256 }))
}

/// Новее ли версия `a`, чем `b` (по числам: 0.10.0 > 0.9.3).
pub fn newer(a: &str, b: &str) -> bool {
    let parts = |v: &str| -> Vec<u64> { v.split(['.', '-']).map(|p| p.parse().unwrap_or(0)).take(3).collect() };
    parts(a) > parts(b)
}

/// Скачать exe релиза во временную папку и сверить контрольную сумму.
pub fn download_release(release: &Release) -> Result<PathBuf, String> {
    use sha2::{Digest, Sha256};
    let path = std::env::temp_dir().join(format!("RustBrowser-{}.exe", release.version.replace(|c: char| !c.is_ascii_alphanumeric() && c != '.', "")));
    let target = path.to_string_lossy().to_string();
    let (_, code) = curl_text(&["-m", "600", "--max-filesize", "157286400", "-o", &target, &release.url])?;
    if code != "200" {
        let _ = fs::remove_file(&path);
        return Err(format!("скачивание не удалось ({code})"));
    }
    if let Some(expected) = &release.sha256 {
        let bytes = fs::read(&path).map_err(|e| e.to_string())?;
        let actual: String = Sha256::digest(&bytes).iter().map(|b| format!("{b:02x}")).collect();
        if &actual != expected {
            let _ = fs::remove_file(&path);
            return Err("файл обновления повреждён (контрольная сумма не сошлась)".into());
        }
    }
    Ok(path)
}

/// Ставит обновление: со следующего запуска будет работать новая версия.
pub fn apply_update(source: &Path) -> Result<(), String> {
    let exe = current_exe();
    // проверка, что это действительно наш exe: в нём есть название браузера
    let bytes = fs::read(source).map_err(|e| e.to_string())?;
    let marker: Vec<u8> = "RustBrowser".bytes().collect();
    if bytes.len() < 1_000_000 || !bytes.starts_with(b"MZ") || !bytes.windows(marker.len()).any(|w| w == marker.as_slice()) {
        return Err("это не сборка Alloy".into());
    }
    replace_exe(source, &exe)

}

fn desktop_dir() -> Option<PathBuf> {
    use windows::Win32::UI::Shell::{FOLDERID_Desktop, SHGetKnownFolderPath, KF_FLAG_DEFAULT};
    unsafe {
        let path = SHGetKnownFolderPath(&FOLDERID_Desktop, KF_FLAG_DEFAULT, None).ok()?;
        let text = path.to_string().ok();
        windows::Win32::System::Com::CoTaskMemFree(Some(path.0 as _));
        text.map(PathBuf::from)
    }
}

/// Ярлык .lnk через IShellLinkW.
fn shortcut(link: &Path, target: &Path) -> Result<(), String> {
    use windows::core::{Interface, HSTRING};
    use windows::Win32::System::Com::{CoCreateInstance, IPersistFile, CLSCTX_INPROC_SERVER};
    use windows::Win32::UI::Shell::{IShellLinkW, ShellLink};
    unsafe {
        let shell: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).map_err(|e| e.to_string())?;
        shell.SetPath(&HSTRING::from(target.as_os_str())).map_err(|e| e.to_string())?;
        if let Some(dir) = target.parent() {
            let _ = shell.SetWorkingDirectory(&HSTRING::from(dir.as_os_str()));
        }
        let _ = shell.SetIconLocation(&HSTRING::from(target.as_os_str()), 0);
        let _ = shell.SetDescription(&HSTRING::from("Alloy — быстрый браузер"));
        if let Some(dir) = link.parent() {
            let _ = fs::create_dir_all(dir);
        }
        let file: IPersistFile = shell.cast().map_err(|e| e.to_string())?;
        file.Save(&HSTRING::from(link.as_os_str()), true).map_err(|e| e.to_string())
    }
}

fn link_target(link: &Path) -> Option<PathBuf> {
    use windows::core::{Interface, HSTRING};
    use windows::Win32::System::Com::{CoCreateInstance, IPersistFile, CLSCTX_INPROC_SERVER, STGM_READ};
    use windows::Win32::UI::Shell::{IShellLinkW, ShellLink};
    unsafe {
        let shell: IShellLinkW = CoCreateInstance(&ShellLink, None, CLSCTX_INPROC_SERVER).ok()?;
        let file: IPersistFile = shell.cast().ok()?;
        file.Load(&HSTRING::from(link.as_os_str()), STGM_READ).ok()?;
        let mut buffer = [0u16; 1024];
        shell.GetPath(&mut buffer, std::ptr::null_mut(), 0).ok()?;
        let end = buffer.iter().position(|&c| c == 0).unwrap_or(buffer.len());
        Some(PathBuf::from(String::from_utf16_lossy(&buffer[..end])))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versions_compare_by_numbers() {
        assert!(newer("0.10.0", "0.9.3"));
        assert!(newer("0.2.1", "0.2.0"));
        assert!(!newer("0.2.0", "0.2.0"));
        assert!(!newer("0.1.9", "0.2.0"));
        assert!(newer("1.0", "0.99.99"));
    }

    #[test]
    fn replace_keeps_old_copy_and_rolls_back() {
        let dir = std::env::temp_dir().join(format!("rb-installer-{}", std::process::id()));
        let _ = fs::create_dir_all(&dir);
        let (src, dst) = (dir.join("new.exe"), dir.join("app.exe"));
        fs::write(&src, b"new").unwrap();
        fs::write(&dst, b"old").unwrap();
        replace_exe(&src, &dst).unwrap();
        assert_eq!(fs::read(&dst).unwrap(), b"new");
        assert_eq!(fs::read(dst.with_extension("old")).unwrap(), b"old");
        // источника нет — прежняя версия возвращается на место
        assert!(replace_exe(&dir.join("missing.exe"), &dst).is_err());
        assert_eq!(fs::read(&dst).unwrap(), b"new");
        let _ = fs::remove_dir_all(dir);
    }
}
