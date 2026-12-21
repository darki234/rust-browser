<div align="center">

<img src="assets/icon.png" width="112" alt="Rust Browser">

# Rust Browser

**Лёгкий браузер для Windows и Android с интерфейсом в виде плавающего «острова»**

![Rust](https://img.shields.io/badge/Rust-2021-dea584?logo=rust&logoColor=white)
![Platform](https://img.shields.io/badge/Windows-WebView2-0078d4?logo=windows&logoColor=white)
![Android](https://img.shields.io/badge/Android-Kotlin-3ddc84?logo=android&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-blue)

</div>

<p align="center">
  <a href="promo/rust-browser-promo.mp4"><img src="promo/preview.jpg" width="720" alt="Промо-ролик Rust Browser"></a><br>
  <sub>▶ <a href="promo/rust-browser-promo.mp4">Промо-ролик</a> · 1:16</sub>
</p>

<p align="center">
  <img src="docs/start.png" width="49%" alt="Новая вкладка">
  <img src="docs/site.png" width="49%" alt="Сайт во вкладке">
</p>

---

## ✨ Возможности

| | |
|---|---|
| 🏝️ **Остров** | плавающая панель с адресной строкой, прячется при прокрутке; режимы «только сайт» и «компакт», вертикальные вкладки |
| 🗂️ **Вкладки** | группы и закрепление, поиск по открытым вкладкам, восстановление недавно закрытых вкладок и групп (в том числе после перезапуска) |
| 🖼️ **Поиск по фото** | отправка выбранного изображения в Google или Яндекс |
| 🔎 **Поиск по сервисам** | добавьте в запрос «YouTube», «Википедия», «GitHub» или «карты» — поиск откроется в нужном сервисе (например, «братишкин ютуб») |
| 🧩 **Модификации** | безопасные JSON-плагины с предпросмотром темы, значка, обоев, заставки и виджетов |
| 🛡️ **Блокировка** | встроенный uBlock Origin Lite и собственный список блокировки |
| 🌙 **Внешний вид** | темы, оттенок панели от сайта, фото- и видеообои; локальные JSON-модификации для цветов, градиентов и виджетов |
| 🔐 **Приватность** | менеджер паролей и карт с шифрованием, проверка паролей на утечки, автозаполнение |
| ⌨️ **Удобство** | редактор горячих клавиш, поиск по клавишам, перевод страниц, картинка в картинке |
| 🔄 **Синхронизация** | закладки и история между Windows и Android через зашифрованный файл в облачной папке (например, OneDrive) |

## 📥 Установка

Скачайте `RustBrowser-Setup-<версия>.exe` со страницы [Releases](https://github.com/darki234/rust-browser/releases) и запустите. Права администратора не нужны: браузер ставится для текущего пользователя в `%LOCALAPPDATA%\Programs\Rust Browser`, удаляется через «Параметры → Приложения». Если на компьютере нет движка Microsoft Edge WebView2, установщик скачает его сам. Новые версии браузер получает с GitHub автоматически.

Для Android — тестовый APK `Alloy-<версия>-android-debug.apk` со страницы Releases. Он подписан debug-ключом и не подходит для обновления поверх APK с другой подписью или для публикации в Google Play.

### Выпуск новой версии

1. Поднять `version` в `Cargo.toml`.
2. Поставить тег `v<версия>` и отправить его на GitHub — сборка `Windows` в GitHub Actions сама прогонит тесты, соберёт установщик и `…-portable.exe`, создаст релиз и приложит файлы.
3. Локально, если нужно: `powershell -ExecutionPolicy Bypass -File installer/build.ps1` (нужен [Inno Setup 6](https://jrsoftware.org/isinfo.php): `winget install JRSoftware.InnoSetup`) — всё нужное появится в `dist`. APK собирается отдельно на машине с ключом `android/rustbrowser.keystore` и прикладывается к релизу вручную.

## 🚀 Сборка

### Windows

Нужны [Rust](https://rustup.rs) (stable) и WebView2 Runtime.

```powershell
cargo build --release
```

Готовый файл: `target/release/rust-browser.exe`.

### Android

Нужны JDK и Android SDK. Сборка подписывается локальным ключом `android/rustbrowser.keystore`, в репозитории его нет: создайте свой с тем же именем или поправьте `signingConfigs` в `android/app/build.gradle.kts`.

```powershell
.\android\build.ps1
```

Скрипт рассчитан на мои пути (`D:\Android`), поправьте их под себя.

## 🧪 Проверки

```powershell
cargo test
```

Сквозные проверки браузера описаны в [`tests/e2e/README.md`](tests/e2e/README.md). Формат безопасных data-only плагинов и инструкция для создания своих тем, обоев и виджетов — в [`docs/plugin-api.md`](docs/plugin-api.md); пример пакета — [`docs/examples/cozy.plugin.json`](docs/examples/cozy.plugin.json).

## 🧱 Устройство

| Путь | Что там |
|---|---|
| `src/` | десктопный браузер на Rust: окно (`tao` + `wry`), WebView2, блокировщик, пароли, синхронизация |
| `src/ui/` | интерфейс острова и страниц |
| `android/` | версия для Android (Kotlin, Jetpack Compose) |
| `assets/` | иконки и скрипты их генерации |
| `tests/e2e/` | сквозные проверки |

## 📄 Лицензия

[MIT](LICENSE)
