# Alloy plugin packs — data-only API v1

A plugin pack is a UTF-8 JSON file that declares a theme, a running-window icon, gradient wallpaper, a restricted text-and-gradient startup splash, and/or new-tab widgets. Alloy validates the whole document before saving it under the user data directory (`plugins/<id>.json`). Packs do **not** contain JavaScript, HTML, CSS, binaries, or arbitrary file paths. The browser never evaluates plugin code.

## Install and manage

1. Create a JSON file following the schema below (or copy `docs/examples/cozy.plugin.json`).
2. Open **Settings → Appearance → Plugins and modifications → Import** and select it.
3. Enable or disable the pack there. Its theme becomes active when enabled; its wallpaper appears among new-tab wallpapers; its widgets appear in the new-tab widget picker.
4. Removing a pack also removes its contributed widgets and selects the default wallpaper if that pack's wallpaper was active. User-created widgets and saved photos are not affected.

Installed data stays local to the current Windows profile. Keep a copy of your JSON source if you want to edit or share it. Re-importing a pack with the same `id` updates it in place.

## Manifest schema

```json
{
  "id": "cozy-night",
  "name": "Cozy Night",
  "version": "1.0.0",
  "description": "Warm colors and a welcome card.",
  "theme": {
    "accent": "#d88b68",
    "background": "#17151b",
    "frame": "#211d25",
    "toolbar": "#2a252f",
    "surface": "#25212a",
    "text": "#f5edf2",
    "muted": "#b6aab4"
  },
  "icon": {
    "palette": ["#d88b68"],
    "pixels": [
      "................", ".......00.......", "......0000......", ".....000000.....",
      "....00000000....", "...0000000000...", "..000000000000..", ".00000000000000.",
      ".00000000000000.", "..000000000000..", "...0000000000...", "....00000000....",
      ".....000000.....", "......0000......", ".......00.......", "................"
    ]
  },
  "wallpaper": {
    "name": "Evening glow",
    "angle": 135,
    "colors": ["#49364f", "#202333", "#17151b"]
  },
  "splash": {
    "title": "Cozy Night",
    "subtitle": "Take a breath and begin.",
    "colors": ["#49364f", "#202333", "#17151b"],
    "duration_ms": 2200
  },
  "widgets": [
    {
      "id": "welcome",
      "title": "Welcome",
      "text": "A calm place to start.",
      "url": "https://example.org/",
      "wide": false
    }
  ]
}
```

### Rules and limits

- `id` and widget IDs: 1–48 lowercase ASCII letters, digits, or hyphens; widget IDs must be unique within a pack.
- `name`: 1–80 characters; `description`: at most 500; `version`: at most 32 characters.
- Colors must be six-digit hex (`#RRGGBB`). Theme fields are optional. The first enabled plugin declaring a theme supplies the UI colors.
- Optional `icon` is a 16×16 pixel grid, enlarged to a crisp 64×64 window/taskbar icon. `palette` contains 1–16 hex colors, pixels use `0`–`9`/`a`–`f` palette indexes, and `.` is transparent. The first enabled plugin with an icon wins. This changes the running window icon; the installer/executable file icon remains a build-time resource.
- Wallpaper colors: 2–5 hex colors, with integer `angle` from 0 to 359. Wallpaper is rendered as a browser-generated CSS gradient; no CSS is accepted from the pack.
- Optional `splash`: title (1–48 characters), subtitle (up to 120), 2–4 hex colors, and `duration_ms` from 800 to 8,000. Alloy renders the gradient and text with its built-in animation; the pack cannot supply an image or script.
- At most 12 widgets per pack and 32 installed packs. Widget `title` is 1–60 characters, `text` at most 1,000 characters. `url` is optional and must use `http://` or `https://`.
- File size limit: 256 KiB. Unknown manifest fields are rejected. A pack must declare at least one supported contribution.
- Widgets are static text and an optional link. To create richer widgets (weather, notes, to-do lists, calendar, rates, or timer), add one of the built-in widgets; arbitrary plugin code is intentionally not supported.
- The executable/installer icon remains a build-time resource. Plugin splashes are limited to the validated text and generated gradients above; custom splash images or video are not supported. A future API revision could add validated image assets without enabling code execution.

## Prompt for an AI coding assistant

> Create one Alloy data-only plugin pack as UTF-8 JSON following `docs/plugin-api.md`. Return only valid JSON. Do not include JavaScript, HTML, CSS, URLs in colors, file paths, or fields outside the manifest schema. Use a unique lowercase `id`; provide a cohesive theme and/or gradient wallpaper, optionally a 16×16 icon pixel grid and a short built-in splash, plus up to 12 useful static text/link widgets. Every color must be `#RRGGBB`, and links must use HTTP or HTTPS.
