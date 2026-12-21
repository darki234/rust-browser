'use strict';

// ---------- помощники ----------

const BOOT = window.__BOOT__ || { inprivate: false, version: '', engine: '' };
const $ = (selector, root = document) => root.querySelector(selector);
const send = (cmd, data = {}) => window.ipc.postMessage(JSON.stringify({ cmd, ...data }));

/** Создаёт элемент. Данные со страниц попадают только как текст, не как HTML. */
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'style') el.style.cssText = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  // Icon-only controls already have a localized title; expose it as the stable accessible name too.
  if (tag === 'button' && !attrs['aria-label'] && attrs.title) el.setAttribute('aria-label', attrs.title);
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
}

const ICONS = {
  back: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
  forward: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
  reload: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  download: '<path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3 2"/>',
  library: '<path d="M4 4v16"/><path d="M9 4v16"/><path d="m14 5 5 15"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  alert: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7.5v5"/><path d="M12 16.5h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><path d="M12 2.5c3 3 3 16 0 19"/><path d="M12 2.5c-3 3-3 16 0 19"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M4 7h16"/><path d="M18 7v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V7"/><path d="M9 7V4h6v3"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  open: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M19 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h4"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chart: '<path d="M4 19h16"/><path d="m5 15 4.5-4.5 3.5 3L19 7"/><path d="M15 7h4v4"/>',
  shrink: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  dots: '<circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  mask: '<path d="M3 10c0-2 1.5-3 4-3h10c2.5 0 4 1 4 3 0 4-2.5 7-5 7-1.6 0-2.4-1.5-4-1.5S9.6 17 8 17c-2.5 0-5-3-5-7z"/><circle cx="8.5" cy="11" r="1.4" fill="currentColor"/><circle cx="15.5" cy="11" r="1.4" fill="currentColor"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  code: '<path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/>',
  expand: '<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/>',
  zoom: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.5-4.5"/><path d="M8 11h6"/><path d="M11 8v6"/>',
  bar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/><path d="M7 6.5h3"/>',
  pin: '<path d="M9 4h6l-1 5 3 3v2H7v-2l3-3z"/><path d="M12 14v6"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  speaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>',
  muted: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="m17 9 5 6"/><path d="m22 9-5 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  pause: '<path d="M8 5v14"/><path d="M16 5v14"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  cookie: '<path d="M12 3a9 9 0 1 0 9 9 3 3 0 0 1-3-3 3 3 0 0 1-3-3 3 3 0 0 1-3-3z"/><path d="M8.5 11.5h.01M12 16h.01M15.5 13h.01" stroke-width="2.6"/>',
  gauge: '<path d="M4.5 18a9 9 0 1 1 15 0"/><path d="m12 13 4-5"/><circle cx="12" cy="13" r="1.4" fill="currentColor"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z"/><path d="M5 19 13 11"/>',
  bolt: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/><path d="M17.5 8h1M17.5 11h1"/>',
  window: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 9h18"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  smile: '<circle cx="12" cy="12" r="9.5"/><path d="M8 14.5a5 5 0 0 0 8 0"/><path d="M9 9.5h.01M15 9.5h.01" stroke-width="2.6"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3"/><path d="m16 7 3 3"/><path d="m14 9 2 2"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.2 3.1"/><path d="M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="m3 3 18 18"/>',
  puzzle: '<path d="M10 3.5a2 2 0 0 1 4 0V6h4a1 1 0 0 1 1 1v4h-2.5a2 2 0 0 0 0 4H19v4a1 1 0 0 1-1 1h-4v-2.5a2 2 0 0 0-4 0V20H6a1 1 0 0 1-1-1v-4h2.5a2 2 0 0 0 0-4H5V7a1 1 0 0 1 1-1h4z"/>',
  translate: '<path d="M4 5h8"/><path d="M8 3v2"/><path d="M5.5 5c.8 3 3.3 5.6 6 6.5"/><path d="M10.5 5c-.7 3.2-3 6-6.5 7.5"/><path d="m12 20 4-9 4 9"/><path d="M13.4 17h5.2"/>',
  pip: '<rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><rect x="12" y="11.5" width="7" height="5" rx="1" fill="currentColor"/>',
  moon2: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19"/><path d="M6 15h4"/>',
  home: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  split: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M12 4v16"/>',
  cut: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M8.1 15.9 18 4"/><path d="M15.9 15.9 6 4"/>',
  paste: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v2H9z"/>',
  pastego: '<rect x="4" y="4" width="11" height="16" rx="2"/><path d="M7 4h5v2H7z"/><path d="M14 15h7"/><path d="m18 12 3 3-3 3"/>',
  selectall: '<path d="M4 7V5a1 1 0 0 1 1-1h2M17 4h2a1 1 0 0 1 1 1v2M20 17v2a1 1 0 0 1-1 1h-2M7 20H5a1 1 0 0 1-1-1v-2"/><path d="M9 9h6v6H9z"/>',
  'win-min': '<path d="M5 12h14" stroke-width="1.2"/>',
  'win-max': '<rect x="5.5" y="5.5" width="13" height="13" rx="2" stroke-width="1.2"/>',
  'win-restore': '<rect x="5.5" y="8.5" width="10" height="10" rx="2" stroke-width="1.2"/><path d="M8.5 5.5h8a2 2 0 0 1 2 2v8" stroke-width="1.2"/>',
  'win-close': '<path d="m6 6 12 12M18 6 6 18" stroke-width="1.2"/>',
};

function icon(name, size = 17) {
  const template = document.createElement('template');
  const small = name.startsWith('win-') ? 15 : size;
  template.innerHTML =
    `<svg viewBox="0 0 24 24" width="${small}" height="${small}" fill="none" stroke="currentColor" ` +
    `stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
  return template.content.firstChild;
}

for (const el of document.querySelectorAll('[data-icon]')) el.prepend(icon(el.dataset.icon));

function parseUrl(url) {
  try { return new URL(url); } catch { return null; }
}

const hostOf = (url) => (parseUrl(url)?.hostname || '').replace(/^www\./, '');

/** Адрес в том виде, в каком его приятно читать: без https:// и хвостового слэша. */
function prettyUrl(url) {
  return url.replace(/^https:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
}

function hashHue(text) {
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return hash % 360;
}

/** Значок сайта: известный адрес значка, иначе favicon.ico, иначе цветная буква. */
// растёт, когда браузер нашёл новый значок: плитки перерисуются с ним
let iconsVersion = 0;

function favicon(url, large = false, known = '') {
  const parsed = parseUrl(url);
  const box = h('span', { class: large ? 'fav lg' : 'fav' });
  if (!parsed || !parsed.protocol.startsWith('http')) {
    box.append(icon('globe', large ? 22 : 14));
    return box;
  }
  // Сразу цветная буква, а картинка подменяет её, только когда загрузилась:
  // через медленную сеть значок может идти секунды, пустого места не будет.
  const host = hostOf(url) || '?';
  box.textContent = host[0].toUpperCase();
  box.classList.add('letter');
  box.style.setProperty('--hue', hashHue(host));
  const img = new Image();
  img.onload = () => {
    if (img.naturalWidth < 2) return;
    box.classList.remove('letter');
    box.replaceChildren(img);
  };
  // Крупный значок браузер находит сам (apple-touch-icon и т. п.) и хранит у себя;
  // не нашёл — пробуем обычный favicon.ico.
  const fallback = known || parsed.origin + '/favicon.ico';
  if (large && !known) {
    img.onerror = () => { img.onerror = null; img.src = fallback; };
    img.src = 'http://rb.localhost/siteicon/' + encodeURIComponent(host.replace(/^www\./, '')) + '?v=' + iconsVersion;
  } else {
    // значок с сайта не дошёл (медленная сеть) — берём сохранённый на диске
    img.onerror = () => { img.onerror = null; img.src = 'http://rb.localhost/siteicon/' + encodeURIComponent(host.replace(/^www\./, '')) + '?v=' + iconsVersion; };
    img.src = fallback;
  }
  return box;
}

function formatBytes(bytes) {
  if (!(bytes > 0)) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** power;
  return `${value.toFixed(value >= 100 || power === 0 ? 0 : 1)} ${units[power]}`;
}

/** Перезапускает CSS-анимацию, привязанную к классу. */
function replay(el, cls) {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

let toastTimer = 0;
/** Уведомление с кнопкой (например, «Вернуть»): висит дольше обычного. */
function toastAction(text, label, onClick) {
  toast(text);
  const box = $('#toast');
  const button = h('button', { class: 'toast-btn' }, label);
  button.addEventListener('click', () => { onClick(); box.classList.remove('show'); setTimeout(() => send('toast', {}), 350); });
  box.append(button);
  send('toast', { w: box.offsetWidth, h: box.offsetHeight });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.classList.remove('show');
    toastTimer = setTimeout(() => send('toast', {}), 350);
  }, 5000);
}

function toast(text) {
  const el = $('#toast');
  el.textContent = text;
  el.classList.add('show');
  // поверх сайта окно интерфейса узкое — просим место под уведомление
  send('toast', { w: el.offsetWidth, h: el.offsetHeight });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    toastTimer = setTimeout(() => send('toast', {}), 350);
  }, 2200);
}

// ---------- состояние ----------

let S = {
  tabs: [], closedTabs: [], active: 0, bookmarked: false, bookmarks: [],
  downloads: [], adblock: true, blockedTotal: 0,
  engines: [], search: '', settings: {}, dark: false, maximized: false, fullscreen: false,
  plugins: BOOT.plugins || [],
};
const activeTab = () => S.tabs.find((tab) => tab.id === S.active);
const engineName = () => S.engines.find((engine) => engine.id === S.search)?.name || 'интернете';

const el = {
  chrome: $('#chrome'), titlebar: $('#titlebar'), tabs: $('#tabs'),
  back: $('#back'), forward: $('#forward'), reload: $('#reload'),
  url: $('#url'), siteicon: $('#siteicon'), star: $('#star'), zoombadge: $('#zoombadge'),
  shield: $('#shield'), badge: $('#shieldbadge'), downloads: $('#downloads'),
  hubbtn: $('#hubbtn'), menubtn: $('#menubtn'), progress: $('#progress'),
  favbar: $('#favbar'), findq: $('#findq'), findcount: $('#findcount'),
  sheet: $('#sheet'), suggestions: $('#suggestions'),
  clock: $('#clock'), date: $('#date'), startq: $('#startq'), tiles: $('#tiles'), stat: $('#stat'),
  layer: $('#layer'), backdrop: $('#backdrop'),
  hub: $('#hub'), hubh1: $('#hubh1'), hubq: $('#hubq'), hubaction: $('#hubaction'),
  hublist: $('#hublist'), hubind: $('#hubind'), menu: $('#menu'), catcher: $('#menucatcher'),
};

document.body.classList.toggle('inprivate', BOOT.inprivate);
$('#hubfoot').textContent = `Alloy ${BOOT.version}` + (BOOT.engine ? ` · WebView2 ${BOOT.engine}` : '');

// Delete закрывает вкладку только из интерфейса, но никогда не стирает текст в поле.
const updateDeleteHotkey = () => {
  const active = document.activeElement;
  const editing = !!active?.closest?.('input, textarea, select, [contenteditable="true"]');
  send('delete_tab_mode', { enabled: document.hasFocus() && !editing });
};
document.addEventListener('focusin', updateDeleteHotkey);
document.addEventListener('focusout', () => setTimeout(updateDeleteHotkey, 0));
// Клик по не-фокусируемой части панели (например, заголовку вкладки) тоже возвращает режим.
document.addEventListener('pointerdown', () => setTimeout(updateDeleteHotkey, 0), true);
window.addEventListener('focus', updateDeleteHotkey);
window.addEventListener('blur', () => send('delete_tab_mode', { enabled: false }));

// ---------- оформление: цвет, анимации, виды панели и новой вкладки ----------

function hexToHsl(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return [h, s, l];
}

const hsl = (h, s, l) => `hsl(${((h % 360) + 360) % 360} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`;

let appearanceKey = null;
let pluginThemePropsApplied = [];
const PLUGIN_THEME_PROPS = {
  accent: '--accent', background: '--bg', frame: '--frame', toolbar: '--toolbar',
  surface: '--surface', text: '--text', muted: '--muted',
};
function applyAppearance(s) {
  const pluginTheme = (S.plugins || []).find((plugin) => plugin.enabled && plugin.theme)?.theme || null;
  const key = [s.accent, s.panelColor, s.tintFrame, s.siteTint, s.motion, s.barStyle, !!S.siteOnly, s.newtabLayout, S.dark, s.theme, s.glass, s.islandWidth, s.islandRadius, s.islandTabs, s.tileSize, JSON.stringify(pluginTheme)].join('|');
  if (key === appearanceKey) return;
  appearanceKey = key;
  const root = document.documentElement.style;
  // плоские темы приносят свою палитру — свой цвет браузера их не перекрашивает
  const palette = PALETTE_THEMES.some(([id]) => id === s.theme) ? s.theme : '';
  if (palette) document.documentElement.dataset.palette = palette;
  else delete document.documentElement.dataset.palette;
  if (s.accent && !palette) {
    // из одного цвета — вся палитра: оттенок для тёмной и светлой темы и два соседних для узоров
    const [h, sat, l] = hexToHsl(s.accent);
    const light = S.dark ? Math.max(l, 0.68) : Math.min(Math.max(l, 0.42), 0.56);
    const satx = Math.min(1, Math.max(sat, 0.55));
    root.setProperty('--accent', hsl(h, satx, light));
    root.setProperty('--accent-2', hsl(h + 50, satx, light));
    root.setProperty('--accent-3', hsl(h - 140, satx * 0.9, light));
    root.setProperty('--on-accent', light > 0.6 ? '#10111a' : '#ffffff');
    root.setProperty('--frame-glow', hsl(h, satx, light).replace(')', ' / 0.14)'));
  } else {
    for (const name of ['--accent', '--accent-2', '--accent-3', '--on-accent', '--frame-glow']) root.removeProperty(name);
  }
  for (const name of pluginThemePropsApplied) root.removeProperty(name);
  pluginThemePropsApplied = [];
  if (pluginTheme) {
    for (const [key, property] of Object.entries(PLUGIN_THEME_PROPS)) {
      if (!pluginTheme[key]) continue;
      root.setProperty(property, pluginTheme[key]);
      pluginThemePropsApplied.push(property);
    }
  }
  const body = document.body.classList;
  body.toggle('panel-custom', /^#[0-9a-f]{6}$/i.test(s.panelColor || ''));
  if (body.contains('panel-custom')) {
    root.setProperty('--panel-custom', s.panelColor);
    const rgb = [1, 3, 5].map((i) => parseInt(s.panelColor.slice(i, i + 2), 16));
    const brightness = (rgb[0] * 299 + rgb[1] * 587 + rgb[2] * 114) / 1000;
    root.setProperty('--panel-ink', brightness > 150 ? '#171820' : '#f5f6fa');
  } else {
    root.removeProperty('--panel-custom');
    root.removeProperty('--panel-ink');
  }
  body.toggle('tint', !!s.tintFrame);
  for (const m of ['smooth', 'fast', 'bouncy', 'off']) body.toggle('motion-' + m, s.motion === m);
  // вертикальные вкладки на время «только сайта» уступают обычной полосе: её проще прятать
  const bar = S.siteOnly && s.barStyle === 'vertical' ? 'classic' : s.barStyle;
  for (const b of ['classic', 'compact', 'floating', 'vertical', 'island']) body.toggle('bar-' + b, bar === b);
  // остров: ширина в процентах окна, скругление 0–100 % (100 % — капсула при высоте 46 px)
  body.toggle('island-tabs', s.barStyle === 'island' && !!s.islandTabs);
  root.setProperty('--island-w', String(s.islandWidth ?? 62));
  root.setProperty('--island-r', Math.round(((s.islandRadius ?? 100) / 100) * 23) + 'px');
  requestAnimationFrame(reportChrome);
  for (const n of ['clock', 'minimal', 'tiles', 'greeting']) body.toggle('nt-' + n, s.newtabLayout === n);
  for (const n of ['s', 'm', 'l']) body.toggle('tiles-' + n, (s.tileSize || 'm') === n);
  body.toggle('amoled', s.theme === 'amoled');
  // стекло: непрозрачность панелей 100 % − выбранная прозрачность
  body.toggle('glass', s.glass > 0);
  root.setProperty('--glass-a', (100 - (s.glass || 0)) + '%');
}

// Плоские тёмные темы: цвета взяты из приложения Lumi (Lumi, Ember, Moss, Steel) и из Ryoku.
// [id, название, подпись, фон, панель, линия, текст, акцент]
const PALETTE_THEMES = [
  ['lumi', 'Lumi', 'Чёрная, белый акцент', '#000000', '#121212', '#2c2c2e', '#f5f5f7', '#ffffff'],
  ['ember', 'Ember', 'Тёплая, угольная', '#0e0b0a', '#1a1412', '#3a2a24', '#f5ebe6', '#e07040'],
  ['moss', 'Moss', 'Глубокий зелёный', '#0a100e', '#121a17', '#2a3a32', '#e6f2ec', '#1db954'],
  ['steel', 'Steel', 'Сталь и синева', '#0c0e12', '#151820', '#2c3344', '#eef1f6', '#6b8cae'],
  ['ryoku', 'Ryoku', 'Бумага и тушь', '#000000', '#0a0a0a', 'rgba(205,196,186,.26)', '#cdc4ba', '#e2342a'],
];

/** Настройки цвета не действуют на плоские темы (у них своя палитра) — там их прячем. */
function paletteFree(nodes) {
  settingsUpdaters.push(() => {
    const palette = PALETTE_THEMES.some(([id]) => id === S.settings.theme);
    nodes.forEach((node) => { node.style.display = palette ? 'none' : ''; });
  });
  return nodes;
}

function themeCards() {
  const cards = PALETTE_THEMES.map(([id, name, note, bg, bar, line, text, accent]) => {
    const card = h('button', {
      class: 'theme-card', title: name,
      style: `--tp-bg:${bg};--tp-bar:${bar};--tp-line:${line};--tp-text:${text};--tp-accent:${accent}`,
      onclick: () => set('theme', id),
    }, h('span', { class: 'tp' }, h('i'), h('b'), h('s'), h('u')), h('span', { class: 'tn' }, name), h('span', { class: 'td' }, note));
    settingsUpdaters.push(() => card.classList.toggle('on', S.settings.theme === id));
    return card;
  });
  return h('div', {},
    h('div', { class: 'set' }, h('div', { class: 'label' }, 'Плоские темы')),
    h('div', { class: 'themes' }, ...cards));
}

const PALETTE = [
  ['', 'Индиго', '#4f5bf5'], ['#2f7cf6', 'Синий'], ['#12a4b5', 'Бирюза'], ['#22a06b', 'Зелёный'],
  ['#7bb31a', 'Лайм'], ['#e39b0e', 'Янтарь'], ['#f2672a', 'Оранжевый'], ['#e5484d', 'Красный'],
  ['#e04a9a', 'Розовый'], ['#8b5cf6', 'Фиолетовый'], ['#6b7280', 'Графит'],
];

function colorSetting() {
  const swatches = PALETTE.map(([value, name, shown]) => {
    const button = h('button', { class: 'swatch', title: name, style: `--c:${shown || value}`, onclick: () => set('accent', value) });
    settingsUpdaters.push(() => button.classList.toggle('on', (S.settings.accent || '') === value));
    return button;
  });
  const picker = h('input', { type: 'color', class: 'swatch custom', title: 'Свой цвет' });
  picker.addEventListener('input', () => set('accent', picker.value));
  settingsUpdaters.push(() => {
    const custom = S.settings.accent && !PALETTE.some(([v]) => v === S.settings.accent);
    picker.classList.toggle('on', !!custom);
    picker.value = S.settings.accent || '#4f5bf5';
  });
  return h('div', { class: 'set wallset' },
    h('div', { class: 'label' }, 'Цвет браузера', h('small', {}, 'Кнопки, выделение, узоры обоев — последний кружок для своего цвета')),
    h('div', { class: 'walls swatches' }, ...swatches, picker));
}

function panelColorSetting() {
  const picker = h('input', { type: 'color', class: 'swatch custom', title: 'Выбрать цвет панели' });
  picker.addEventListener('input', () => set('panel_color', picker.value));
  const reset = h('button', { class: 'text-btn outline', onclick: () => set('panel_color', '') }, 'Цвет темы');
  settingsUpdaters.push(() => {
    const color = S.settings.panelColor || '';
    picker.value = /^#[0-9a-f]{6}$/i.test(color) ? color : '#41414b';
    picker.classList.toggle('on', !!color);
    reset.disabled = !color;
  });
  return setting('Свой цвет панели вкладок', 'Задайте любой цвет для верхней панели и строки адреса. Кнопка «Цвет темы» вернёт оформление выбранной темы.', picker, reset);
}

let lastActiveTab = null;
let lastScrollKey = '';
let wasSiteOnly = false;
let lastUrlInTab = false;
function setState(next) {
  // Rust присылает только изменившиеся части: закладки, загрузки и параметры — не каждый раз.
  S = { ...S, ...next };
  document.documentElement.dataset.theme = S.dark ? 'dark' : 'light';
  document.body.classList.toggle('maximized', S.maximized);
  document.body.classList.toggle('fullscreen', S.fullscreen);
  document.body.classList.toggle('favbar', !!S.settings.favbar);
  document.body.classList.toggle('panel-open', !!S.panelOpen);
  $('#panelbtn').classList.toggle('on', !!S.panelOpen);
  applyAppearance(S.settings);
  document.body.classList.toggle('site-only', !!S.siteOnly);
  if (urlInTab() !== lastUrlInTab) { lastUrlInTab = urlInTab(); requestAnimationFrame(measureUrl); }
  if (!!S.siteOnly !== wasSiteOnly) {
    wasSiteOnly = !!S.siteOnly;
    if (wasSiteOnly) toast('Только сайт: панели — у верхнего края окна. Выход — Ctrl+Shift+F');
    requestAnimationFrame(reportChrome);
  }
  if (S.active !== lastActiveTab) { lastActiveTab = S.active; setIslandHidden(false); }
  renderTabs();
  // вкладки внутри острова прокручиваются: активная всегда на виду
  // (только когда сменилась активная или число вкладок: состояние приходит до 25 раз в секунду)
  const scrollKey = S.active + '|' + S.tabs.length + '|' + tabsScroll();
  if (scrollKey !== lastScrollKey) {
    lastScrollKey = scrollKey;
    if (tabsScroll()) tabEls.get(S.active)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  renderToolbar();
  renderFavbar();
  renderStart();
  renderPasswordKey();
  renderExtButton();
  renderMyButtons();
  renderAutofillButton();
  renderSplitButton();
  renderCompact();
  // фокус ушёл со строки (в неактивном окне blur может не прийти) — сворачиваем
  if (urlbox.classList.contains('expanded') && document.activeElement !== el.url && !sheetOpen) collapseUrl();
  requestAnimationFrame(measureUrl);
  el.menubtn.classList.toggle('dot', !!S.install?.updateReady);
  if (hubSection && hubSection !== 'history') renderHubList(false);
  if (menuKind === 'main') refreshMainMenu();
}

// Высоту панели знает только интерфейс: сообщаем её Rust, чтобы страница встала ровно под ней.
let lastChrome = 0;
// При вертикальных вкладках панель — колонка слева: тогда важна её ширина.
let lastChromeKey = '';
const vertical = () => document.body.classList.contains('bar-vertical');
// «Остров» висит над страницей: Rust показывает интерфейс только в полосе вкладок
// и в самом острове (с его скруглением), а страница начинается сразу под вкладками.
const islandFloats = () => document.body.classList.contains('bar-island') && !document.body.classList.contains('island-tabs');
let islandHidden = false;
let floatKey = '';
function chromeShape() {
  if (!islandFloats() || document.body.classList.contains('fullscreen')) return null;
  const top = Math.round(el.titlebar.getBoundingClientRect().bottom);
  const parts = [[0, 0, innerWidth, top, 0]];
  if (!islandHidden) {
    for (const node of [$('#toolbar'), $('#favbar'), $('#findbar'), ...(sheetOpen ? [el.sheet] : [])]) {
      const r = node.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || getComputedStyle(node).display === 'none') continue;
      const radius = parseFloat(getComputedStyle(node).borderTopLeftRadius) || 0;
      // вырез чуть внутри скругления: снаружи него тёмный фон окна — на светлом сайте он был виден дугой
      parts.push([Math.round(r.left), Math.round(r.top), Math.round(r.width) - 1, Math.round(r.height) - 1, radius ? Math.round(radius) + 1 : 0]);
    }
  }
  return { top, parts };
}
function reportChrome() {
  const box = el.chrome.getBoundingClientRect();
  const side = vertical() ? Math.round(box.width) : 0;
  const real = side ? 0 : Math.round(box.height);
  const compact = document.body.classList.contains('compact-mode');
  const siteOnly = compact && !!S.siteOnly;
  const height = siteOnly ? 4 : compact ? 6 : real;
  if (!height && !side) return;
  // «только сайт»: страница от самого верха, а над ней — невидимая полоска для наведения
  // (раскрытые панели — целиком, с запасом под тень)
  const float = siteOnly
    ? { top: 0, parts: [[0, 0, innerWidth, compactOpen ? real + 40 : 4, 0]] }
    : compact ? null : chromeShape();
  const key = height + '|' + side + '|' + JSON.stringify(float);
  if (key === floatKey) return;
  floatKey = key;
  lastChromeKey = height + '|' + side;
  lastChrome = height || side;
  document.documentElement.style.setProperty('--bar-h', real + 'px');
  document.documentElement.style.setProperty('--side-w', side + 'px');
  // раскрытый компактный режим вырос — окно интерфейса растёт вместе с ним
  if (compact && compactOpen && !layerKind) send('overlay', { mode: 'sheet', height: compactExtra() + (sheetOpen ? sheetHeight : 0) });
  // страница начинается под вкладками: снимок под меню и библиотекой — оттуда же
  document.body.classList.toggle('island-float', !!float && !siteOnly);
  if (float) document.documentElement.style.setProperty('--page-top', float.top + 'px');
  send('chrome', { height, side, float });
}
new ResizeObserver(reportChrome).observe(el.chrome);
// скругление «Острова» меняется плавно, а размер при этом тот же — без этого форма
// выреза снималась в начале анимации (скругление 0) и оставалась с квадратными углами
for (const id of ['#toolbar', '#favbar', '#findbar']) {
  $(id).addEventListener('transitionend', (event) => {
    if (event.target === event.currentTarget && event.propertyName.includes('radius')) reportChrome();
  });
}
addEventListener('resize', reportChrome);

// Прокрутка вниз прячет остров (страницу видно целиком), вверх — возвращает.
// Не прячем, пока в нём что-то делают: печатают адрес, открыто меню, идёт поиск.
let islandTimer = 0;
function setIslandHidden(hidden) {
  if (hidden && (document.activeElement === el.url || menuKind || document.body.classList.contains('finding'))) return;
  if (hidden === islandHidden) return;
  clearTimeout(islandTimer);
  if (hidden) {
    document.body.classList.add('island-hidden');
    // форму окна меняем, когда остров уже уехал, — иначе он обрезался бы на глазах
    islandTimer = setTimeout(() => { islandHidden = true; reportChrome(); }, 220);
  } else {
    islandHidden = false;
    reportChrome();
    document.body.classList.remove('island-hidden');
  }
}
function pageScroll(down, y) {
  if (!islandFloats()) return;
  setIslandHidden(down && y > 80);
}
el.titlebar.addEventListener('mouseenter', () => setIslandHidden(false));

// ---------- окно ----------

$('#win-min').addEventListener('click', () => send('minimize'));
$('#win-max').addEventListener('click', () => send('maximize'));
$('#win-close').addEventListener('click', () => send('close'));

// Пустое место в полосе вкладок двигает окно, двойной щелчок разворачивает.
// вкладки внутри острова и в одной строке с панелью листаются колесом мыши
function tabsScroll() { return ['island-tabs', 'bar-classic', 'bar-compact', 'bar-floating'].some((c) => document.body.classList.contains(c)); }
el.tabs.addEventListener('wheel', (event) => {
  if (!tabsScroll() || el.tabs.scrollWidth <= el.tabs.clientWidth) return;
  event.preventDefault();
  el.tabs.scrollLeft += event.deltaY || event.deltaX;
}, { passive: false });

// в «Острове» пустые поля по бокам — тоже место, за которое тянут окно
el.chrome.addEventListener('mousedown', (event) => {
  if (event.button !== 0 || event.target !== el.chrome) return;
  if (event.detail === 2) send('maximize');
  else send('drag');
});
el.titlebar.addEventListener('mousedown', (event) => {
  if (event.button !== 0) return;
  const free = event.target === el.titlebar || event.target.classList.contains('drag') || event.target === el.tabs;
  if (!free) return;
  if (event.detail === 2) send('maximize');
  else send('drag');
});

// двойной щелчок в текстовом поле выделяет слово (webkit делает это сам, но body{user-select:none}
// и preventDefault на панели могут помешать — делаем явно)
function wordAt(input, pos) {
  const value = input.value;
  if (pos >= value.length) return [value.length, value.length];
  let start = pos, end = pos;
  while (start > 0 && /[\p{L}\p{N}_'-]/u.test(value[start - 1])) start--;
  while (end < value.length && /[\p{L}\p{N}_'-]/u.test(value[end])) end++;
  if (start === end) end = Math.min(value.length, start + 1);
  return [start, end];
}
document.addEventListener('dblclick', (event) => {
  const input = event.target.closest && event.target.closest('input[type=text], input[type=number], textarea');
  if (!input) return;
  const [start, end] = wordAt(input, input.selectionStart ?? 0);
  input.setSelectionRange(start, end);
});
for (const edge of document.querySelectorAll('.rz')) {
  edge.addEventListener('mousedown', (event) => {
    if (event.button === 0) send('resize', { dir: edge.dataset.dir });
  });
}

// ---------- вкладки ----------

const tabEls = new Map();

const newTabBtn = $('#newtab');

function aliveTabNodes() {
  return [...el.tabs.children].filter((node) => node.classList.contains('tab') && !node.classList.contains('leave'));
}

function renderTabs() {
  const alive = new Set(S.tabs.map((tab) => tab.id));
  const current = aliveTabNodes();
  const wantedIds = S.tabs.map((tab) => tab.id);
  const orderChanged = current.length !== wantedIds.length || current.some((node, i) => Number(node.dataset.id) !== wantedIds[i]);
  // Геометрию читаем только когда порядок действительно меняется: иначе 25 Гц
  // обновлений состояния принудительно пересчитывали layout всех вкладок.
  const before = orderChanged ? new Map(current.map((node) => [node, node.getBoundingClientRect().left])) : null;
  for (const [id, node] of tabEls) {
    if (alive.has(id)) continue;
    tabEls.delete(id);
    node.classList.add('leave');
    setTimeout(() => node.remove(), 260);
  }
  for (const tab of S.tabs) {
    let node = tabEls.get(tab.id);
    if (!node) {
      node = makeTab(tab.id);
      tabEls.set(tab.id, node);
      el.tabs.insertBefore(node, newTabBtn);
    }
    updateTab(node, tab);
  }

  // Порядок мог поменяться (перетаскивание, закрепление) — переставляем и анимируем сдвиг.
  const wanted = S.tabs.map((tab) => tabEls.get(tab.id));
  if (orderChanged) {
    groupChips.forEach((chip) => chip.remove()); // метки групп встанут заново ниже
    for (const node of wanted) el.tabs.insertBefore(node, newTabBtn);
    for (const node of wanted) {
      const was = before.get(node);
      if (was == null) continue;
      const dx = was - node.getBoundingClientRect().left;
      if (Math.abs(dx) > 1) {
        node.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }],
          { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    }
  }
  renderGroups();
  // только что созданная группа: сразу предлагаем дать ей имя
  if (groupJustCreated && groupChips.has(groupJustCreated)) {
    const gid = groupJustCreated;
    groupJustCreated = 0;
    requestAnimationFrame(() => openGroupMenu(gid, groupChips.get(gid)));
  }
}

function makeTab(id) {
  const close = h('span', { class: 'close tab-btn', title: 'Закрыть вкладку (Ctrl+W)' }, icon('x', 13));
  close.addEventListener('click', (event) => {
    event.stopPropagation();
    send('close_tab', { id });
  });
  const audio = h('span', { class: 'audio tab-btn' });
  audio.addEventListener('click', (event) => {
    event.stopPropagation();
    send('mute', { id });
  });
  const node = h('div', { class: 'tab' },
    h('i', { class: 'bg' }), h('i', { class: 'foot l' }), h('i', { class: 'foot r' }),
    h('span', { class: 'fav' }), h('span', { class: 'title' }), audio, close);
  node.dataset.id = id;
  node.addEventListener('pointerdown', (event) => { hidePeek(true); startTabDrag(event, id, node); });
  // наведение на вкладку — через мгновение карточка со снимком страницы
  node.addEventListener('mouseenter', () => schedulePeek(id, node));
  node.addEventListener('mouseleave', () => hidePeek());
  node.addEventListener('auxclick', (event) => {
    if (event.button === 1) send('close_tab', { id });
  });
  node.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    openTabMenu(id, event.clientX, event.clientY);
  });
  return node;
}

function updateTab(node, tab) {
  const active = tab.id === S.active;
  const title = tab.start ? 'Новая вкладка' : tab.title || prettyUrl(tab.url) || 'Загрузка…';
  // адрес во вкладке: активная показывает сайт и путь вместо заголовка
  const asUrl = urlInTab() && active && !tab.start && !!tab.url;
  const shown = asUrl ? prettyUrl(tab.url).replace(/^http:\/\//, '') : title;
  const audioKey = tab.muted ? 'muted' : tab.audio ? 'on' : '';
  const renderState = [active, !!tab.pinned, !!tab.sleeping, title, asUrl, shown, !!tab.loading, !!tab.start, tab.url, tab.favicon, audioKey];
  if (node._tabRenderState?.length === renderState.length && node._tabRenderState.every((value, i) => value === renderState[i])) return;
  node._tabRenderState = renderState;
  node.classList.toggle('active', active);
  node.classList.toggle('pinned', !!tab.pinned);
  node.classList.toggle('sleeping', !!tab.sleeping && !active);
  node.classList.toggle('urltab', asUrl);
  const titleEl = node.querySelector('.title');
  if (titleEl.textContent !== shown) titleEl.textContent = shown;
  node.title = tab.sleeping && tab.id !== S.active ? `${title}\nВкладка спит и не тратит ресурсы` : title;

  // Разбираем адрес сайта для значка только при реальном изменении состояния вкладки.
  const key = tab.loading ? 'loading' : tab.start ? 'start' : (tab.favicon || parseUrl(tab.url)?.origin || '');
  // Значок пересоздаём, только когда он действительно меняется.
  if (node.dataset.fav !== key) {
    node.dataset.fav = key;
    const fav =
      key === 'loading' ? h('span', { class: 'spinner fav' })
      : key === 'start' ? h('span', { class: 'fav' }, icon('search', 14))
      : favicon(tab.url, false, tab.favicon);
    node.querySelector('.fav').replaceWith(fav);
  }

  const audio = node.querySelector('.audio');
  if (audio.dataset.k !== audioKey) {
    audio.dataset.k = audioKey;
    audio.className = 'audio tab-btn' + (audioKey ? ' on' : '') + (tab.muted ? ' muted' : '');
    audio.replaceChildren(icon(tab.muted ? 'muted' : 'speaker', 14));
    audio.title = tab.muted ? 'Включить звук вкладки' : 'Выключить звук вкладки';
  }
}

// Перетаскивание идёт за тем указателем, которым его начали: второе касание
// (палец, перо) не должно сбивать вкладку с места и ронять захват.
const dragPointers = new Set();

/** Плашку группы можно тянуть: переезжает вся группа целиком. Простой щелчок — свернуть. */
function startGroupDrag(event, gid, chip) {
  if (event.button !== 0 || event.isPrimary === false || dragPointers.size) return;
  dragPointers.add(event.pointerId);
  const vert = vertical();
  const pos = (e) => (vert ? e.clientY : e.clientX);
  const move = vert ? 'translateY' : 'translateX';
  // единицы перестановки: плашка со своими вкладками или одна вкладка
  const chipGroup = new Map([...groupChips].map(([g, node]) => [node, g]));
  const tabByNode = new Map([...tabEls].map(([id, node]) => [node, S.tabs.find((t) => t.id === id)]));
  const units = [];
  for (const node of el.tabs.children) {
    if (chipGroup.has(node)) { units.push({ group: chipGroup.get(node), nodes: [node], count: 0, pinned: false }); continue; }
    const tab = tabByNode.get(node);
    if (!tab || node.classList.contains('leave')) continue;
    const last = units[units.length - 1];
    if (tab.group && last && last.group === tab.group) { last.nodes.push(node); last.count++; continue; }
    units.push({ group: 0, nodes: [node], count: 1, pinned: !!tab.pinned });
  }
  for (const u of units) {
    const rects = u.nodes.map((n) => n.getBoundingClientRect()).filter((r) => r.width || r.height);
    u.start = Math.min(...rects.map((r) => (vert ? r.top : r.left)));
    u.end = Math.max(...rects.map((r) => (vert ? r.bottom : r.right)));
  }
  const from = units.findIndex((u) => u.group === gid);
  if (from < 0) return;
  const dragged = units[from];
  const firstFree = units.findIndex((u) => !u.pinned);
  const span = dragged.end - dragged.start + 4;
  const startPos = pos(event);
  let dragging = false;
  let target = from;
  try { chip.setPointerCapture(event.pointerId); } catch (e) { /* указатель уже отпущен */ }

  const onMove = (ev) => {
    if (ev.pointerId !== event.pointerId) return;
    const dx = pos(ev) - startPos;
    if (!dragging && Math.abs(dx) < 6) return;
    if (!dragging) {
      dragging = true;
      dragged.nodes.forEach((n) => n.classList.add('dragging'));
      units.forEach((u) => u !== dragged && u.nodes.forEach((n) => n.classList.add('shifting')));
    }
    const min = units[firstFree].start - dragged.start;
    const max = units[units.length - 1].end - dragged.end;
    const shift = Math.max(min, Math.min(max, dx));
    dragged.nodes.forEach((n) => { n.style.transform = `${move}(${shift}px)`; });
    // группа шире вкладки — место ищем по её переднему краю, а не по центру
    const lead = shift > 0 ? dragged.end + shift : dragged.start + shift;
    target = from;
    units.forEach((u, i) => {
      if (u.pinned) return;
      const middle = (u.start + u.end) / 2;
      if (i < from && lead <= middle + 1) target = Math.min(target, i);
      if (i > from && lead >= middle - 1) target = Math.max(target, i);
    });
    units.forEach((u, i) => {
      if (u === dragged) return;
      let offset = 0;
      if (from < i && i <= target) offset = -span;
      else if (target <= i && i < from) offset = span;
      u.nodes.forEach((n) => { n.style.transform = offset ? `${move}(${offset}px)` : ''; });
    });
  };
  let finished = false;
  const onUp = (ev) => {
    if (finished || ev.pointerId !== event.pointerId) return;
    finished = true;
    dragPointers.delete(event.pointerId);
    chip.removeEventListener('pointermove', onMove);
    chip.removeEventListener('pointerup', onUp);
    chip.removeEventListener('pointercancel', onUp);
    removeEventListener('pointerup', onUp, true);
    removeEventListener('pointercancel', onUp, true);
    if (!dragging) {
      send('group_edit', { group: gid, collapsed: !groupOf(gid)?.collapsed });
      return;
    }
    units.forEach((u) => u.nodes.forEach((n) => { n.classList.remove('dragging', 'shifting'); n.style.transform = ''; }));
    if (target === from) return;
    // место среди остальных вкладок: сколько их окажется перед группой
    const before = units.filter((u, i) => u !== dragged && (target > from ? i <= target : i < target));
    send('move_group', { group: gid, index: before.reduce((sum, u) => sum + u.count, 0) });
  };
  chip.addEventListener('pointermove', onMove);
  chip.addEventListener('pointerup', onUp);
  chip.addEventListener('pointercancel', onUp);
  // запас на случай, если захват указателя не сработал: отпустили где угодно — перетаскивание кончилось
  addEventListener('pointerup', onUp, true);
  addEventListener('pointercancel', onUp, true);
}

/** Нажатие активирует вкладку, а протягивание переставляет её среди соседей. */
function startTabDrag(event, id, node) {
  if (event.button !== 0 || event.isPrimary === false || dragPointers.size || event.target.closest('.tab-btn')) return;
  dragPointers.add(event.pointerId);
  const wasActive = id === S.active;
  send('activate', { id });

  const nodes = aliveTabNodes();
  const from = nodes.indexOf(node);
  // вкладки в строку тянутся по горизонтали, в колонку — по вертикали
  const vert = vertical();
  const axis = vert
    ? { pos: (e) => e.clientY, start: (r) => r.top, end: (r) => r.bottom, size: (r) => r.height, move: 'translateY' }
    : { pos: (e) => e.clientX, start: (r) => r.left, end: (r) => r.right, size: (r) => r.width, move: 'translateX' };
  const rects = nodes.map((n) => n.getBoundingClientRect());
  const startX = axis.pos(event);
  let dragging = false;
  let target = from;
  try { node.setPointerCapture(event.pointerId); } catch (e) { /* указатель уже отпущен */ }

  let detach = false;
  const strip = el.tabs.getBoundingClientRect();
  const move = (ev) => {
    if (ev.pointerId !== event.pointerId) return;
    // протянули вниз далеко за полосу вкладок — вкладка уедет в новое окно
    const away = vert ? ev.clientX > strip.right + 70 : ev.clientY > strip.bottom + 70;
    detach = dragging && away && !S.tabs.find((t) => t.id === id)?.start;
    node.classList.toggle('detaching', detach);
    const dx = axis.pos(ev) - startX;
    if (!dragging && Math.abs(dx) < 6) return;
    if (!dragging) {
      dragging = true;
      node.classList.add('dragging');
      nodes.forEach((n) => n !== node && n.classList.add('shifting'));
    }
    // вкладки свёрнутых групп спрятаны (нулевой размер) — местом для вставки они не считаются
    const shown = rects.filter((r) => axis.size(r) > 0);
    const min = axis.start(shown[0]) - axis.start(rects[from]);
    const max = axis.end(shown[shown.length - 1]) - axis.end(rects[from]);
    const shift = Math.max(min, Math.min(max, dx));
    node.style.transform = `${axis.move}(${shift}px)`;

    const center = axis.start(rects[from]) + axis.size(rects[from]) / 2 + shift;
    target = from;
    rects.forEach((r, i) => {
      if (!axis.size(r)) return;
      const middle = axis.start(r) + axis.size(r) / 2;
      // запас в пиксель: дотянутая до края вкладка должна встать на крайнее место,
      // даже если дробные координаты чуть разошлись
      if (i < from && center <= middle + 1) target = Math.min(target, i);
      if (i > from && center >= middle - 1) target = Math.max(target, i);
    });
    const width = axis.size(rects[from]) + (vert ? 2 : 0);
    nodes.forEach((n, i) => {
      if (n === node) return;
      let offset = 0;
      if (from < i && i <= target) offset = -width;
      else if (target <= i && i < from) offset = width;
      n.style.transform = offset ? `${axis.move}(${offset}px)` : '';
    });
  };

  let finished = false;
  const up = (ev) => {
    if (finished || ev.pointerId !== event.pointerId) return;
    finished = true;
    dragPointers.delete(event.pointerId);
    node.removeEventListener('pointermove', move);
    node.removeEventListener('pointerup', up);
    node.removeEventListener('pointercancel', up);
    removeEventListener('pointerup', up, true);
    removeEventListener('pointercancel', up, true);
    // адрес во вкладке: щелчок по уже активной вкладке открывает строку ввода
    if (!dragging && wasActive && urlInTab() && !activeTab()?.start) openUrlFromTab(node);
    if (!dragging) return;
    // Сразу ставим вкладку на новое место, чтобы ничего не прыгало до ответа Rust.
    for (const n of nodes) {
      n.classList.remove('shifting', 'dragging', 'detaching');
      n.style.transform = '';
    }
    if (detach) {
      send('detach', { id });
      return;
    }
    if (target !== from) {
      const ref = target > from ? nodes[target].nextSibling : nodes[target];
      el.tabs.insertBefore(node, ref);
      send('move_tab', { id, index: target });
    }
  };

  node.addEventListener('pointermove', move);
  node.addEventListener('pointerup', up);
  node.addEventListener('pointercancel', up);
  // запас на случай, если захват указателя не сработал: отпустили где угодно — перетаскивание кончилось
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
}

newTabBtn.addEventListener('click', () => send('new_tab'));
el.tabs.addEventListener('dblclick', (event) => {
  if (event.target === el.tabs) send('new_tab');
});

// ---------- панель навигации ----------

let lastTabId = 0;
let lastBookmarked = false;
let lastBlocked = 0;
let lastZoom = 1;

function applySiteTint(tab) {
  const rgb = S.settings.siteTint && tab?.siteColor;
  document.body.classList.toggle('site-tint', !!rgb);
  if (rgb && Array.isArray(rgb) && rgb.length === 3 && rgb.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)) {
    document.documentElement.style.setProperty('--site-color', `rgb(${rgb.join(' ')})`);
  } else {
    document.documentElement.style.removeProperty('--site-color');
  }
}

function renderBlockedState(tab, switched = false) {
  el.shield.classList.toggle('off', !S.adblock);
  el.shield.title = S.adblock
    ? `Блокировка рекламы включена — на этой странице: ${tab.blocked}. Нажмите, чтобы выключить`
    : 'Блокировка рекламы выключена. Нажмите, чтобы включить';
  const count = S.adblock ? tab.blocked : 0;
  el.badge.textContent = count > 99 ? '99+' : count;
  el.badge.classList.toggle('show', count > 0);
  if (count > lastBlocked && !switched) replay(el.badge, 'bump');
  lastBlocked = count;
}

function blockedProgress(counts, total) {
  const byId = new Map(counts);
  for (const tab of S.tabs) if (byId.has(tab.id)) tab.blocked = byId.get(tab.id);
  S.blockedTotal = total;
  const tab = activeTab();
  if (tab) renderBlockedState(tab);
  if (hubSection === 'settings') renderHubList(false);
}

function renderToolbar() {
  const tab = activeTab();
  if (!tab) return;
  applySiteTint(tab);
  const switched = tab.id !== lastTabId;
  lastTabId = tab.id;
  if (document.body.classList.contains('start') !== tab.start) {
    document.body.classList.toggle('start', tab.start);
    updateLive();
  }
  if (switched && tab.start) wake();

  el.back.disabled = !tab.canBack;
  el.forward.disabled = !tab.canForward;
  // перевод: страница не по-русски или уже переведённая (тогда — вернуть оригинал)
  const translated = !!tab.translated || /\.translate\.goog\//.test(tab.url);
  const foreign = !!tab.lang && !/^(ru|und)/.test(tab.lang) && /^https?:/.test(tab.url);
  const tb = $('#translatebtn');
  tb.classList.toggle('show', !tab.start && (translated || foreign));
  tb.classList.toggle('on', translated);
  tb.title = translated ? 'Показать оригинал' : 'Перевести страницу на русский';
  // «картинка в картинке» — когда на странице играет видео
  $('#pipbtn').classList.toggle('show', !tab.start && !!tab.audio && !!tab.video);
  const boost = siteBoost(tab);
  $('#boostbtn').classList.toggle('show', !tab.start && (!!tab.audio || !!tab.video || boost !== 100));
  $('#boostbtn').classList.toggle('on', boost !== 100);
  $('#boostbtn .boostval').textContent = boost !== 100 ? boost + '%' : '';
  el.reload.disabled = tab.start;
  el.reload.classList.toggle('loading', tab.loading);
  el.reload.title = tab.loading ? 'Остановить (Esc)' : 'Обновить (F5)';
  el.progress.classList.toggle('loading', tab.loading);

  if (document.activeElement !== el.url || switched) {
    el.url.value = prettyUrl(tab.url);
    if (switched) closeSheet();
  }
  const scheme = parseUrl(tab.url)?.protocol;
  const kind = scheme === 'https:' ? 'secure' : scheme === 'http:' ? 'insecure' : '';
  if (el.siteicon.dataset.kind !== kind) {
    el.siteicon.dataset.kind = kind;
    el.siteicon.className = kind;
    el.siteicon.replaceChildren(icon(kind === 'secure' ? 'lock' : kind === 'insecure' ? 'alert' : 'search', 15));
    el.siteicon.title =
      kind === 'secure' ? 'Защищённое соединение' : kind === 'insecure' ? 'Соединение не защищено' : '';
  }

  const zoom = Math.round(tab.zoom * 100);
  el.zoombadge.textContent = zoom + '%';
  el.zoombadge.classList.toggle('show', zoom !== 100 && !tab.start);
  if (tab.zoom !== lastZoom && !switched) replay(el.zoombadge, 'bump');
  lastZoom = tab.zoom;

  el.star.style.visibility = tab.start ? 'hidden' : 'visible';
  el.star.classList.toggle('on', S.bookmarked);
  el.star.title = S.bookmarked ? 'Убрать из избранного (Ctrl+D)' : 'Добавить в избранное (Ctrl+D)';
  if (S.bookmarked && !lastBookmarked && !switched) replay(el.star, 'pop');
  lastBookmarked = S.bookmarked;

  renderBlockedState(tab, switched);

  if (switched && finding) closeFind(false);
  renderDownloadRing();
  applyToolbarPrefs();
  updateAllTabsButton();
}

// ---------- что показывать на панели и в меню ----------
const TOOLBAR_TOOLS = [
  ['shield', 'Блокировщик рекламы'], ['extbtn', 'Расширения'], ['downloads', 'Загрузки'],
  ['hubbtn', 'Избранное и журнал'], ['splitbtn', 'Разделить экран'], ['panelbtn', 'Боковая панель'],
];
function applyToolbarPrefs() {
  const hidden = new Set(S.settings.hiddenTools || []);
  for (const [id] of TOOLBAR_TOOLS) $('#' + id)?.classList.toggle('user-hidden', hidden.has(id));
}
function setToolHidden(id, hide) {
  const list = new Set(S.settings.hiddenTools || []);
  if (hide) list.add(id); else list.delete(id);
  set('hidden_tools', [...list]);
}
function setMenuHidden(key, hide) {
  const list = new Set(S.settings.hiddenMenu || []);
  if (hide) list.add(key); else list.delete(key);
  set('hidden_menu', [...list]);
}
// правый щелчок по кнопке панели — убрать её
for (const [id, name] of TOOLBAR_TOOLS) {
  $('#' + id)?.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const button = event.currentTarget;
    showMenu('tool', [
      h('div', { class: 'menu-title' }, name),
      item({ icon: 'x', label: 'Убрать с панели', onClick: () => { setToolHidden(id, true); toast('Вернуть кнопку: Параметры → Панели и вкладки'); } }),
      item({ icon: 'gear', label: 'Настроить панель и меню', onClick: () => { settingsCat = 'layout'; openHub('settings'); } }),
    ], () => {
      const anchor = button.getBoundingClientRect();
      el.menu.style.left = Math.max(8, Math.min(anchor.left - 10, innerWidth - 280)) + 'px';
      el.menu.style.top = anchor.bottom + 10 + 'px';
    });
  });
}

// ---------- все вкладки: список с поиском, когда вкладки не помещаются ----------
const allTabsBtn = $('#alltabs');
function updateAllTabsButton() {
  const overflow = tabsScroll() && el.tabs.scrollWidth > el.tabs.clientWidth + (el.tabs.classList.contains('overflow') ? -20 : 2);
  allTabsBtn.classList.toggle('show', overflow || menuKind === 'alltabs');
  const was = el.tabs.classList.contains('overflow');
  el.tabs.classList.toggle('overflow', overflow);
  $('#titlebar').classList.toggle('overflow', overflow);
  // полоса только что стала прокручиваться (или активная вкладка уехала за край) — показываем активную;
  // раньше её «показывали» до включения прокрутки, и она оставалась за кнопкой «+»
  const active = tabEls.get(S.active);
  if (overflow && active) {
    const strip = el.tabs.getBoundingClientRect(), r = active.getBoundingClientRect();
    if (!was || r.right > strip.right - 44 || r.left < strip.left) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}
addEventListener('resize', updateAllTabsButton);
// новые вкладки раскрываются анимацией — помещаются ли все, видно только когда она закончится
el.tabs.addEventListener('transitionend', (event) => { if (event.propertyName.includes('width') || event.propertyName === 'flex-basis' || event.propertyName === 'max-width') updateAllTabsButton(); });
el.tabs.addEventListener('animationend', () => updateAllTabsButton());
allTabsBtn.addEventListener('click', () => (menuKind === 'alltabs' ? closeMenu() : openAllTabs()));

function openAllTabs() {
  const query = h('input', { type: 'text', class: 'alltabs-q', placeholder: 'Поиск по вкладкам и закрытым', spellcheck: 'false' });
  const list = h('div', { class: 'alltabs-list' });
  const recent = S.closedTabs?.[0];
  const rows = recent ? [(() => {
    const row = h('button', { class: 'mi alltabs-row recently-closed' },
      h('span', { class: 'ic' }, icon('undo', 15)),
      h('span', { class: 'lbl' }, h('b', {}, recent.title || hostOf(recent.url) || recent.url), h('small', {}, `Недавно закрыта · ${hostOf(recent.url) || 'локальный файл'}`)));
    row.addEventListener('click', () => { closeMenu(); send('reopen_tab'); });
    row.dataset.text = `недавно закрыта ${recent.title || ''} ${recent.url || ''}`.toLowerCase();
    return row;
  })()] : [];
  rows.push(...S.tabs.map((tab) => {
    const close = h('button', { class: 'icon-btn small', title: 'Закрыть вкладку' }, icon('x', 14));
    const row = h('button', { class: 'mi alltabs-row' + (tab.id === S.active ? ' current' : '') + (tab.sleeping ? ' sleeping' : '') },
      h('span', { class: 'ic' }, favicon(tab.url, false, tab.favicon)),
      h('span', { class: 'lbl' }, h('b', {}, tab.title || hostOf(tab.url) || 'Новая вкладка'), h('small', {}, hostOf(tab.url) || '')),
      tab.audio ? h('span', { class: 'kb' }, icon('speaker', 14)) : null,
      close);
    row.addEventListener('click', () => { closeMenu(); send('activate', { id: tab.id }); });
    row.addEventListener('auxclick', (event) => { if (event.button === 1) { event.preventDefault(); send('close_tab', { id: tab.id }); row.remove(); } });
    close.addEventListener('click', (event) => { event.stopPropagation(); send('close_tab', { id: tab.id }); row.remove(); });
    row.dataset.text = ((tab.title || '') + ' ' + (tab.url || '')).toLowerCase();
    return row;
  }));
  list.append(...rows);
  query.addEventListener('input', () => {
    const q = query.value.trim().toLowerCase();
    rows.forEach((row) => { row.style.display = !q || row.dataset.text.includes(q) ? '' : 'none'; });
    menuItems = rows.filter((row) => row.isConnected && row.style.display !== 'none');
    menuSel = menuItems.length ? 0 : -1;
    menuItems.forEach((node, i) => node.classList.toggle('sel', i === menuSel));
  });
  query.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && menuSel < 0 && menuItems[0]) { event.preventDefault(); menuItems[0].click(); }
  });
  showMenu('alltabs', [h('div', { class: 'menu-title' }, `Вкладки · ${S.tabs.length}`), query, list], (rect) => {
    const anchor = allTabsBtn.getBoundingClientRect();
    el.menu.style.top = anchor.bottom + 6 + 'px';
    el.menu.style.left = Math.max(8, Math.min(anchor.right, innerWidth - 8) - rect.width) + 'px';
    el.menu.style.transformOrigin = 'top right';
  }).then(() => {
    menuItems = rows;
    setTimeout(() => {
      query.focus();
      list.querySelector('.current')?.scrollIntoView({ block: 'center' });
    }, 30);
  });
}

let dlAnimTimer = 0, dlDoneSeen = null;
let dlRunningSeen = new Set();
let dlStartAnimatedAt = -Infinity;
function animateDownloadStart() {
  dlStartAnimatedAt = performance.now();
  replay(el.downloads, 'bounce');
  clearTimeout(dlAnimTimer);
  dlAnimTimer = setTimeout(() => el.downloads.classList.remove('bounce'), 1300);
}

function downloadProgress(id, received, total) {
  const download = S.downloads.find((item) => item.id === id);
  if (!download) return;
  download.received = received;
  download.total = total;
  renderDownloadRing();
  if (hubSection === 'downloads') renderHubList(false);
}

function renderDownloadRing() {
  // Обнаруживаем старт по состоянию, а не только по прямому IPC-вызову: UI мог ещё загружаться.
  const running = S.downloads.filter((d) => d.state === 'progress' || d.state === 'paused');
  const runningIds = new Set(running.map((d) => d.id));
  // Резервный путь на случай, если UI ещё не успел принять прямое событие Rust.
  if ([...runningIds].some((id) => !dlRunningSeen.has(id)) && performance.now() - dlStartAnimatedAt > 500) animateDownloadStart();
  dlRunningSeen = runningIds;

  // загрузка закончилась — короткая зелёная вспышка, чтобы было видно и маленький файл
  const done = new Set(S.downloads.filter((d) => d.state === 'done').map((d) => d.id));
  if (dlDoneSeen && [...done].some((id) => !dlDoneSeen.has(id))) {
    replay(el.downloads, 'dl-done');
    setTimeout(() => el.downloads.classList.remove('dl-done'), 1400);
  }
  dlDoneSeen = done;
  el.downloads.classList.toggle('active', running.length > 0);
  const total = running.reduce((sum, d) => sum + Math.max(d.total, 0), 0);
  const received = running.reduce((sum, d) => sum + d.received, 0);
  const known = running.length > 0 && running.every((d) => d.total > 0);
  el.downloads.classList.toggle('unknown', running.length > 0 && !known);
  if (known) {
    el.downloads.style.setProperty('--offset', (100.5 * (1 - received / total)).toFixed(1));
  } else {
    el.downloads.style.removeProperty('--offset');
  }
}

el.siteicon.addEventListener('mousedown', (event) => event.preventDefault());
el.siteicon.addEventListener('click', () => {
  const tab = activeTab();
  if (tab && !tab.start && /^https?:/.test(tab.url)) send('site_info');
});

function showSiteInfo(info) {
  const tab = activeTab();
  const zoom = Math.round(info.zoom * 100);
  const row = (name, text) => h('div', { class: 'si-row' }, h('span', { class: 'ic' }, icon(name, 16)), h('span', { class: 'lbl' }, text));
  const nodes = [
    h('div', { class: 'si-head ' + (info.secure ? 'ok' : 'bad') },
      h('span', { class: 'si-icon' }, icon(info.secure ? 'lock' : 'alert', 20)),
      h('div', {},
        h('b', {}, info.secure ? 'Подключение защищено' : 'Подключение не защищено'),
        h('small', {}, info.host))),
    h('div', { class: 'si-note' }, info.secure
      ? 'Данные между вами и сайтом шифруются: их не прочитать по пути.'
      : 'Не вводите на этом сайте пароли и данные карт — их могут перехватить.'),
    sep(),
    row('shield', S.adblock
      ? (info.ubol ? `Реклама и трекеры блокируются uBlock Origin Lite${info.blocked ? ` · по списку доменов: ${info.blocked}` : ''}` : `Заблокировано на странице: ${info.blocked}`)
      : 'Блокировка рекламы выключена'),
    h('div', { class: 'si-row' },
      h('span', { class: 'ic' }, icon('cookie', 16)),
      h('span', { class: 'lbl' }, `Файлы cookie сайта: ${info.cookies}`),
      info.cookies > 0 && h('button', { class: 'text-btn outline', onclick: () => send('site_clear_cookies') }, 'Удалить')),
    zoom !== 100 && h('div', { class: 'si-row' },
      h('span', { class: 'ic' }, icon('zoom', 16)),
      h('span', { class: 'lbl' }, `Масштаб для этого сайта: ${zoom}%`),
      h('button', { class: 'text-btn outline', onclick: () => { send('zoom', { dir: 'reset' }); closeMenu(); } }, 'Сбросить')),
  ].filter(Boolean);
  if (!tab) return;
  showMenu('site', nodes, () => {
    const anchor = el.siteicon.getBoundingClientRect();
    el.menu.style.left = Math.max(8, anchor.left - 10) + 'px';
    el.menu.style.top = anchor.bottom + 10 + 'px';
    el.menu.style.transformOrigin = 'top left';
  });
}

el.back.addEventListener('click', () => send('back'));
el.forward.addEventListener('click', () => send('forward'));
el.reload.addEventListener('click', () => send(activeTab()?.loading ? 'stop' : 'reload'));
el.star.addEventListener('click', () => send('bookmark_toggle'));
el.zoombadge.addEventListener('click', () => send('zoom', { dir: 'reset' }));
el.shield.addEventListener('click', () => {
  send('adblock_toggle');
  toast(S.adblock ? 'Блокировка рекламы выключена' : 'Блокировка рекламы включена');
});
el.downloads.addEventListener('click', () => openHub('downloads'));
el.hubbtn.addEventListener('click', () => openHub(hubSection || 'bookmarks'));
$('#panelbtn').addEventListener('click', () => send('toggle_panel'));
el.menubtn.addEventListener('click', () => (menuKind === 'main' ? closeMenu() : openMainMenu()));

// ---------- панель избранного ----------

let favKey = null;

function renderFavbar() {
  if (!S.settings.favbar) return;
  const key = JSON.stringify(S.bookmarks);
  if (key === favKey) return;
  favKey = key;
  const chips = S.bookmarks.map((bookmark) => h('button', {
    class: 'chip', title: `${bookmark.title}\n${bookmark.url}`,
    onclick: (event) => send('open', { url: bookmark.url, background: event.ctrlKey }),
    onauxclick: (event) => { if (event.button === 1) send('open', { url: bookmark.url, background: true }); },
  }, favicon(bookmark.url), h('span', {}, bookmark.title || hostOf(bookmark.url))));
  el.favbar.replaceChildren(...(chips.length
    ? chips
    : [h('span', { class: 'favbar-hint' }, 'Добавляйте сайты в избранное звёздочкой — они появятся здесь')]));
}

// ---------- поиск по странице ----------

let finding = false;
let findTimer = 0;

function openFind() {
  if (activeTab()?.start) return;
  finding = true;
  document.body.classList.add('finding');
  el.findq.focus();
  el.findq.select();
  if (el.findq.value.trim()) send('find', { term: el.findq.value });
}

function closeFind(notify = true) {
  if (!finding) return;
  finding = false;
  document.body.classList.remove('finding');
  el.findcount.textContent = '';
  if (notify) send('find_close');
}

function setFind(index, count) {
  if (!finding) return;
  const none = el.findq.value && count === 0;
  el.findcount.classList.toggle('none', none);
  // WebView2 считает совпадения с единицы; до первого перехода номер может быть -1.
  el.findcount.textContent = !el.findq.value ? '' : none ? 'Нет совпадений'
    : index > 0 ? `${index} из ${count}` : `${count} совп.`;
}

el.findq.addEventListener('input', () => {
  clearTimeout(findTimer);
  findTimer = setTimeout(() => {
    if (el.findq.value) send('find', { term: el.findq.value });
    else { el.findcount.textContent = ''; send('find', { term: '' }); }
  }, 120);
});
el.findq.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') send(event.shiftKey ? 'find_prev' : 'find_next');
  else if (event.key === 'Escape') { event.stopPropagation(); closeFind(); }
});
$('#findnext').addEventListener('click', () => send('find_next'));
$('#findprev').addEventListener('click', () => send('find_prev'));
$('#findclose').addEventListener('click', () => closeFind());

// ---------- адресная строка и подсказки ----------

let suggestSeq = 0;
let suggestRows = [];
let selected = -1;
let sheetOpen = false;

let sheetHeight = 0;

function closeSheet() {
  suggestSeq++; // запоздавшие ответы больше не подходят
  if (!sheetOpen) return;
  sheetOpen = false;
  sheetHeight = 0;
  selected = -1;
  suggestRows = [];
  el.sheet.classList.remove('open');
  if (!layerKind) send('overlay', compactOpen ? { mode: 'sheet', height: compactExtra() } : { mode: 'none' });
  if (islandFloats()) reportChrome();
}

function go(text) {
  closeSheet();
  el.url.blur();
  send('navigate', { text });
}

// Исправление опечатки или раскладки приходит из фонового потока чуть позже подсказок.
let lastSuggest = { seq: -1, list: [] };
let lastFix = { seq: -1, fix: null };
function setFix(seq, fix) {
  lastFix = { seq, fix };
  if (fix && lastSuggest.seq === seq) setSuggestions(seq, lastSuggest.list);
}

let lastNetSuggest = { seq: -1, list: [] };
function setNetSuggestions(seq, list) {
  if (!Array.isArray(list) || !list.length) return;
  lastNetSuggest = { seq, list };
  if (lastSuggest.seq === seq) setSuggestions(seq, lastSuggest.list, true);
}

function setSuggestions(seq, list, keepNet = false) {
  const text = el.url.value.trim();
  if (seq !== suggestSeq || document.activeElement !== el.url || !text || S.settings.searchSuggestions === false) return;
  if (!keepNet && lastNetSuggest.seq !== seq) lastNetSuggest = { seq, list: [] };
  lastSuggest = { seq, list };
  // сеть отвечает чуть позже: строки поисковика — после своих закладок и журнала
  const net = lastNetSuggest.seq === seq ? lastNetSuggest.list.filter((q) => !list.some((i) => (i.title || i.url) === q)) : [];
  const fix = lastFix.seq === seq ? lastFix.fix : null;

  // Первая строка — то, что произойдёт по Enter с набранным текстом.
  const looksLikeUrl = !text.includes(' ') && (text.includes('.') || text.includes('://'));
  const rows = [
    // «ghbdtn» → «привет», «пртвет» → «привет»: исправленный запрос сверху и уже выбран
    ...(fix ? [{ url: fix.text, title: fix.kind === 'layout' ? 'другая раскладка' : 'исправлена опечатка', kind: 'search', fix: true }] : []),
    { url: text, title: looksLikeUrl ? 'Открыть адрес' : `Искать в ${engineName()}`, kind: looksLikeUrl ? 'globe' : 'search', typed: true },
    ...list.map((item) => ({ ...item, kind: item.kind === 'bookmark' ? 'star' : 'clock' })),
    ...net.map((q) => ({ url: q, title: q, kind: 'search', net: true })),
  ];
  // Список выезжает с анимацией только при первом появлении. Дальше, пока человек
  // печатает, строки меняются на месте, а новые лишь мягко проявляются — без мигания.
  const firstShow = !sheetOpen;
  const known = new Set(suggestRows.map((row) => row.url));
  suggestRows = rows;
  selected = fix ? 0 : -1;

  el.suggestions.replaceChildren(...rows.map((row, index) => {
    const motion = firstShow ? '' : row.typed || known.has(row.url) ? ' still' : ' appear';
    const node = h('div', { class: 'sug' + motion + (row.fix ? ' fix sel' : ''), style: `--i:${index}` },
      h('span', { class: row.kind === 'star' ? 'kind bookmark' : 'kind' }, icon(row.kind, 15)),
      h('span', { class: 't' }, row.typed ? text : row.fix ? row.url : row.title || prettyUrl(row.url)),
      h('span', { class: 'u' }, row.typed ? `— ${row.title}` : row.fix ? `— ${row.title}` : row.net ? `— ${engineName()}` : prettyUrl(row.url)),
    );
    // mousedown, а не click: иначе поле потеряет фокус раньше, чем сработает нажатие.
    node.addEventListener('mousedown', (event) => {
      event.preventDefault();
      go(row.url);
    });
    return node;
  }));

  if (vertical()) {
    const box = $('#urlbox').getBoundingClientRect();
    document.documentElement.style.setProperty('--sheet-top', Math.round(box.bottom + 6) + 'px');
  }
  el.sheet.classList.add('open');
  sheetOpen = true;
  // Размер окна интерфейса меняем, только если высота списка правда изменилась.
  const height = el.sheet.offsetHeight;
  if (!layerKind && height !== sheetHeight) {
    sheetHeight = height;
    send('overlay', { mode: 'sheet', height: height + compactExtra() });
    // остров поверх страницы: список подсказок — карточка, вокруг неё видна страница
    if (islandFloats()) reportChrome();
  }
}

function moveSelection(step) {
  if (!suggestRows.length) return;
  selected = (selected + step + suggestRows.length + 1) % (suggestRows.length + 1);
  if (selected === suggestRows.length) selected = -1;
  [...el.suggestions.children].forEach((node, index) => node.classList.toggle('sel', index === selected));
}

el.url.addEventListener('focus', () => {
  const tab = activeTab();
  if (tab) el.url.value = tab.url;
  el.url.select();
});
el.url.addEventListener('blur', () => {
  if (menuKind === 'input') return; // меню поля — набранный текст не трогаем
  closeSheet();
  const tab = activeTab();
  if (tab) el.url.value = prettyUrl(tab.url);
});
el.url.addEventListener('input', () => {
  const text = el.url.value.trim();
  if (!text || S.settings.searchSuggestions === false) return closeSheet();
  send('suggest', { text, seq: ++suggestSeq });
});
el.url.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowDown') { event.preventDefault(); moveSelection(1); }
  else if (event.key === 'ArrowUp') { event.preventDefault(); moveSelection(-1); }
  else if (event.key === 'Enter') {
    const text = selected >= 0 ? suggestRows[selected].url : el.url.value.trim();
    if (text) go(text);
  } else if (event.key === 'Escape') {
    event.stopPropagation();
    el.url.blur();
    send('focus_content');
  }
});

function focusUrl() {
  const target = activeTab()?.start && !layerKind ? el.startq : el.url;
  // свёрнутая строка или адрес во вкладке — раскрываем сразу, не дожидаясь события focus
  if (target === el.url) expandUrl();
  target.focus();
  target.select();
}

// ---------- стартовая страница ----------

let tilesKey = null;
let prewarmTimer = 0;
let engineKey = null;

const engineBtn = $('#engine');
const engineMenu = $('#enginemenu');
engineBtn.prepend(icon('chevron', 14));

function closeEngineMenu() {
  engineMenu.classList.remove('open');
  engineBtn.classList.remove('on');
}

function renderEngines() {
  const key = S.search + '|' + JSON.stringify(S.engines);
  if (key === engineKey) return;
  engineKey = key;
  $('#enginename').textContent = engineName();
  el.startq.placeholder = `Искать в ${engineName()} или ввести адрес`;
  el.startq.title = 'Добавьте в начало или конец запроса YouTube, Википедия, GitHub или «карты», чтобы искать в этом сервисе.';
  engineMenu.replaceChildren(...S.engines.map((engine, index) =>
    h('div', {
      class: 'item', style: `--i:${index}`,
      onclick: () => {
        send('set', { key: 'search', value: engine.id });
        closeEngineMenu();
        el.startq.focus();
      },
    }, h('span', { class: 'name' }, engine.name), engine.id === S.search && icon('check', 16))));
}

const imageFile = $('#imagefile');
$('#imgsearch').addEventListener('click', (event) => {
  event.stopPropagation();
  imageFile.value = '';
  imageFile.click();
});
imageFile.addEventListener('change', () => {
  const file = imageFile.files?.[0];
  if (!file) return; // cancelled
  if (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024) {
    toast('Выберите изображение размером до 20 МБ');
    return;
  }
  // Обычная multipart-навигация не требует CORS и передаёт файл прямо сервису.
  // Google Lens / Яндекс.Картинки обрабатывают изображения через свои upload endpoints.
  const yandex = S.search === 'yandex';
  const form = h('form', {
    method: 'post', enctype: 'multipart/form-data', target: '_blank',
    action: yandex ? 'https://yandex.ru/images/search?rpt=imageview' : 'https://www.google.com/searchbyimage/upload',
  });
  imageFile.name = yandex ? 'upfile' : 'encoded_image';
  form.append(imageFile);
  if (!yandex) {
    const content = h('input', { type: 'hidden', name: 'image_content', value: '' });
    form.append(content);
  }
  document.body.append(form);
  form.submit();
  $('#searchbox').append(imageFile);
  form.remove();
  imageFile.removeAttribute('name');
});

engineBtn.addEventListener('click', (event) => {
  event.stopPropagation();
  const open = engineMenu.classList.toggle('open');
  engineBtn.classList.toggle('on', open);
});
document.addEventListener('mousedown', (event) => {
  if (!event.target.closest('#enginemenu, #engine')) closeEngineMenu();
});
// Щелчок по самой рамке поиска ставит курсор в поле.
$('#searchbox').addEventListener('click', (event) => {
  if (event.target.id === 'searchbox') el.startq.focus();
});

// ----- обои -----

const WALLS = [
  ['mono', 'Без узора'],
  ['waves', 'Волны', true], ['stars', 'Звёзды', true], ['particles', 'Частицы', true],
];
// фон, на котором белый текст читается лучше тёмного
const CONTRAST_WALLS = ['image', 'video', 'plugin', 'stars', 'particles'];

// ----- живые обои на canvas: звёзды и частицы -----
// Рисуем не чаще 30 раз в секунду и только пока новая вкладка на экране
// и человек что-то делает (или включено «двигаться всё время»).

const live = { kind: '', raf: 0, last: 0, items: [], w: 0, h: 0, shooting: null };
const canvas = $('#wallcanvas');
const ctx = canvas.getContext('2d');

function liveRunning() {
  const b = document.body.classList;
  return b.contains('start') && !document.hidden && S.settings.motion !== 'off'
    && (S.settings.wallpaperAlways || !b.contains('calm'));
}

function updateLive() {
  const on = liveRunning();
  document.body.classList.toggle('wall-always', !!S.settings.wallpaperAlways);
  const video = $('#wallvideo');
  if (live.kind === 'video' && video?.src) { if (on) video.play().catch(() => {}); else video.pause(); }
  if ((live.kind === 'stars' || live.kind === 'particles') && on && !live.raf) {
    live.raf = requestAnimationFrame(drawLive);
  }
}

function resetLive() {
  const box = $('#start').getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  live.w = Math.max(1, box.width);
  live.h = Math.max(1, box.height);
  canvas.width = Math.round(live.w * dpr);
  canvas.height = Math.round(live.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const area = live.w * live.h;
  const rnd = Math.random;
  if (live.kind === 'stars') {
    live.items = Array.from({ length: Math.min(420, Math.round(area / 5000)) }, () => ({
      x: rnd() * live.w, y: rnd() * live.h, r: rnd() * 1.4 + 0.3, p: rnd() * 6.3, s: rnd() * 0.002 + 0.0006,
    }));
  } else {
    live.items = Array.from({ length: Math.min(90, Math.round(area / 15000)) }, () => ({
      x: rnd() * live.w, y: rnd() * live.h, vx: (rnd() - 0.5) * 0.35, vy: (rnd() - 0.5) * 0.35, r: rnd() * 1.8 + 1,
    }));
  }
}

function drawLive(t) {
  live.raf = 0;
  if (!liveRunning() || (live.kind !== 'stars' && live.kind !== 'particles')) return;
  live.raf = requestAnimationFrame(drawLive);
  if (t - live.last < 33) return;
  live.last = t;
  const box = $('#start').getBoundingClientRect();
  if (Math.abs(box.width - live.w) > 1 || Math.abs(box.height - live.h) > 1 || !live.items.length) resetLive();
  ctx.clearRect(0, 0, live.w, live.h);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#8288ff';
  if (live.kind === 'stars') {
    for (const s of live.items) {
      s.x -= s.r * 0.03;
      if (s.x < -2) s.x = live.w + 2;
      ctx.globalAlpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(s.p + t * s.s));
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    // изредка падающая звезда
    if (!live.shooting && Math.random() < 0.004) {
      live.shooting = { x: Math.random() * live.w * 0.8 + live.w * 0.2, y: Math.random() * live.h * 0.4, life: 1 };
    }
    if (live.shooting) {
      const sh = live.shooting;
      const grad = ctx.createLinearGradient(sh.x, sh.y, sh.x + 90, sh.y - 45);
      grad.addColorStop(0, 'rgba(255,255,255,0.9)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.globalAlpha = sh.life; ctx.strokeStyle = grad; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.x + 90, sh.y - 45); ctx.stroke();
      sh.x -= 9; sh.y += 4.5; sh.life -= 0.03;
      if (sh.life <= 0) live.shooting = null;
    }
  } else {
    const items = live.items;
    for (const p of items) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < 0 || p.x > live.w) p.vx *= -1;
      if (p.y < 0 || p.y > live.h) p.vy *= -1;
    }
    ctx.strokeStyle = accent; ctx.lineWidth = 1;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const dx = items[i].x - items[j].x, dy = items[i].y - items[j].y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 17000) {
          ctx.globalAlpha = (1 - d2 / 17000) * 0.45;
          ctx.beginPath(); ctx.moveTo(items[i].x, items[i].y); ctx.lineTo(items[j].x, items[j].y); ctx.stroke();
        }
      }
    }
    ctx.fillStyle = accent; ctx.globalAlpha = 0.85;
    for (const p of items) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
}

document.addEventListener('visibilitychange', updateLive);
let wallKey = null;

function renderWallpaper() {
  const s = S.settings;
  let kind = s.wallpaper || 'mono';
  const pluginId = kind.startsWith('plugin:') ? kind.slice(7) : '';
  const plugin = pluginId && (S.plugins || []).find((p) => p.id === pluginId && p.enabled && p.wallpaper);
  const pluginWall = plugin?.wallpaper;
  const imageId = kind === 'image' ? 'default' : kind.startsWith('image:') ? kind.slice(6) : '';
  const hasSelectedImage = !!imageId && (s.wallpapers || []).some((w) => w.id === imageId);
  if (pluginId && !pluginWall) kind = 'mono';
  if (imageId) kind = hasSelectedImage ? 'image' : 'mono';
  if ((kind === 'video' && !s.hasVideo) || (kind !== 'video' && kind !== 'image' && !pluginWall && !WALLS.some(([id]) => id === kind))) kind = 'mono';
  if (pluginWall && kind !== 'mono') kind = 'plugin';
  const key = kind + '|' + pluginId + '|' + JSON.stringify(pluginWall || null) + '|' + imageId + '|' + s.wallpaperUrl + '|' + s.videoUrl + '|' + s.wallpaperDim + '|' + s.wallpaperFit;
  if (key === wallKey) return updateLive();
  wallKey = key;
  document.body.dataset.wall = kind;
  document.body.classList.toggle('wall-contrast', CONTRAST_WALLS.includes(kind));
  live.kind = kind;
  live.items = [];
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const wall = $('#wall');
  const video = $('#wallvideo');
  wall.style.setProperty('--dim', (s.wallpaperDim ?? 35) / 100);
  wall.style.backgroundSize = s.wallpaperFit === 'contain' ? 'contain' : 'cover';
  video.style.objectFit = s.wallpaperFit === 'contain' ? 'contain' : 'cover';
  if (kind !== 'video' && video.src) { video.pause(); video.removeAttribute('src'); video.load(); }
  if (kind === 'video') {
    wall.style.backgroundImage = '';
    wall.classList.remove('show');
    video.oncanplay = () => wall.classList.add('show');
    video.src = s.videoUrl;
  } else if (kind === 'plugin' && pluginWall) {
    wall.style.backgroundImage = `linear-gradient(${pluginWall.angle}deg, ${pluginWall.colors.join(', ')})`;
    wall.classList.add('show');
  } else if (kind === 'image') {
    // показываем фото, только когда оно загрузилось, — без мигания пустого фона
    const img = new Image();
    img.onload = () => {
      wall.style.backgroundImage = `url("${s.wallpaperUrl}")`;
      wall.classList.add('show');
    };
    img.src = s.wallpaperUrl;
  } else {
    wall.classList.remove('show');
    wall.style.backgroundImage = '';
  }
  updateLive();
}

function wallpaperAdjustment(info) {
  document.querySelector('.wall-adjust')?.remove();
  let fit = S.settings.wallpaperFit || 'cover';
  const preview = h('img', { src: info.url, alt: 'Предпросмотр фотообоев' });
  const card = h('section', { class: 'wall-adjust-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Настройка фотообоев' },
    h('h2', {}, 'Подгоните фотообои'),
    h('p', {}, 'Оригинал сохраняется без сжатия. Выберите, как поместить фотографию в окно.'),
    h('div', { class: 'wall-adjust-preview' }, preview),
    h('div', { class: 'wall-adjust-fit' },
      ...[['cover', 'Заполнить окно'], ['contain', 'Показать целиком']].map(([value, label]) =>
        h('button', { class: 'text-btn outline' + (fit === value ? ' active' : ''), onclick: () => {
          fit = value;
          preview.style.objectFit = fit;
          card.querySelectorAll('.wall-adjust-fit button').forEach((button, index) => button.classList.toggle('active', (index === 0 ? 'cover' : 'contain') === fit));
          send('set', { key: 'wallpaper_fit', value: fit });
        } }, label))),
    h('div', { class: 'wall-adjust-actions' },
      h('button', { class: 'text-btn outline', onclick: () => {
        send('set', { key: 'wallpaper', value: info.previous || 'mono' });
        send('set', { key: 'wallpaper_fit', value: info.fit || 'cover' });
        send('remove_wallpaper_image', { id: info.id });
        overlay.remove();
      } }, 'Отмена'),
      h('button', { class: 'text-btn primary', onclick: () => overlay.remove() }, 'Готово')));
  const overlay = h('div', { class: 'wall-adjust' }, card);
  preview.style.objectFit = fit;
  document.body.append(overlay);
}

$('#wallbtn').addEventListener('click', () => {
  settingsCat = 'look';
  settingsFocus = 'wallpapers';
  if (hubSection === 'settings' && layerKind === 'hub') openSettingsCat('look');
  else openHub('settings');
});

// ---------- плитки стартовой: правка, удаление, порядок, размер ----------

let dragTile = -1;
function tileNode(bookmark, index) {
  const close = h('button', { class: 'tile-x', title: 'Убрать плитку' }, icon('x', 13));
  close.addEventListener('click', (event) => { event.stopPropagation(); removeTile(bookmark); });
  const tile = h('div', {
    class: 'tile', style: `--i:${index}`, title: bookmark.url, draggable: 'true',
    onclick: () => send('open', { url: bookmark.url }),
    // наведение — сайт начинает грузиться заранее, щелчок покажет его почти мгновенно
    onmouseenter: () => { clearTimeout(prewarmTimer); prewarmTimer = setTimeout(() => send('prewarm', { url: bookmark.url }), 140); },
    onmouseleave: () => clearTimeout(prewarmTimer),
  }, favicon(bookmark.url, true), h('span', { class: 'name' }, bookmark.title || hostOf(bookmark.url)), close);
  tile.addEventListener('auxclick', (event) => { if (event.button === 1) send('open', { url: bookmark.url, newTab: true }); });
  tile.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    event.stopPropagation();
    const size = S.settings.tileSize || 'm';
    showMenu('tile', [
      h('div', { class: 'menu-title' }, bookmark.title || hostOf(bookmark.url)),
      item({ icon: 'open', label: 'Открыть в новой вкладке', onClick: () => send('open', { url: bookmark.url, newTab: true }) }),
      item({ icon: 'edit', label: 'Изменить название и адрес', onClick: () => editTile(bookmark, index) }),
      item({ icon: 'plus', label: 'Добавить сайт', onClick: () => editTile(null, index + 1) }),
      sep(),
      h('div', { class: 'menu-title' }, 'Размер плиток'),
      ...[['s', 'Маленькие'], ['m', 'Средние'], ['l', 'Большие']].map(([value, label]) =>
        item({ label, check: size === value, onClick: () => set('tile_size', value) })),
      sep(),
      item({ icon: 'trash', label: 'Убрать плитку', danger: true, onClick: () => removeTile(bookmark) }),
    ], () => {
      el.menu.style.left = Math.max(8, Math.min(event.clientX, innerWidth - 270)) + 'px';
      el.menu.style.top = Math.max(8, Math.min(event.clientY, innerHeight - 380)) + 'px';
    });
  });
  // перетаскивание — новый порядок
  tile.addEventListener('dragstart', (event) => { dragTile = index; tile.classList.add('dragging'); event.dataTransfer.effectAllowed = 'move'; });
  tile.addEventListener('dragend', () => { dragTile = -1; tile.classList.remove('dragging'); document.querySelectorAll('.tile.drop').forEach((t) => t.classList.remove('drop')); });
  tile.addEventListener('dragover', (event) => { if (dragTile < 0 || dragTile === index) return; event.preventDefault(); tile.classList.add('drop'); });
  tile.addEventListener('dragleave', () => tile.classList.remove('drop'));
  tile.addEventListener('drop', (event) => {
    event.preventDefault();
    tile.classList.remove('drop');
    if (dragTile >= 0 && dragTile !== index) send('bookmark_move', { from: dragTile, to: index });
  });
  return tile;
}

function removeTile(bookmark) {
  const index = S.bookmarks.findIndex((b) => b.url === bookmark.url);
  send('bookmark_remove', { url: bookmark.url });
  toastAction(`Плитка «${bookmark.title || hostOf(bookmark.url)}» убрана`, 'Вернуть', () =>
    send('bookmark_edit', { old: '', url: bookmark.url, title: bookmark.title, index: Math.max(0, index) }));
}

/** Окошко правки плитки: bookmark = null — новая плитка на месте index. */
function editTile(bookmark, index) {
  const title = h('input', { type: 'text', class: 'field', placeholder: 'Название', spellcheck: 'false', value: bookmark?.title || '' });
  const url = h('input', { type: 'text', class: 'field', placeholder: 'Адрес сайта, например music.yandex.ru', spellcheck: 'false', value: bookmark?.url || '' });
  const save = () => {
    if (!url.value.trim()) return url.focus();
    closeMenu();
    send('bookmark_edit', { old: bookmark?.url || '', url: url.value.trim(), title: title.value, index });
  };
  [title, url].forEach((input) => input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); e.stopPropagation(); }));
  showMenu('tile-edit', [
    h('div', { class: 'menu-title' }, bookmark ? 'Изменить плитку' : 'Новая плитка'),
    h('div', { class: 'tile-form' }, url, title,
      h('div', { class: 'tile-form-btns' },
        h('button', { class: 'text-btn', onclick: closeMenu }, 'Отмена'),
        h('button', { class: 'text-btn primary', onclick: save }, 'Сохранить'))),
  ], (rect) => {
    el.menu.style.left = Math.max(8, (innerWidth - rect.width) / 2) + 'px';
    el.menu.style.top = Math.max(8, innerHeight * 0.3) + 'px';
  }).then(() => setTimeout(() => (bookmark ? title : url).focus(), 30));
}

// ---------- виджеты новой вкладки ----------
// Список хранит Rust (widgets.json): вид, размер и содержимое. Интерфейс правит свою копию
// и отправляет её целиком с небольшой задержкой — чтобы ввод в заметке не дёргал диск.

const WIDGET_KINDS = {
  weather: { name: 'Погода', icon: 'sun' },
  note: { name: 'Заметка', icon: 'edit' },
  todo: { name: 'Список дел', icon: 'check' },
  calendar: { name: 'Календарь', icon: 'calendar' },
  rates: { name: 'Курсы валют', icon: 'chart' },
  timer: { name: 'Таймер', icon: 'clock' },
  plugin: { name: 'Плагин', icon: 'puzzle' },
};
let widgets = null; // своя копия списка; null — ещё не пришёл от Rust
let widgetAdd = null; // кнопка «+» в конце сетки
let widgetsKey = ''; // что мы последний раз отправили
let widgetsRust = ''; // что последний раз прислал Rust
let widgetsPluginKey = '';
let widgetsLocalAt = 0; // когда мы последний раз меняли список сами
let widgetsSaveTimer = 0;
const widgetCache = new Map(); // ответы сети: погода и курсы, с временем получения
const widgetNodes = new Map();

function saveWidgets(now = false) {
  widgetsKey = JSON.stringify(widgets);
  widgetsLocalAt = Date.now();
  clearTimeout(widgetsSaveTimer);
  const push = () => send('widgets_set', { list: widgets });
  if (now) push(); else widgetsSaveTimer = setTimeout(push, 500);
}
function widgetById(id) { return widgets.find((w) => w.id === id); }
function patchWidget(id, patch, rerender = false) {
  const w = widgetById(id);
  if (!w) return;
  Object.assign(w, patch);
  saveWidgets();
  if (rerender) renderWidget(w);
}

function renderWidgets() {
  const box = $('#widgets');
  const pluginKey = JSON.stringify(S.plugins || []);
  if (pluginKey !== widgetsPluginKey) {
    for (const w of widgets || []) if (w.kind === 'plugin') widgetNodes.delete(w.id);
    widgetsPluginKey = pluginKey;
  }
  const incoming = JSON.stringify(S.widgets || []);
  // Rust прислал новый список, и это не эхо нашей же правки (другое окно) — берём его.
  // Пока наша правка не дошла, в состоянии лежит старый список: его не трогаем.
  // Своя правка ещё в пути (Rust мог прислать ответ на одну из прошлых) — чужое не берём пару секунд
  const settled = Date.now() - widgetsLocalAt > 2500;
  if (widgets === null || (settled && incoming !== widgetsRust && incoming !== widgetsKey && !box.contains(document.activeElement))) {
    widgets = JSON.parse(incoming);
    widgetsKey = incoming;
    widgetNodes.clear();
  }
  widgetsRust = incoming;
  const nodes = widgets.map((w) => widgetNodes.get(w.id) || renderWidget(w));
  if (!widgetAdd) widgetAdd = h('button', { class: 'wadd', title: 'Добавить виджет', onclick: (event) => openWidgetPicker(event.currentTarget) });
  widgetAdd.replaceChildren(icon('plus', 16), widgets.length ? '' : 'Виджет');
  // состояние приходит часто — узлы переставляем, только если что-то изменилось, иначе ввод теряет фокус
  const want = [...nodes, widgetAdd];
  const have = [...box.children].filter((n) => !n.classList.contains('wpicker'));
  if (want.length !== have.length || want.some((n, i) => n !== have[i])) box.replaceChildren(...want);
  box.classList.toggle('no-widgets', !widgets.length); // не «empty»: тот класс у пустых списков (высота 70%)
  placeWidgets();
}

function openWidgetPicker(anchor) {
  const builtins = Object.entries(WIDGET_KINDS).filter(([kind]) => kind !== 'plugin').map(([kind, info]) =>
    h('button', { onclick: () => { picker.remove(); addWidget(kind); } }, icon(info.icon, 16), info.name));
  const contributed = (S.plugins || []).filter((plugin) => plugin.enabled).flatMap((plugin) => (plugin.widgets || []).map((spec) =>
    h('button', { onclick: () => { picker.remove(); addPluginWidget(plugin.id, spec.id); } }, icon('puzzle', 16), `${plugin.name}: ${spec.title}`)));
  const picker = h('div', { class: 'wpicker' }, ...builtins, ...contributed);
  document.querySelectorAll('.wpicker').forEach((n) => n.remove());
  anchor.after(picker);
  const close = (event) => {
    if (picker.contains(event.target)) return;
    picker.remove();
    removeEventListener('pointerdown', close, true);
  };
  setTimeout(() => addEventListener('pointerdown', close, true));
}

function addWidget(kind) {
  const w = { id: Math.random().toString(36).slice(2, 10), kind, wide: kind === 'weather' || kind === 'todo' };
  if (kind === 'note') w.text = '';
  if (kind === 'todo') w.items = [];
  if (kind === 'timer') w.minutes = 25;
  widgets.push(w);
  saveWidgets(true);
  renderWidgets();
  if (kind === 'weather') widgetNodes.get(w.id)?.querySelector('input')?.focus();
}

function addPluginWidget(pluginId, widgetId) {
  if (!widgets || widgets.length >= 24) return toast('На новой вкладке можно разместить не больше 24 виджетов');
  const plugin = (S.plugins || []).find((p) => p.id === pluginId && p.enabled);
  const spec = plugin?.widgets?.find((w) => w.id === widgetId);
  if (!spec) return;
  widgets.push({ id: Math.random().toString(36).slice(2, 10), kind: 'plugin', pluginId, widgetId, wide: !!spec.wide });
  saveWidgets(true);
  renderWidgets();
}

function removeWidget(id) {
  widgets = widgets.filter((w) => w.id !== id);
  widgetNodes.delete(id);
  saveWidgets(true);
  renderWidgets();
}

/** Рамка виджета: заголовок, кнопки размера и удаления; тянется за заголовок. */
function widgetFrame(w, title, body, extra = []) {
  const head = h('div', { class: 'whead' },
    h('span', { class: 'wtitle' }, icon(WIDGET_KINDS[w.kind].icon, 14), title),
    ...extra,
    h('button', { class: 'wbtn wsize', title: w.wide ? 'Сделать узким' : 'Сделать широким', onclick: () => { patchWidget(w.id, { wide: !w.wide }); saveWidgets(true); renderWidget(w); renderWidgets(); } }, icon(w.wide ? 'shrink' : 'expand', 14)),
    h('button', { class: 'wbtn', title: 'Убрать виджет', onclick: () => removeWidget(w.id) }, icon('x', 14)));
  const node = h('section', { class: 'widget w-' + w.kind + (w.wide ? ' wide' : '') }, head, body);
  node.dataset.id = w.id;
  // за заголовок виджет тянут в любое место новой вкладки
  head.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || event.target.closest('button, input')) return;
    event.preventDefault(); // без выделения текста и системного перетаскивания
    const box = $('#widgets');
    const [x0, y0, l0, t0] = [event.clientX, event.clientY, node.offsetLeft, node.offsetTop];
    try { head.setPointerCapture(event.pointerId); } catch (e) { /* указатель уже отпущен */ }
    node.classList.add('moving');
    const move = (ev) => {
      node.style.left = Math.max(8, Math.min(box.clientWidth - node.offsetWidth - 8, l0 + ev.clientX - x0)) + 'px';
      node.style.top = Math.max(8, Math.min(box.clientHeight - node.offsetHeight - 8, t0 + ev.clientY - y0)) + 'px';
    };
    const up = () => {
      head.removeEventListener('pointermove', move);
      head.removeEventListener('pointerup', up);
      head.removeEventListener('pointercancel', up);
      node.classList.remove('moving');
      // место — долями окна: при другом размере виджет остаётся там же по смыслу
      patchWidget(w.id, { pos: { x: node.offsetLeft / box.clientWidth, y: node.offsetTop / box.clientHeight } });
      saveWidgets(true);
    };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', up);
    head.addEventListener('pointercancel', up);
  });
  return node;
}

function renderWidget(w) {
  if (w.kind === 'plugin') {
    const plugin = (S.plugins || []).find((p) => p.id === w.pluginId && p.enabled);
    const spec = plugin?.widgets?.find((item) => item.id === w.widgetId);
    if (!spec) return h('div', { class: 'plugin-widget-disabled', hidden: true });
    const content = h('div', { class: 'plugin-widget' },
      spec.text && h('p', {}, spec.text),
      spec.url && h('button', { class: 'text-btn outline', onclick: () => send('open', { url: spec.url, newTab: true }) }, 'Открыть ссылку'));
    const node = widgetFrame(w, spec.title, content);
    const old = widgetNodes.get(w.id);
    widgetNodes.set(w.id, node);
    if (old?.isConnected) {
      node.style.animation = 'none';
      node.style.left = old.style.left;
      node.style.top = old.style.top;
      old.replaceWith(node);
      requestAnimationFrame(placeWidgets);
    }
    return node;
  }
  const build = WIDGET_RENDER[w.kind];
  if (!build) return h('div');
  const node = build(w);
  const old = widgetNodes.get(w.id);
  widgetNodes.set(w.id, node);
  if (old?.isConnected) {
    node.style.animation = 'none'; // обновление содержимого (таймер — каждую секунду) — без появления заново
    node.style.left = old.style.left;
    node.style.top = old.style.top;
    old.replaceWith(node);
    requestAnimationFrame(placeWidgets); // высота могла измениться
  }
  return node;
}

/** Ставит виджеты на их места; у нового места ещё нет — ищем свободное, начиная с левого верхнего угла. */
function placeWidgets() {
  const box = $('#widgets');
  const W = box.clientWidth, H = box.clientHeight;
  if (!W || !H || !widgets) return;
  const taken = [];
  const put = (w, node) => {
    const left = Math.max(8, Math.min(W - node.offsetWidth - 8, w.pos.x * W));
    const top = Math.max(8, Math.min(H - node.offsetHeight - 8, w.pos.y * H));
    node.style.left = left + 'px';
    node.style.top = top + 'px';
    taken.push([left, top, node.offsetWidth, node.offsetHeight]);
  };
  const free = (nw, nh) => {
    const clash = (x, y) => taken.some(([l, tp, w2, h2]) => x < l + w2 + 12 && l < x + nw + 12 && y < tp + h2 + 12 && tp < y + nh + 12);
    for (let x = 20; x + nw <= W - 8; x += nw + 16) {
      for (let y = 20; y + nh <= H - 80; y += 12) if (!clash(x, y)) return { x: x / W, y: y / H };
    }
    return { x: 20 / W, y: 20 / H };
  };
  let changed = false;
  for (const w of widgets) {
    const node = widgetNodes.get(w.id);
    if (node?.isConnected && w.pos) put(w, node);
  }
  for (const w of widgets) {
    const node = widgetNodes.get(w.id);
    if (!node?.isConnected || w.pos) continue;
    w.pos = free(node.offsetWidth, node.offsetHeight);
    changed = true;
    put(w, node);
  }
  if (changed) saveWidgets();
}
addEventListener('resize', () => requestAnimationFrame(placeWidgets));

// ----- погода -----
const WMO = [
  [[0], 'Ясно'], [[1], 'Почти ясно'], [[2], 'Переменная облачность'], [[3], 'Пасмурно'], [[45, 48], 'Туман'],
  [[51, 53, 55, 56, 57], 'Морось'], [[61, 63, 65, 66, 67], 'Дождь'], [[71, 73, 75, 77], 'Снег'],
  [[80, 81, 82], 'Ливень'], [[85, 86], 'Снегопад'], [[95, 96, 99], 'Гроза'],
];
const wmoText = (code) => (WMO.find(([codes]) => codes.includes(code)) || [0, '—'])[1];
// простые значки погоды — линии, как остальные значки браузера
function weatherIcon(code, day = true, size = 30) {
  const sun = '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>';
  const moon = '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z"/>';
  const cloud = '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 11.1 3.5 3.5 0 0 0 7 18Z"/>';
  const rain = cloud + '<path d="M9 20.5l-.8 1.5M13 20.5l-.8 1.5M17 20.5l-.8 1.5"/>';
  const snow = cloud + '<path d="M9 21h.01M13 21h.01M17 21h.01"/>';
  const storm = cloud + '<path d="m12.5 18-2 3h3l-2 3"/>';
  const fog = '<path d="M4 9h16M3 13h18M5 17h14"/>';
  const part = '<path d="M8 6.5A4 4 0 0 1 14.6 8"/>' + cloud;
  const shape = code === 0 || code === 1 ? (day ? sun : moon) : code === 2 ? part : code === 3 ? cloud
    : code === 45 || code === 48 ? fog : code >= 95 ? storm : (code >= 71 && code <= 77) || code === 85 || code === 86 ? snow : rain;
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>`;
  return t.content.firstChild;
}

function fetchWidget(w, kind, maxAge) {
  const key = kind === 'weather' ? 'weather|' + (w.city || '').toLowerCase() : kind;
  const cached = widgetCache.get(key);
  if (cached && (cached.pending || Date.now() - cached.at < maxAge)) return cached;
  widgetCache.set(key, { ...(cached || {}), pending: true, at: cached?.at || 0 });
  send('widget_fetch', { id: w.id, kind, city: w.city || '' });
  return widgetCache.get(key);
}
function widgetData(reply) {
  const w = widgets?.find((x) => x.id === reply.id);
  const key = reply.kind === 'weather' ? 'weather|' + (w?.city || '').toLowerCase() : reply.kind;
  widgetCache.set(key, { at: Date.now(), data: reply.data, error: reply.error, pending: false });
  for (const x of widgets || []) if (x.kind === reply.kind) renderWidget(x);
}

function weatherWidget(w) {
  if (!w.city || w.editing) {
    const input = h('input', { class: 'field', placeholder: 'Город, например Москва', value: w.city || '', spellcheck: 'false' });
    const save = () => { const city = input.value.trim(); if (city) patchWidget(w.id, { city, editing: false }, true); };
    input.addEventListener('keydown', (event) => { event.stopPropagation(); if (event.key === 'Enter') save(); });
    return widgetFrame(w, 'Погода', h('div', { class: 'wform' }, input, h('button', { class: 'text-btn primary', onclick: save }, 'Показать')));
  }
  const state = fetchWidget(w, 'weather', 30 * 60 * 1000);
  const edit = h('button', { class: 'wbtn', title: 'Другой город', onclick: () => patchWidget(w.id, { editing: true }, true) }, icon('edit', 14));
  if (!state.data) {
    const text = state.error ? state.error : 'Загружаю погоду…';
    return widgetFrame(w, w.city, h('div', { class: 'wempty' }, text,
      state.error ? h('button', { class: 'text-btn outline', onclick: () => { widgetCache.delete('weather|' + w.city.toLowerCase()); renderWidget(w); } }, 'Ещё раз') : ''), [edit]);
  }
  const { current: c = {}, daily: d = {}, place } = state.data;
  const now = h('div', { class: 'wnow' },
    h('span', { class: 'wicon' }, weatherIcon(c.weather_code, c.is_day !== 0, 40)),
    h('div', {}, h('div', { class: 'wtemp' }, `${Math.round(c.temperature_2m)}°`),
      h('div', { class: 'wsub' }, `${wmoText(c.weather_code)} · ощущается ${Math.round(c.apparent_temperature)}° · ветер ${Math.round(c.wind_speed_10m)} км/ч`)));
  const days = (d.time || []).slice(0, w.wide ? 4 : 3).map((date, i) => h('div', { class: 'wday' },
    h('span', {}, i === 0 ? 'Сегодня' : new Date(date).toLocaleDateString('ru-RU', { weekday: 'short' })),
    weatherIcon(d.weather_code[i], true, 20),
    h('b', {}, `${Math.round(d.temperature_2m_max[i])}°`), h('small', {}, `${Math.round(d.temperature_2m_min[i])}°`)));
  return widgetFrame(w, place || w.city, h('div', {}, now, h('div', { class: 'wdays' }, ...days)), [edit]);
}

// ----- заметка -----
function noteWidget(w) {
  const area = h('textarea', { class: 'wnote', placeholder: 'Запишите что-нибудь…', spellcheck: 'true' });
  area.value = w.text || '';
  area.addEventListener('input', () => patchWidget(w.id, { text: area.value.slice(0, 20000) }));
  area.addEventListener('keydown', (event) => event.stopPropagation());
  return widgetFrame(w, 'Заметка', area);
}

// ----- список дел -----
function todoWidget(w) {
  const items = w.items || [];
  const list = h('div', { class: 'wtodo' }, ...items.map((item, i) => {
    const box = h('input', { type: 'checkbox' });
    box.checked = !!item.done;
    box.addEventListener('change', () => { items[i].done = box.checked; patchWidget(w.id, { items }, true); });
    return h('label', { class: 'witem' + (item.done ? ' done' : '') }, box, h('span', {}, item.text),
      h('button', { class: 'wbtn', title: 'Удалить', onclick: (event) => { event.preventDefault(); items.splice(i, 1); patchWidget(w.id, { items }, true); } }, icon('x', 13)));
  }));
  const input = h('input', { class: 'field', placeholder: 'Новое дело и Enter', spellcheck: 'false' });
  input.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key !== 'Enter' || !input.value.trim()) return;
    items.push({ text: input.value.trim().slice(0, 300), done: false });
    patchWidget(w.id, { items: items.slice(0, 100) }, true);
    widgetNodes.get(w.id)?.querySelector('.field')?.focus();
  });
  const left = items.filter((x) => !x.done).length;
  return widgetFrame(w, items.length ? `Дела · осталось ${left}` : 'Дела', h('div', {}, list, input));
}

// ----- календарь -----
function calendarWidget(w) {
  const today = new Date();
  const shown = new Date(today.getFullYear(), today.getMonth() + (w.offset || 0), 1);
  const first = (shown.getDay() + 6) % 7; // понедельник — первый день
  const days = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
  const cells = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d) => h('span', { class: 'wdow' }, d));
  for (let i = 0; i < first; i++) cells.push(h('span'));
  for (let d = 1; d <= days; d++) {
    const isToday = !w.offset && d === today.getDate();
    const weekend = (first + d - 1) % 7 >= 5;
    cells.push(h('span', { class: 'wd' + (isToday ? ' today' : '') + (weekend ? ' we' : '') }, String(d)));
  }
  const month = shown.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }).replace(' г.', '');
  const nav = (delta) => h('button', { class: 'wbtn', title: delta < 0 ? 'Прошлый месяц' : 'Следующий месяц', onclick: () => { w.offset = (w.offset || 0) + delta; renderWidget(w); } },
    icon(delta < 0 ? 'back' : 'forward', 14));
  return widgetFrame(w, month[0].toUpperCase() + month.slice(1), h('div', { class: 'wcal' }, ...cells), [nav(-1), nav(1)]);
}

// ----- курсы валют -----
function ratesWidget(w) {
  const state = fetchWidget(w, 'rates', 3 * 60 * 60 * 1000);
  if (!state.data) return widgetFrame(w, 'Курсы валют', h('div', { class: 'wempty' }, state.error || 'Загружаю курсы…'));
  const names = { USD: 'Доллар', EUR: 'Евро', CNY: 'Юань' };
  const rows = state.data.items.map(({ code, value, prev }) => {
    const diff = prev ? value - prev : 0;
    const sign = diff > 0.0049 ? 'up' : diff < -0.0049 ? 'down' : '';
    return h('div', { class: 'wrate' },
      h('span', { class: 'wcode' }, code), h('span', { class: 'wname' }, names[code] || code),
      h('b', {}, value.toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₽'),
      h('small', { class: sign }, sign ? (diff > 0 ? '+' : '−') + Math.abs(diff).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '0,00'));
  });
  const day = state.data.date.slice(0, 5); // 30.11 — год и так понятен
  const title = state.data.source === 'cbr' ? `Курсы ЦБ на ${day}` : `Курсы на ${day}`;
  return widgetFrame(w, title, h('div', { class: 'wrates' }, ...rows));
}

// ----- таймер -----
// Конец отсчёта хранится как время (endAt), поэтому таймер идёт и при закрытой вкладке.
let timerTick = 0;
function timerLeft(w) {
  if (w.endAt) return Math.max(0, w.endAt - Date.now());
  return w.paused ?? (w.minutes || 25) * 60000;
}
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function timerWidget(w) {
  const left = timerLeft(w);
  const running = !!w.endAt;
  const total = (w.minutes || 25) * 60000;
  const time = h('div', { class: 'wtime' }, mmss(left));
  const bar = h('div', { class: 'wbar' }, h('i', { style: `transform: scaleX(${1 - left / total})` }));
  const start = () => patchWidget(w.id, { endAt: Date.now() + timerLeft(w), paused: undefined }, true);
  const pause = () => patchWidget(w.id, { paused: timerLeft(w), endAt: undefined }, true);
  const reset = () => patchWidget(w.id, { paused: undefined, endAt: undefined }, true);
  const presets = [[5, '5'], [15, '15'], [25, '25'], [50, '50']].map(([m, label]) =>
    h('button', { class: 'setcat' + ((w.minutes || 25) === m ? ' on' : ''), onclick: () => patchWidget(w.id, { minutes: m, paused: undefined, endAt: undefined }, true) }, label + ' мин'));
  const controls = h('div', { class: 'wtimer-ctl' },
    h('button', { class: 'text-btn primary', onclick: running ? pause : start }, running ? 'Пауза' : left < total ? 'Продолжить' : 'Старт'),
    h('button', { class: 'text-btn outline', onclick: reset }, 'Сбросить'));
  ensureTimerTick();
  return widgetFrame(w, 'Таймер', h('div', {}, time, bar, controls, h('div', { class: 'wpresets' }, ...presets)));
}
function ensureTimerTick() {
  if (timerTick || !widgets?.some((w) => w.kind === 'timer' && w.endAt)) return;
  timerTick = setInterval(() => {
    const live = (widgets || []).filter((w) => w.kind === 'timer' && w.endAt);
    if (!live.length) { clearInterval(timerTick); timerTick = 0; return; }
    for (const w of live) {
      if (w.endAt <= Date.now()) {
        patchWidget(w.id, { endAt: undefined, paused: undefined });
        saveWidgets(true);
        toast(`Таймер: ${w.minutes || 25} мин прошли`);
      }
      const node = widgetNodes.get(w.id);
      if (node?.isConnected) renderWidget(w);
    }
  }, 1000);
}

const WIDGET_RENDER = { weather: weatherWidget, note: noteWidget, todo: todoWidget, calendar: calendarWidget, rates: ratesWidget, timer: timerWidget };

function renderStart() {
  renderEngines();
  renderWallpaper();
  // в виде «Плитки» сайтов больше
  const limit = S.settings.newtabLayout === 'tiles' ? 24 : 12;
  const key = limit + JSON.stringify(S.bookmarks);
  if (key !== tilesKey) {
    tilesKey = key;
    const tiles = S.bookmarks.slice(0, limit).map((bookmark, index) => tileNode(bookmark, index));
    // «+» — добавить свой сайт прямо сюда
    const add = h('div', { class: 'tile add', style: `--i:${tiles.length}`, title: 'Добавить сайт', onclick: () => editTile(null, Math.min(S.bookmarks.length, limit)) },
      h('span', { class: 'plus' }, icon('plus', 22)), h('span', { class: 'name' }, 'Добавить'));
    el.tiles.replaceChildren(...tiles, ...(tiles.length < limit ? [add] : []));
  }
  renderWidgets();
  el.stat.replaceChildren(
    icon('shield', 14),
    S.adblock ? 'Заблокировано рекламы и трекеров: ' : 'Блокировка рекламы выключена',
    S.adblock ? h('b', {}, S.blockedTotal.toLocaleString('ru-RU')) : null,
  );
}

// Фон стартовой страницы двигается, пока есть активность, и замирает через 6 секунд покоя.
let calmTimer = 0;
function wake() {
  const wasCalm = document.body.classList.contains('calm');
  document.body.classList.remove('calm');
  clearTimeout(calmTimer);
  calmTimer = setTimeout(() => { document.body.classList.add('calm'); updateLive(); }, 6000);
  if (wasCalm) updateLive();
}
for (const type of ['mousemove', 'keydown', 'mousedown']) {
  document.addEventListener(type, wake, { passive: true });
}
wake();

function greetingFor(hour) {
  if (hour >= 5 && hour < 12) return 'Доброе утро';
  if (hour >= 12 && hour < 17) return 'Добрый день';
  if (hour >= 17 && hour < 23) return 'Добрый вечер';
  return 'Доброй ночи';
}

function tick() {
  const now = new Date();
  $('#greeting').textContent = greetingFor(now.getHours());
  el.clock.textContent = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  // с большой буквы только день недели: «Суббота, 14 ноября», а не «14 Ноября»
  const date = now.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' });
  el.date.textContent = date.charAt(0).toUpperCase() + date.slice(1);
}
// Раз в минуту, ровно в её начале: интерфейс почти не просыпается зря.
function scheduleTick() {
  tick();
  setTimeout(scheduleTick, 60000 - (Date.now() % 60000) + 50);
}
scheduleTick();

el.startq.addEventListener('keydown', (event) => {
  const text = el.startq.value.trim();
  if (event.key === 'Enter' && text) {
    el.startq.value = '';
    send('navigate', { text });
  }
});

// ---------- слой поверх страницы ----------
// Меню и библиотека рисуются над страницей. Rust растягивает интерфейс на всё окно
// и подкладывает снимок страницы; показываем слой, когда он скажет, что готово.

let layerKind = null; // null | 'hub' | 'menu'
let readyResolve = null;

function requestLayer(kind) {
  const already = layerKind !== null;
  layerKind = kind;
  if (sheetOpen) { sheetOpen = false; el.sheet.classList.remove('open'); }
  if (already) return Promise.resolve();
  return new Promise((resolve) => {
    readyResolve = resolve;
    send('overlay', { mode: 'full' });
  });
}

// ---------- цвет текста под стеклом ----------
// Под прозрачными окнами лежит снимок страницы, а страница редко одного цвета. Для каждой плашки
// (строки, карточки, пункта меню) считаем, насколько светло за ней с учётом цвета самого стекла,
// и ставим тёмный или светлый текст: над белым — чёрный, над тёмным — белый.
el.backdrop.crossOrigin = 'anonymous';
let inkMap = null; // яркость снимка, уменьшенного до 96 точек в ширину
function buildInkMap() {
  inkMap = null;
  const img = el.backdrop;
  if (!img.classList.contains('show') || !img.naturalWidth) return;
  const w = 96, hgt = Math.max(1, Math.round(96 * img.naturalHeight / img.naturalWidth));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = hgt;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  try {
    ctx.drawImage(img, 0, 0, w, hgt);
    const px = ctx.getImageData(0, 0, w, hgt).data;
    const lum = new Float32Array(w * hgt);
    for (let i = 0; i < lum.length; i++) lum[i] = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
    inkMap = { w, h: hgt, lum };
  } catch (e) { /* снимок недоступен — остаются цвета темы */ }
}
/** Средняя яркость снимка под прямоугольником экрана; null — снимка там нет. */
function lumUnder(rect) {
  const b = el.backdrop.getBoundingClientRect();
  if (!inkMap || !b.width || !b.height) return null;
  const clamp = (v, max) => Math.max(0, Math.min(max - 1, v));
  const x0 = clamp(Math.floor((rect.left - b.left) / b.width * inkMap.w), inkMap.w);
  const x1 = clamp(Math.ceil((rect.right - b.left) / b.width * inkMap.w), inkMap.w);
  const y0 = clamp(Math.floor((rect.top - b.top) / b.height * inkMap.h), inkMap.h);
  const y1 = clamp(Math.ceil((rect.bottom - b.top) / b.height * inkMap.h), inkMap.h);
  if (rect.bottom < b.top || rect.top > b.bottom) return null;
  let sum = 0, n = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { sum += inkMap.lum[y * inkMap.w + x]; n++; }
  return n ? sum / n : null;
}
let inkQueued = false;
function applyInk() {
  if (inkQueued) return;
  inkQueued = true;
  requestAnimationFrame(() => {
    inkQueued = false;
    const glass = document.body.classList.contains('glass') && !!inkMap;
    // насколько плотное стекло: 0 — полностью прозрачное; плашки внутри окна плотнее самого окна
    const a = Math.max(0, Math.min(1, (100 - (S.settings.glass || 0)) / 100));
    const tint = S.dark ? 0.1 : 0.96; // яркость цвета самого стекла
    const blocks = [$('#hubnav'), $('#hubhead'), ...el.hublist.querySelectorAll(':scope > *, .card > .set, .card > h2, .tasksum > div, .row'), ...el.menu.children];
    for (const node of blocks) {
      if (!node) continue;
      if (!glass) { delete node.dataset.ink; continue; }
      const r = node.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const under = lumUnder(r);
      if (under === null) { delete node.dataset.ink; continue; }
      const dense = node.closest('.card, .tasksum, #hubnav') ? 1 - (1 - a) * (1 - a * 0.6) : a;
      const seen = dense * tint + (1 - dense) * under;
      node.dataset.ink = seen > 0.56 ? 'dark' : 'light';
    }
  });
}
el.backdrop.addEventListener('load', () => { buildInkMap(); applyInk(); });
el.hublist.addEventListener('scroll', applyInk, { passive: true });
addEventListener('resize', applyInk);

// снимок раскодирован — слой можно показывать без пустой вспышки
let backdropReady = Promise.resolve();
function setBackdrop(url) {
  el.backdrop.classList.toggle('show', !!url);
  if (url) el.backdrop.src = url;
  else el.backdrop.removeAttribute('src');
  backdropReady = url
    ? Promise.race([el.backdrop.decode().catch(() => {}), new Promise((r) => setTimeout(r, 150))])
    : Promise.resolve();
}

async function overlayReady() {
  await backdropReady;
  el.layer.classList.add('open');
  // слой нарисован (пока под вырезом) — теперь Rust раскрывает окно, без пустого кадра;
  // ждущий слоя продолжит, когда окно уже на экране (overlayVisible)
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (layerKind) send('overlay_shown');
    else overlayVisible();
  }));
}

function overlayVisible() {
  applyInk(); // окно уже на экране — у плашек есть размеры
  const resolve = readyResolve;
  readyResolve = null;
  if (resolve) resolve();
}

/** Убирает слой; Rust сжимает интерфейс обратно, когда анимация закончится. */
function releaseLayer(delay, refocus = true) {
  layerKind = null;
  setTimeout(() => {
    if (layerKind) return; // за это время открыли что-то новое
    // сначала вырез сжимается до панели, и только потом слой убирается: иначе на кадр
    // под вырезом мелькнул бы пустой фон интерфейса
    send('overlay', { mode: 'none' });
    if (refocus) send('focus_content');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (layerKind) return;
      el.layer.classList.remove('open', 'hub', 'closing');
      setBackdrop(null);
    }));
  }, delay);
}

/** Rust сменил вкладку под слоем — закрываем всё без анимации. */
function closeOverlays() {
  layerKind = null;
  readyResolve = null;
  hubSection = null;
  menuKind = null;
  el.layer.classList.remove('open', 'hub', 'closing');
  el.menu.classList.remove('open', 'closing');
  el.catcher.classList.remove('open');
  el.hubbtn.classList.remove('on');
  el.menubtn.classList.remove('on');
  setBackdrop(null);
}

// ---------- меню ----------

let menuKind = null; // null | 'main' | 'tab'
let menuItems = [];
let menuSel = -1;

function item({ icon: name, label, kb, onClick, disabled, check, danger, keep }) {
  const node = h('button', { class: 'mi' + (danger ? ' danger' : ''), disabled },
    h('span', { class: 'ic' }, name ? icon(name, 16) : null),
    h('span', { class: 'lbl' }, label),
    check ? h('span', { class: 'chk' }, icon('check', 15)) : null,
    kb ? h('span', { class: 'kb' }, kb) : null);
  node.addEventListener('click', () => {
    if (!keep) closeMenu();
    onClick();
  });
  return node;
}
const sep = () => h('div', { class: 'sep' });

async function showMenu(kind, nodes, place) {
  // меню поля ввода открывается поверх библиотеки (правка названия, поиск в настройках) — её не закрываем
  if (layerKind === 'hub' && kind !== 'input') closeHub(true);
  menuKind = kind;
  el.menu.classList.remove('closing', 'open');
  el.menu.replaceChildren(...nodes);
  menuItems = nodes.filter((n) => n.classList?.contains('mi') && !n.disabled);
  menuSel = -1;
  await requestLayer('menu');
  if (menuKind !== kind) return;
  el.catcher.classList.add('open');
  el.menu.style.left = el.menu.style.top = el.menu.style.right = el.menu.style.maxHeight = '';
  el.menu.classList.add('open');
  // настоящие размеры, а не getBoundingClientRect: меню появляется уменьшенным (scale .94),
  // и по рамке анимации оно вставало бы правым краем за окно
  place({ width: el.menu.offsetWidth, height: el.menu.offsetHeight });
  // в невысоком окне длинное меню не уходит за нижний край, а прокручивается
  el.menu.style.maxHeight = Math.max(120, innerHeight - el.menu.offsetTop - 8) + 'px';
  el.menu.focus();
  reportHubShape();
  applyInk();
}

function closeMenu() {
  if (!menuKind) return;
  const kind = menuKind;
  if (kind === 'ext') send('ext_popup_close');
  if (el.menu.classList.contains('extbox')) {
    el.menu.classList.remove('extbox');
    el.menu.style.width = el.menu.style.height = '';
  }
  menuKind = null;
  el.menubtn.classList.remove('on');
  el.catcher.classList.remove('open');
  el.menu.classList.add('closing');
  setTimeout(() => el.menu.classList.remove('open', 'closing'), 120);
  // меню поля ввода поверх библиотеки: закрылось меню — остаётся библиотека
  if (layerKind === 'menu' && hubSection) {
    layerKind = 'hub';
    reportHubShape();
    if (kind === 'input' && menuInput) menuInput.focus();
    return;
  }
  if (layerKind === 'menu') releaseLayer(120, kind !== 'input');
  if (kind === 'input' && menuInput) menuInput.focus();
}

el.catcher.addEventListener('mousedown', (event) => {
  event.preventDefault();
  closeMenu();
});
el.catcher.addEventListener('contextmenu', (event) => event.preventDefault());

function zoomRow() {
  const tab = activeTab();
  const disabled = !tab || tab.start;
  return h('div', { class: 'zoomrow' },
    h('span', { class: 'lbl' }, h('span', { class: 'ic' }, icon('zoom', 16)), 'Масштаб'),
    h('button', { class: 'icon-btn', title: 'Уменьшить (Ctrl+−)', disabled, onclick: () => send('zoom', { dir: 'out' }) }, icon('minus', 16)),
    h('span', { class: 'val', id: 'zoomval' }, `${Math.round((tab?.zoom || 1) * 100)}%`),
    h('button', { class: 'icon-btn', title: 'Увеличить (Ctrl++)', disabled, onclick: () => send('zoom', { dir: 'in' }) }, icon('plus', 16)),
    h('button', { class: 'icon-btn', title: 'Во весь экран (F11)', onclick: () => { closeMenu(); send('fullscreen'); } }, icon('expand', 16)));
}

// пункты главного меню, которые можно прятать: ключ и название в настройках
const MENU_ITEMS = [
  ['new_tab', 'Новая вкладка'], ['new_window', 'Новое окно'], ['inprivate', 'Новое окно InPrivate'], ['zoom', 'Масштаб'],
  ['bookmarks', 'Избранное'], ['history', 'Журнал'], ['downloads', 'Загрузки'], ['tasks', 'Диспетчер вкладок'],
  ['find', 'Найти на странице'], ['print', 'Печать'], ['phone', 'Отправить на телефон'], ['translate', 'Перевести страницу'],
  ['pip', 'Картинка в картинке'], ['site_only', 'Только сайт'], ['compact', 'Компактный режим'], ['split', 'Разделить экран'],
  ['dark', 'Тёмная тема для этого сайта'], ['favbar', 'Панель избранного'], ['devtools', 'Инструменты разработчика'],
];

function mainMenuNodes() {
  const hidden = new Set(S.settings.hiddenMenu || []);
  const nodes = mainMenuAll()
    .filter((n) => !(Array.isArray(n) && hidden.has(n[0])))
    .map((n) => (Array.isArray(n) ? n[1] : n));
  // без пустых разделов: убираем разделители в начале, в конце и подряд
  const isSep = (n) => n.classList.contains('sep');
  return nodes.filter((n, i) => !isSep(n) || (i > 0 && i < nodes.length - 1 && !isSep(nodes[i - 1])));
}

function mainMenuAll() {
  const tab = activeTab();
  const page = tab && !tab.start;
  return [
    ['new_tab', item({ icon: 'plus', label: 'Новая вкладка', kb: 'Ctrl+T', onClick: () => send('new_tab') })],
    ['new_window', item({ icon: 'window', label: 'Новое окно', kb: 'Ctrl+N', onClick: () => send('new_window') })],
    ['inprivate', item({ icon: 'mask', label: 'Новое окно InPrivate', kb: 'Ctrl+Shift+N', onClick: () => send('inprivate') })],
    sep(),
    ['zoom', zoomRow()],
    sep(),
    ['bookmarks', item({ icon: 'star', label: 'Избранное', kb: 'Ctrl+Shift+O', onClick: () => openHub('bookmarks') })],
    ['history', item({ icon: 'clock', label: 'Журнал', kb: 'Ctrl+H', onClick: () => openHub('history') })],
    ['downloads', item({ icon: 'download', label: 'Загрузки', kb: 'Ctrl+J', onClick: () => openHub('downloads') })],
    ['tasks', item({ icon: 'gauge', label: 'Диспетчер вкладок', kb: 'Shift+Esc', onClick: () => openHub('tasks') })],
    sep(),
    ['find', item({ icon: 'search', label: 'Найти на странице', kb: 'Ctrl+F', disabled: !page, onClick: () => setTimeout(openFind, 140) })],
    ['print', item({ icon: 'print', label: 'Печать', kb: 'Ctrl+P', disabled: !page, onClick: () => send('print') })],
    ['phone', item({ icon: 'forward', label: 'Отправить на телефон', disabled: !page, onClick: () => send('send_to_phone') })],
    ['translate', item({ icon: 'translate', label: pageTranslated() ? 'Показать оригинал' : 'Перевести страницу',
      disabled: !page || (/^ru/.test(activeTab()?.lang || '') && !/\.translate\.goog\//.test(activeTab()?.url || '')),
      onClick: () => send('translate') })],
    ['pip', item({ icon: 'pip', label: 'Картинка в картинке', kb: 'Alt+P', disabled: !page || !activeTab()?.video, onClick: () => send('pip') })],
    ['site_only', item({ icon: 'expand', label: 'Только сайт', kb: 'Ctrl+Shift+F', check: !!S.siteOnly, onClick: () => send('site_only') })],
    ['compact', item({ icon: 'expand', label: 'Компактный режим', kb: 'Ctrl+Shift+K', check: !!S.settings.compact, onClick: () => set('compact', !S.settings.compact) })],
    ['split', item({ icon: 'split', label: S.split && [S.split.left, S.split.right].includes(S.active) ? 'Убрать разделение экрана' : 'Разделить экран', disabled: !page,
      onClick: () => send(S.split && [S.split.left, S.split.right].includes(S.active) ? 'unsplit' : 'split') })],
    ['dark', item({ icon: 'moon2', label: 'Тёмная тема для этого сайта', check: !!activeTab()?.dark, disabled: !page, onClick: () => send('dark_site') })],
    ['favbar', item({ icon: 'bar', label: 'Панель избранного', kb: 'Ctrl+Shift+B', check: S.settings.favbar,
      onClick: () => send('set', { key: 'favbar', value: !S.settings.favbar }) })],
    ['devtools', item({ icon: 'code', label: 'Инструменты разработчика', kb: 'F12', disabled: !page, onClick: () => send('devtools') })],
    sep(),
    S.install?.updateReady && item({ icon: 'reload', label: 'Перезапустить и обновиться', onClick: () => send('restart_update') }),
    item({ icon: 'gear', label: 'Параметры', onClick: () => openHub('settings') }),
  ].filter(Boolean);
}

function openMainMenu() {
  el.menubtn.classList.add('on');
  showMenu('main', mainMenuNodes(), (rect) => {
    const button = el.menubtn.getBoundingClientRect();
    el.menu.style.top = button.bottom + 6 + 'px';
    el.menu.style.left = Math.max(8, Math.min(button.right, innerWidth - 8) - rect.width) + 'px';
    el.menu.style.transformOrigin = 'top right';
  });
}

function refreshMainMenu() {
  const value = $('#zoomval');
  if (value) value.textContent = `${Math.round((activeTab()?.zoom || 1) * 100)}%`;
}

// ----- меню текстового поля -----

let menuInput = null;
let pendingPaste = null; // что сделать с текстом из буфера обмена, когда его пришлёт Rust

/** Пункты меню не забирают фокус у поля — иначе пропало бы выделение. */
function keepFocus(nodes) {
  for (const node of nodes) node.addEventListener('mousedown', (event) => event.preventDefault());
  return nodes;
}

function insertText(input, text) {
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  input.setRangeText(text.replace(/[\r\n]+/g, ' '), start, end, 'end');
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

function openInputMenu(input, x, y) {
  menuInput = input;
  input.focus();
  const hasSelection = input.selectionStart !== input.selectionEnd;
  const run = (command) => () => {
    input.focus();
    document.execCommand(command);
  };
  const nodes = keepFocus([
    item({ icon: 'undo', label: 'Отменить', kb: 'Ctrl+Z', onClick: run('undo') }),
    item({ icon: 'redo', label: 'Вернуть', kb: 'Ctrl+Y', onClick: run('redo') }),
    sep(),
    item({ icon: 'cut', label: 'Вырезать', kb: 'Ctrl+X', disabled: !hasSelection, onClick: run('cut') }),
    item({ icon: 'copy', label: 'Копировать', kb: 'Ctrl+C', disabled: !hasSelection, onClick: run('copy') }),
    item({ icon: 'paste', label: 'Вставить', kb: 'Ctrl+V', onClick: () => {
      pendingPaste = (text) => { input.focus(); insertText(input, text); };
      send('clipboard');
    } }),
    input === el.url && item({ icon: 'pastego', label: 'Вставить и перейти', kb: 'Ctrl+Shift+L', onClick: () => send('paste_go') }),
    item({ icon: 'trash', label: 'Удалить', disabled: !hasSelection, onClick: run('delete') }),
    sep(),
    item({ icon: 'selectall', label: 'Выбрать все', kb: 'Ctrl+A', disabled: !input.value, onClick: () => { input.focus(); input.select(); } }),
  ].filter(Boolean));
  showMenu('input', nodes, (rect) => {
    el.menu.style.left = Math.min(x, innerWidth - rect.width - 8) + 'px';
    el.menu.style.top = Math.min(y, innerHeight - rect.height - 8) + 'px';
    el.menu.style.transformOrigin = 'top left';
  });
}

function pasteText(text) {
  const action = pendingPaste;
  pendingPaste = null;
  if (action && text) action(text);
}

function openTabMenu(id, x, y) {
  const tab = S.tabs.find((t) => t.id === id);
  if (!tab) return;
  const index = S.tabs.indexOf(tab);
  // закреплённые и обычные вкладки не смешиваются — сосед по перестановке должен быть из той же половины
  const prev = S.tabs[index - 1];
  const next = S.tabs[index + 1];
  const canLeft = !!prev && prev.pinned === !!tab.pinned;
  const canRight = !!next && next.pinned === !!tab.pinned;
  const nodes = [
    item({ icon: 'plus', label: 'Новая вкладка', kb: 'Ctrl+T', onClick: () => send('new_tab') }),
    sep(),
    item({ icon: 'reload', label: 'Обновить', disabled: tab.start, onClick: () => send('reload_tab', { id }) }),
    item({ icon: 'copy', label: 'Дублировать', disabled: tab.start, onClick: () => send('duplicate', { id }) }),
    item({ icon: 'forward', label: 'Отправить на телефон', disabled: tab.start, onClick: () => send('send_to_phone', { id }) }),
    item({ icon: 'pin', label: tab.pinned ? 'Открепить вкладку' : 'Закрепить вкладку', onClick: () => send('pin', { id }) }),
    item({ icon: 'back', label: 'Переместить левее', disabled: !canLeft, onClick: () => send('move_tab', { id, index: index - 1 }) }),
    item({ icon: 'forward', label: 'Переместить правее', disabled: !canRight, onClick: () => send('move_tab', { id, index: index + 1 }) }),
    item({ icon: 'window', label: 'Переместить в новое окно', disabled: tab.start, onClick: () => send('detach', { id }) }),
    ...tabMenuExtras(tab),
    sep(),
    item({ icon: 'moon', label: 'Выгрузить из памяти', disabled: tab.start || tab.id === S.active,
      onClick: () => send('unload_tab', { id }) }),
    item({ icon: tab.muted ? 'speaker' : 'muted', label: tab.muted ? 'Включить звук' : 'Выключить звук вкладки',
      disabled: tab.start, onClick: () => send('mute', { id }) }),
    sep(),
    item({ icon: 'x', label: 'Закрыть другие вкладки', disabled: S.tabs.length < 2, onClick: () => send('close_others', { id }) }),
    item({ icon: 'x', label: 'Закрыть вкладки справа', disabled: index === S.tabs.length - 1, onClick: () => send('close_right', { id }) }),
    item({ icon: 'x', label: 'Закрыть', kb: 'Ctrl+W', danger: true, onClick: () => send('close_tab', { id }) }),
  ];
  showMenu('tab', nodes, (rect) => {
    el.menu.style.left = Math.min(x, innerWidth - rect.width - 8) + 'px';
    el.menu.style.top = Math.min(y, innerHeight - rect.height - 8) + 'px';
    el.menu.style.transformOrigin = 'top left';
  });
}

// ---------- библиотека: избранное, журнал, загрузки, параметры ----------

const SECTIONS = {
  bookmarks: { title: 'Избранное', icon: 'star', empty: 'В избранном пока пусто', action: '' },
  history: { title: 'Журнал', icon: 'clock', empty: 'Журнал пуст', action: 'Очистить журнал' },
  downloads: { title: 'Загрузки', icon: 'download', empty: 'Загрузок пока нет', action: 'Очистить список' },
  tasks: { title: 'Диспетчер вкладок', icon: 'gauge', empty: '', action: 'Выгрузить фоновые' },
  settings: { title: 'Параметры', icon: 'gear', empty: '', action: '' },
};

let hubSection = null;
let tasksData = null;
let historyItems = [];
let hubKey = null;

async function openHub(section) {
  if (hubSection === section && layerKind === 'hub') return closeHub();
  if (menuKind) {
    menuKind = null;
    el.menubtn.classList.remove('on');
    el.catcher.classList.remove('open');
    el.menu.classList.remove('open', 'closing');
  }
  closeFind();
  const wasOpen = layerKind === 'hub';
  hubSection = section;
  closeSheet();

  el.hubbtn.classList.add('on');
  el.hubq.value = '';
  resetHubAction();
  el.hubh1.textContent = SECTIONS[section].title;
  el.hubaction.textContent = SECTIONS[section].action;
  el.hubind.style.setProperty('--pos', Object.keys(SECTIONS).indexOf(section));
  for (const button of document.querySelectorAll('#hubnav button')) {
    button.classList.toggle('on', button.dataset.sec === section);
  }

  hubKey = null;
  el.hub.dataset.sec = section;
  if (section === 'history') {
    historyItems = [];
    el.hublist.replaceChildren();
    send('history', { q: '' });
  } else if (section === 'tasks') {
    // список снимается один раз — при открытии диспетчера
    tasksData = null;
    el.hublist.replaceChildren();
    send('tasks');
  } else {
    renderHubList(true);
  }
  if (wasOpen) return;
  // Если слой уже был открыт под меню, сразу переключаем его на библиотеку.
  layerKind = null;
  await requestLayer('hub');
  if (layerKind !== 'hub') return;
  el.layer.classList.remove('closing');
  el.layer.classList.add('hub');
}

function closeHub(instant = false) {
  if (!hubSection) return;
  hubSection = null;
  reportHubShape();
  el.hubbtn.classList.remove('on');
  if (instant) {
    el.layer.classList.remove('hub', 'closing');
    return;
  }
  el.layer.classList.add('closing');
  // затемнение гаснет 0,2 с — слой убираем, когда оно погасло, а не на середине
  releaseLayer(210);
}

// Пока открыта библиотека (загрузки, параметры…), окно интерфейса вырезано по ней и по панелям:
// вокруг видна живая страница, а не её снимок — видео продолжает идти. Меню поверх — снова на всё окно.
let hubShapeKey = '';
function reportHubShape() {
  let parts = null;
  // вырез чуть внутри скругления, чтобы за краем не мелькал фон окна
  const cut = (x, y, w, hgt, radius = 0) => [Math.round(x), Math.round(y), Math.round(w) - (radius ? 1 : 0), Math.round(hgt) - (radius ? 1 : 0), radius ? radius + 1 : 0];
  const rect = (node, radius = 0) => { const b = node.getBoundingClientRect(); return cut(b.left, b.top, b.width, b.height, radius); };
  // меню поля ввода поверх библиотеки: видны и библиотека, и меню
  const onLayer = layerKind === 'hub' || layerKind === 'menu';
  const hubOpen = hubSection && onLayer && el.layer.classList.contains('open') && !el.layer.classList.contains('closing');
  // меню (три точки, меню вкладки…) — по его настоящему месту, без анимации появления (scale)
  const menuOpen = menuKind && layerKind === 'menu' && el.menu.classList.contains('open') && !el.menu.classList.contains('closing');
  // заставка (показ из параметров) идёт на всё окно — без выреза
  const splash = $('#splash').classList.contains('show');
  if ((hubOpen || menuOpen) && !splash) {
    parts = [...(chromeShape()?.parts || [rect(el.chrome)])];
    if (hubOpen) parts.push(rect(el.hub, 18));
    if (menuOpen) parts.push(cut(el.menu.offsetLeft, el.menu.offsetTop, el.menu.offsetWidth, el.menu.offsetHeight, parseFloat(getComputedStyle(el.menu).borderTopLeftRadius) || 0));
    const note = $('#toast');
    if (note.classList.contains('show')) parts.push(rect(note));
  }
  const key = JSON.stringify(parts);
  if (key === hubShapeKey) return;
  hubShapeKey = key;
  send('hub_shape', { parts });
}
el.hub.addEventListener('animationend', () => { reportHubShape(); applyInk(); });
// Заголовок параметров — ручка перемещения окна; кнопки и поиск остаются обычными.
$('#hubhead').addEventListener('mousedown', (event) => {
  if (event.button !== 0 || event.target.closest('button, input, textarea, a')) return;
  send('drag');
});
addEventListener('resize', () => requestAnimationFrame(reportHubShape));
new MutationObserver(reportHubShape).observe($('#toast'), { attributes: true, attributeFilter: ['class'] });
new MutationObserver(reportHubShape).observe(el.menu, { attributes: true, attributeFilter: ['class'] });
// содержимое меню меняется (подменю, окошко расширения) — вырез следует за его размером
new ResizeObserver(() => reportHubShape()).observe(el.menu);

function setHistory(items) {
  historyItems = items;
  if (hubSection === 'history') renderHubList(true);
}

function emptyState(section) {
  const info = SECTIONS[section];
  const text = el.hubq.value.trim() ? 'Ничего не найдено' : info.empty;
  return h('div', { class: 'empty' }, icon(info.icon, 56), text);
}

function actionButton(name, title, handler) {
  return h('button', {
    class: 'icon-btn', title,
    onclick: (event) => { event.stopPropagation(); handler(event); },
  }, icon(name, 15));
}

/** Строка исчезает с анимацией, затем выполняется удаление. */
function removeRow(node, after) {
  node.classList.add('gone');
  setTimeout(() => { node.remove(); after(); }, 190);
}

function openFromHub(url, event) {
  const background = event.ctrlKey || event.button === 1;
  send('open', { url, background, newTab: !background && event.shiftKey });
  if (!background) closeHub();
}

function dayLabel(seconds) {
  const date = new Date(seconds * 1000);
  const now = new Date();
  const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((midnight(now) - midnight(date)) / 864e5);
  if (days === 0) return 'Сегодня';
  if (days === 1) return 'Вчера';
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

function historyRows() {
  const nodes = [];
  let lastDay = '';
  historyItems.forEach((visit, index) => {
    const day = dayLabel(visit.time);
    if (day !== lastDay) {
      lastDay = day;
      nodes.push(h('div', { class: 'day' }, day));
    }
    const time = new Date(visit.time * 1000).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const node = h('div', {
      class: 'row', style: `--i:${index}`,
      onclick: (event) => openFromHub(visit.url, event),
      onauxclick: (event) => { if (event.button === 1) openFromHub(visit.url, event); },
    },
      h('span', { class: 'time' }, time),
      favicon(visit.url),
      h('span', { class: 't' }, visit.title || prettyUrl(visit.url)),
      h('span', { class: 'u' }, hostOf(visit.url)),
      h('span', { class: 'acts' }, actionButton('trash', 'Удалить из журнала', () => {
        historyItems = historyItems.filter((item) => item !== visit);
        removeRow(node, () => send('history_remove', { url: visit.url, time: visit.time }));
      })),
    );
    nodes.push(node);
  });
  return nodes;
}

function bookmarkRows() {
  const query = el.hubq.value.trim().toLowerCase();
  return S.bookmarks
    .filter((b) => !query || b.title.toLowerCase().includes(query) || b.url.toLowerCase().includes(query))
    .map((bookmark, index) => {
      const node = h('div', {
        class: 'row', style: `--i:${index}`,
        onclick: (event) => openFromHub(bookmark.url, event),
        onauxclick: (event) => { if (event.button === 1) openFromHub(bookmark.url, event); },
      },
        favicon(bookmark.url),
        h('span', { class: 't' }, bookmark.title || prettyUrl(bookmark.url)),
        h('span', { class: 'u' }, prettyUrl(bookmark.url)),
        h('span', { class: 'acts' }, actionButton('trash', 'Удалить из избранного', () => {
          removeRow(node, () => send('bookmark_remove', { url: bookmark.url }));
        })),
      );
      return node;
    });
}

function downloadRows() {
  const query = el.hubq.value.trim().toLowerCase();
  const control = (d, action) => () => send('download_control', { id: d.id, action });
  return [...S.downloads].reverse()
    .filter((d) => !query || d.name.toLowerCase().includes(query))
    .map((d, index) => {
      const known = d.total > 0;
      const size = known ? `${formatBytes(d.received)} из ${formatBytes(d.total)}` : `${formatBytes(d.received)}…`;
      const meta =
        d.state === 'done' ? `${formatBytes(d.received)} · ${hostOf(d.url)}`
        : d.state === 'failed' ? 'Загрузка не удалась'
        : d.state === 'canceled' ? 'Загрузка отменена'
        : d.state === 'paused' ? `Пауза · ${size}`
        : size;
      const running = d.state === 'progress' || d.state === 'paused';
      const bad = d.state === 'failed' || d.state === 'canceled';
      const acts =
        d.state === 'done' ? [
          actionButton('open', 'Открыть файл', () => send('download_open', { id: d.id })),
          actionButton('folder', 'Показать в папке', () => send('download_reveal', { id: d.id })),
          actionButton('trash', 'Удалить файл (в корзину)', () => send('download_delete', { id: d.id })),
          actionButton('x', 'Убрать из списка', () => send('download_forget', { id: d.id })),
        ]
        : d.state === 'progress' ? [
          actionButton('pause', 'Пауза', control(d, 'pause')),
          actionButton('x', 'Отменить', control(d, 'cancel')),
        ]
        : d.state === 'paused' ? [
          actionButton('play', 'Продолжить', control(d, 'resume')),
          actionButton('x', 'Отменить', control(d, 'cancel')),
        ]
        : [actionButton('trash', 'Убрать из списка', () => send('download_forget', { id: d.id }))];
      return h('div', { class: `row dl ${d.state}${running ? ' running' : ''}`, style: `--i:${index}` },
        h('span', { class: 'fileicon' }, icon(bad ? 'alert' : 'file', 18)),
        h('div', { class: 'body' },
          h('div', { class: 'name' }, d.name),
          h('div', { class: 'meta' }, meta),
          running && h('div', { class: (known ? 'bar' : 'bar unknown') + (d.state === 'paused' ? ' paused' : '') },
            h('i', { style: known ? `--pct:${(100 * d.received / d.total).toFixed(1)}%` : '' })),
        ),
        h('span', { class: 'acts' }, ...acts),
      );
    });
}

// ----- параметры -----
// Страница строится один раз при открытии, а при каждом обновлении состояния
// только обновляет значения — так не сбиваются анимации переключателей.

let settingsUpdaters = [];

function segmented(options, get, onPick) {
  const pill = h('i', { class: 'pill' });
  const buttons = options.map(([value, label]) =>
    h('button', { onclick: () => onPick(value) }, label));
  const root = h('div', { class: 'seg' }, pill, ...buttons);
  const update = () => {
    const current = get();
    buttons.forEach((button, i) => {
      const on = options[i][0] === current;
      button.classList.toggle('on', on);
      if (on && button.offsetWidth) {
        pill.style.width = button.offsetWidth + 'px';
        pill.style.transform = `translateX(${button.offsetLeft - 3}px)`;
      }
    });
  };
  settingsUpdaters.push(update);
  // пока параметры скрыты (окно ждёт снимка страницы), у кнопок нет размеров — двигаем «таблетку», когда они появятся
  new ResizeObserver(update).observe(root);
  return root;
}

function toggle(get, onChange) {
  const input = h('input', { type: 'checkbox' });
  input.addEventListener('change', () => onChange(input.checked));
  settingsUpdaters.push(() => { input.checked = !!get(); });
  return h('label', { class: 'switch' }, input, h('i'));
}

function setting(label, hint, ...controls) {
  const small = h('small', {}, typeof hint === 'function' ? '' : hint);
  if (typeof hint === 'function') settingsUpdaters.push(() => { small.textContent = hint(); });
  return h('div', { class: 'set' },
    h('div', { class: 'label' }, label, hint ? small : null),
    h('div', { class: 'controls' }, ...controls));
}

function confirmButton(label, confirmLabel, onConfirm) {
  const button = h('button', { class: 'text-btn outline' }, label);
  let armed = false;
  button.addEventListener('click', () => {
    if (armed) {
      armed = false;
      button.classList.remove('danger');
      button.textContent = label;
      onConfirm();
      return;
    }
    armed = true;
    button.classList.add('danger');
    button.textContent = confirmLabel;
    setTimeout(() => {
      if (!armed) return;
      armed = false;
      button.classList.remove('danger');
      button.textContent = label;
    }, 3000);
  });
  return button;
}

const set = (key, value) => send('set', { key, value });

function wallpaperSetting() {
  const tiles = WALLS.map(([id, name, liveWall]) =>
    h('button', { class: `walltile w-${id}`, title: name, onclick: () => set('wallpaper', id) },
      liveWall && h('em', {}, 'живые'), h('span', {}, name)));
  const always = setting('Живые обои двигаются всё время', 'Иначе замирают через 6 секунд без движения мыши — так меньше расход',
    toggle(() => S.settings.wallpaperAlways, (value) => set('wallpaper_always', value)));
  const photo = h('button', { class: 'walltile w-photo', title: 'Добавить фотообои', onclick: () => send('pick_wallpaper') },
    h('i'), h('span', {}, 'Добавить фото'));
  const photos = h('div', { class: 'wall-photos' });
  const pluginWalls = h('div', { class: 'wall-photos plugin-wallpapers' });
  const video = h('button', { class: 'walltile w-video', title: 'Своё видео (MP4, WebM)', onclick: () => send('pick_wallpaper_video') },
    h('em', {}, 'видео'), h('span', {}, 'Своё видео'));
  const videoRow = setting('Видеообои', 'Без звука; воспроизводятся только на видимой новой вкладке',
    h('button', { class: 'text-btn outline', onclick: () => send('pick_wallpaper_video') }, 'Заменить'),
    h('button', { class: 'text-btn outline', onclick: () => send('remove_wallpaper_video') }, 'Убрать видео'));
  const dim = h('input', { type: 'range', min: 0, max: 85, step: 5, class: 'range' });
  dim.addEventListener('input', () => set('wallpaper_dim', Number(dim.value)));
  const dimRow = setting('Затемнение фото и видео', 'Чтобы часы и поиск хорошо читались', dim);
  const fitRow = setting('Вписать фото', '«Заполнить» обрежет края без растяжения; «Целиком» сохранит весь кадр без потери качества',
    segmented([['cover', 'Заполнить'], ['contain', 'Целиком']], () => S.settings.wallpaperFit || 'cover', (value) => set('wallpaper_fit', value)));
  settingsUpdaters.push(() => {
    const s = S.settings;
    let current = s.wallpaper || 'mono';
    if (current === 'image') current = 'image:default';
    const images = s.wallpapers || [];
    if (current.startsWith('image:') && !images.some((w) => w.id === current.slice(6))) current = 'mono';
    if (current === 'video' && !s.hasVideo) current = 'mono';
    const pluginSelected = current.startsWith('plugin:') && (s.plugins || []).some((p) => p.id === current.slice(7) && p.enabled && p.wallpaper);
    if (current.startsWith('plugin:') && !pluginSelected) current = 'mono';
    if (!current.startsWith('image:') && current !== 'video' && !pluginSelected && !WALLS.some(([id]) => id === current)) current = 'mono';
    tiles.forEach((tile, i) => tile.classList.toggle('on', WALLS[i][0] === current));
    video.classList.toggle('on', current === 'video');
    dimRow.style.display = images.length || current === 'video' ? '' : 'none';
    fitRow.style.display = current.startsWith('image:') ? '' : 'none';
    videoRow.style.display = s.hasVideo ? '' : 'none';
    photo.classList.remove('on');
    pluginWalls.replaceChildren(...(s.plugins || []).filter((p) => p.enabled && p.wallpaper).map((plugin) => h('button', {
      class: 'walltile w-plugin' + (current === 'plugin:' + plugin.id ? ' on' : ''),
      title: plugin.wallpaper.name,
      style: `background-image:linear-gradient(${plugin.wallpaper.angle}deg, ${plugin.wallpaper.colors.join(', ')})`,
      onclick: () => set('wallpaper', 'plugin:' + plugin.id),
    }, h('span', {}, plugin.wallpaper.name))));
    photos.replaceChildren(...images.map((image, i) => {
      const tile = h('button', {
        class: 'walltile w-photo' + (current === 'image:' + image.id ? ' on' : ''),
        title: image.name, style: `background-image:url("${image.url}")`,
        onclick: () => set('wallpaper', 'image:' + image.id),
      }, h('span', {}, image.name || `Фото ${i + 1}`));
      const remove = h('button', { class: 'wall-photo-remove', title: 'Удалить фото', onclick: () => send('remove_wallpaper_image', { id: image.id }) }, icon('x', 13));
      return h('div', { class: 'wall-photo-item' }, tile, remove);
    }));
    dim.value = s.wallpaperDim ?? 35;
  });
  return h('div', {},
    h('div', { class: 'set wallset' },
      h('div', { class: 'label' }, 'Обои новой вкладки', h('small', {}, 'Готовый узор, анимированные эффекты, своё фото или видео')),
      h('div', { class: 'walls' }, ...tiles, photo, video),
    pluginWalls, photos),
    dimRow, fitRow, videoRow, always);
}

/** Кнопка настроек uBlock Origin Lite: его собственная страница во вкладке. */
function ubolButton() {
  const button = h('button', {
    class: 'text-btn outline',
    onclick: () => {
      send('open', { url: `chrome-extension://${S.ubolId}/dashboard.html`, newTab: true });
      closeHub();
    },
  }, 'Фильтры');
  settingsUpdaters.push(() => { button.style.display = S.ubolId ? '' : 'none'; });
  return button;
}

/** Обход блокировок Zapret: установка набора Flowseal (GitHub) и запуск стратегии. */
function zapretCard() {
  const info = () => S.zapret || { installed: false, version: '', running: false, strategies: [], strategy: '', autostart: false };
  const status = h('small', {});
  const install = h('button', { class: 'text-btn primary', onclick: () => {
    install.disabled = true;
    install.textContent = 'Скачиваю…';
    send('zapret_install');
  } }, 'Установить');
  const start = h('button', { class: 'text-btn primary', onclick: () => send(info().running ? 'zapret_stop' : 'zapret_start') }, 'Запустить');
  const network = h('button', { class: 'text-btn outline', onclick: () => { settingsCat = 'privacy'; openHub('settings'); } }, 'Прокси и сеть');
  const strategyRow = h('div', { class: 'set' }, h('div', { class: 'label' }, 'Стратегия', h('small', {}, 'Набор правил из архива: general.bat — общая, ALT-варианты — если сайты не открываются')),
    h('div', { class: 'controls' }, h('input', { type: 'text', class: 'field', id: 'zapretstrategy', placeholder: 'general.bat', spellcheck: 'false', value: info().strategy || 'general.bat' })));
  const strategy = strategyRow.querySelector('input');
  const applyStrategy = () => send('zapret_set', { key: 'strategy', value: strategy.value.trim() });
  strategy.addEventListener('change', applyStrategy);
  strategy.addEventListener('keydown', (e) => { if (e.key === 'Enter') applyStrategy(); });
  const autostart = toggle(() => info().autostart, (value) => send('zapret_set', { key: 'autostart', value }));
  const autostartRow = setting('Запускать при входе в Windows', 'Задача планировщика от имени администратора — обход заработает сразу после входа', autostart);
  const azList = h('div', {});
  settingsUpdaters.push(() => {
    const z = info();
    status.textContent = !z.installed
      ? 'Zapret не установлен: понадобится интернет, около 2 МБ, права администратора для запуска'
      : `${z.version ? 'Набор ' + z.version + ' · ' : ''}${z.running ? 'обход работает' : 'обход остановлен'}`;
    install.style.display = z.installed ? 'none' : '';
    install.disabled = false;
    install.textContent = 'Установить';
    start.style.display = z.installed ? '' : 'none';
    start.textContent = z.running ? 'Остановить' : 'Запустить';
    start.classList.toggle('primary', !z.running);
    start.classList.toggle('outline', z.running);
    if (document.activeElement !== strategy) strategy.value = z.strategy || 'general.bat';
    strategyRow.style.display = z.installed ? '' : 'none';
    autostartRow.style.display = z.installed ? '' : 'none';
    if (!azList.dataset.done && z.strategies.length) {
      azList.replaceChildren(h('datalist', { id: 'zapretlist' }, ...z.strategies.map((n) => h('option', { value: n }))));
      azList.dataset.done = '1';
      strategy.setAttribute('list', 'zapretlist');
    }
  });
  return h('div', { class: 'card' }, h('h2', {}, 'Обход блокировок Zapret'),
    h('div', { class: 'ext-hint acc-intro' }, 'Открывает Discord, YouTube и другие заблокированные сайты. Набор Flowseal/zapret-discord-youtube скачивается с GitHub в папку браузера; при запуске Windows спросит права администратора. Антивирус может ругаться на WinDivert — это нормально для обхода DPI'),
    h('div', { class: 'set' }, h('div', { class: 'label' }, 'Состояние', status), h('div', { class: 'controls' }, install, start, network)),
    strategyRow, azList, autostartRow);
}

function proxyCard() {
  let mode = S.settings.proxyMode || 'off';
  const modeSeg = segmented([['off', 'Без прокси'], ['http', 'HTTP'], ['socks5', 'SOCKS5']],
    () => mode, (value) => { mode = value; settingsUpdaters.forEach((u) => u()); });
  const host = h('input', { type: 'text', class: 'field', placeholder: '127.0.0.1', spellcheck: 'false', value: S.settings.proxyHost || '' });
  const port = h('input', { type: 'number', class: 'field port', placeholder: '1080', min: 1, max: 65535, value: S.settings.proxyPort || '' });
  const apply = h('button', {
    class: 'text-btn primary',
    onclick: () => send('set_proxy', { mode, host: host.value, port: Number(port.value) || 0 }),
  }, 'Применить и перезапустить');
  const result = h('small', { class: 'proxy-result' });
  const test = h('button', {
    class: 'text-btn outline',
    onclick: () => {
      proxyTesting = (info) => {
        test.disabled = false;
        test.textContent = 'Проверить';
        result.className = 'proxy-result ' + (info.ok ? 'ok' : 'bad');
        result.textContent = info.ok
          ? `Работает · ${countryName(info.loc)} · ${(info.ms / 1000).toFixed(1).replace('.', ',')} с · внешний адрес ${info.ip}`
          : 'Не отвечает — попробуйте другой прокси';
      };
      test.disabled = true;
      test.textContent = 'Проверяю…';
      result.className = 'proxy-result';
      result.textContent = '';
      send('proxy_test', { mode, host: host.value, port: Number(port.value) || 0 });
    },
  }, 'Проверить');
  const addressRow = setting('Адрес прокси', 'Логин и пароль прокси не поддерживаются', host, port, test);
  const resultRow = h('div', { class: 'set' }, h('div', { class: 'label' }, result));
  settingsUpdaters.push(() => {
    addressRow.style.display = mode === 'off' ? 'none' : '';
    resultRow.style.display = mode === 'off' || !result.textContent ? 'none' : '';
  });
  return h('div', { class: 'card' }, h('h2', {}, 'Сеть'),
    setting('Прокси', 'Весь трафик браузера пойдёт через этот сервер. Нужен перезапуск — вкладки вернутся сами; другие окна браузера закройте', modeSeg),
    addressRow,
    resultRow,
    h('div', { class: 'set' }, h('div', { class: 'label' }), h('div', { class: 'controls' }, apply)));
}

let proxyTesting = null;
function proxyResult(info) {
  if (proxyTesting) proxyTesting(info);
  settingsUpdaters.forEach((u) => u());
}

const COUNTRIES = {
  NL: 'Нидерланды', DE: 'Германия', GB: 'Великобритания', US: 'США', FR: 'Франция', FI: 'Финляндия', SE: 'Швеция',
  AT: 'Австрия', CH: 'Швейцария', PL: 'Польша', HK: 'Гонконг', SG: 'Сингапур', JP: 'Япония', KR: 'Корея', CN: 'Китай',
  ID: 'Индонезия', IN: 'Индия', CO: 'Колумбия', BR: 'Бразилия', CA: 'Канада', TR: 'Турция', KZ: 'Казахстан', RU: 'Россия',
  UA: 'Украина', EG: 'Египет', ES: 'Испания', IT: 'Италия', LV: 'Латвия', LT: 'Литва', EE: 'Эстония', CZ: 'Чехия',
};
const countryName = (code) => COUNTRIES[code] || code || 'страна неизвестна';

function importCard() {
  const sources = S.importSources || [];
  if (!sources.length) return null;
  return h('div', { class: 'card' }, h('h2', {}, 'Избранное'),
    setting('Перенести избранное', 'Папки становятся общим списком, повторы пропускаются. Пароли не переносятся — браузеры хранят их зашифрованными',
      ...sources.map(([id, name]) => h('button', {
        class: 'text-btn outline',
        onclick: () => send('import_bookmarks', { source: id }),
      }, `Из ${name}`))));
}

function defaultBrowserSetting() {
  const button = h('button', {
    class: 'text-btn primary',
    onclick: () => {
      send('make_default');
      toast('В Параметрах Windows выберите Alloy для ссылок');
    },
  }, 'Сделать основным');
  settingsUpdaters.push(() => { button.style.display = S.isDefault ? 'none' : ''; });
  return setting('Браузер по умолчанию',
    () => S.isDefault
      ? 'Ссылки из других программ открываются в Alloy'
      : 'Сейчас ссылки из Telegram и других программ открывает другой браузер',
    button);
}

// Параметры разбиты по разделам: полоса разделов сверху, ниже — карточки выбранного.
// Поиск в шапке ищет по всем разделам сразу.
let settingsCat = 'general';
let settingsFocus = null;

function searchFiltersCard() {
  const list = h('div', { class: 'search-filter-list' });
  const heading = h('h2', {}, `Фильтры поиска · ${(S.searchShortcuts || []).length}`);
  const name = h('input', { class: 'field', placeholder: 'Например: ВКонтакте', maxlength: 50 });
  const keywords = h('input', { class: 'field', placeholder: 'вк, vk, в контакте' });
  const home = h('input', { class: 'field', placeholder: 'https://vk.com/' });
  const search = h('input', { class: 'field', placeholder: 'https://vk.com/search?q={query}' });

  const save = (items) => {
    S.searchShortcuts = items;
    heading.textContent = `Фильтры поиска · ${items.length}`;
    send('set', { key: 'search_shortcuts', value: items });
    renderList();
  };
  const renderList = () => {
    list.replaceChildren(...(S.searchShortcuts || []).map((filter, index) => {
      const details = h('details', { class: 'search-filter' });
      const enabled = h('input', { type: 'checkbox', checked: filter.enabled ? 'checked' : null });
      const filterName = h('input', { class: 'field', value: filter.name, maxlength: 50 });
      const filterKeywords = h('input', { class: 'field', value: filter.keywords.join(', ') });
      const filterHome = h('input', { class: 'field', value: filter.home_url });
      const filterSearch = h('input', { class: 'field', value: filter.search_url || '', placeholder: 'необязательно; используйте {query}' });
      const commit = () => {
        const next = [...(S.searchShortcuts || [])];
        next[index] = {
          name: filterName.value.trim(),
          keywords: filterKeywords.value.split(',').map((word) => word.trim()).filter(Boolean),
          home_url: filterHome.value.trim(),
          search_url: filterSearch.value.trim(),
          enabled: enabled.checked,
        };
        save(next);
      };
      const remove = h('button', { class: 'text-btn outline', onclick: () => save((S.searchShortcuts || []).filter((_, i) => i !== index)) }, 'Удалить фильтр');
      const saveButton = h('button', { class: 'text-btn primary', onclick: commit }, 'Сохранить');
      details.append(
        h('summary', {}, `${filter.enabled ? '' : '⏸ '}${filter.name} · ${filter.keywords.join(', ')}`),
        h('div', { class: 'search-filter-fields' },
          h('label', {}, 'Название', filterName),
          h('label', {}, 'Ключевые слова через запятую', filterKeywords),
          h('label', {}, 'Открывать без запроса', filterHome),
          h('label', {}, 'Шаблон поиска · {query} заменится запросом', filterSearch),
          h('label', { class: 'search-filter-enabled' }, enabled, 'Фильтр включён'),
          h('div', { class: 'controls' }, saveButton, remove)));
      return details;
    }));
  };

  const add = h('button', { class: 'text-btn primary', onclick: () => {
    const next = [...(S.searchShortcuts || []), {
      name: name.value.trim() || 'Мой фильтр',
      keywords: keywords.value.split(',').map((word) => word.trim()).filter(Boolean),
      home_url: home.value.trim(), search_url: search.value.trim(), enabled: true,
    }];
    save(next);
    name.value = ''; keywords.value = ''; home.value = ''; search.value = '';
  } }, 'Добавить фильтр');
  renderList();
  return h('div', { class: 'card' }, heading,
    h('p', { class: 'settings-note' }, 'Ключевое слово можно написать в любом месте запроса: «вк» откроет ВКонтакте, «ютуб братишкин» — поиск YouTube. Браузер распознаёт близкие опечатки и неверную раскладку (например, «ьтуб» или «нщгегиу»). В шаблоне поиска {query} заменяется остальными словами. Можно выключать, менять и удалять фильтры.'),
    h('div', { class: 'search-filter-add' }, name, keywords, home, search, add),
    list);
}

function darkSitesRow() {
  const chips = h('div', { class: 'pw-never' });
  const row = h('div', {}, chips);
  settingsUpdaters.push(() => {
    const sites = S.settings.darkSites || [];
    chips.replaceChildren(...(sites.length ? [h('small', {}, 'Всегда тёмные: '), ...sites.map((site) =>
      h('span', { class: 'pw-chip' }, site, h('button', { title: 'Убрать', onclick: () => send('dark_site_remove', { host: site }) }, '×')))] : []));
  });
  return row;
}

function glassSetting() {
  const range = h('input', { type: 'range', min: 0, max: 100, step: 5, class: 'range' });
  const value = h('span', { class: 'rangeval' });
  range.addEventListener('input', () => { value.textContent = range.value + ' %'; set('glass', Number(range.value)); });
  settingsUpdaters.push(() => {
    if (document.activeElement !== range) range.value = S.settings.glass ?? 0;
    value.textContent = range.value + ' %';
  });
  return setting('Прозрачность панелей', 'Полоса вкладок, адресная строка, меню и параметры становятся матовым стеклом: сквозь них видно обои',
    range, value);
}

const SETTINGS_CATS = [
  ['general', 'Основные', () => [
    h('div', { class: 'card' }, h('h2', {}, 'Запуск'),
      defaultBrowserSetting(),
      setting('При запуске', BOOT.inprivate ? 'В окне InPrivate вкладки не сохраняются' : 'Что открывать при старте браузера',
        segmented([[true, 'Вкладки прошлого сеанса'], [false, 'Новую вкладку']],
          () => S.settings.restoreSession, (value) => set('restore_session', value)))),
    h('div', { class: 'card' }, h('h2', {}, 'Поиск'),
      setting('Поисковая система', 'Для адресной строки и строки поиска на новой вкладке',
        segmented(S.engines.map((e) => [e.id, e.name]), () => S.search, (value) => set('search', value))),
      setting('Переводить страницы сами', 'Сайты не на русском языке сразу переводятся на месте — как кнопкой «Перевести». Оригинал всегда можно вернуть той же кнопкой',
        toggle(() => S.settings.autoTranslate, (value) => set('auto_translate', value))),
      setting('Подсказки в адресной строке', 'Показывать избранное, историю, исправления и варианты поискового запроса при вводе',
        toggle(() => S.settings.searchSuggestions !== false, (value) => set('search_suggestions', value)))),
    searchFiltersCard(),
    h('div', { class: 'card' }, h('h2', {}, 'Данные браузера'),
      setting('Папка с данными', 'Профиль, избранное, история, пароли и обои — всё хранится здесь на этом компьютере',
        h('button', { class: 'text-btn outline', onclick: () => send('open_data_dir') }, 'Открыть папку'))),
    h('div', { class: 'card' }, h('h2', {}, 'Загрузки'),
      setting('Папка для загрузок', () => S.settings.downloadDir || `${S.settings.defaultDownloadDir} (по умолчанию)`,
        h('button', { class: 'text-btn outline', onclick: () => send('open_download_dir') }, 'Открыть'),
        h('button', { class: 'text-btn outline', onclick: () => send('reset_download_dir') }, 'По умолчанию'),
        h('button', { class: 'text-btn primary', onclick: () => send('pick_download_dir') }, 'Изменить'))),
    installCard(),
  ]],
  ['look', 'Оформление', () => [
    h('div', { class: 'card' }, h('h2', {}, 'Тема и цвет'),
      setting('Тема', 'Как в Windows, светлая, тёмная или AMOLED — чистый чёрный, бережёт заряд на OLED-экранах',
        segmented([['system', 'Как в системе'], ['light', 'Светлая'], ['dark', 'Тёмная'], ['amoled', 'AMOLED']],
          () => S.settings.theme, (value) => set('theme', value))),
      themeCards(),
      ...paletteFree([colorSetting(),
        setting('Подкрасить рамку окна', 'Полоса вкладок и панель слегка окрашиваются в цвет браузера',
          toggle(() => S.settings.tintFrame, (value) => set('tint_frame', value)))]),
      panelColorSetting(),
      setting('Цвет панели от сайта', 'Верхняя панель мягко подстраивается под цвет активной страницы; особенно заметно в режиме «Остров»',
        toggle(() => S.settings.siteTint, (value) => set('site_tint', value))),
      glassSetting(),
      setting('Тёмная тема для всех сайтов', 'Светлые сайты становятся тёмными, картинки и видео не меняются. Для одного сайта — меню «⋯» → «Тёмная тема для этого сайта»',
        toggle(() => S.settings.darkAll, (value) => set('dark_all', value))),
      darkSitesRow()),
    h('div', { class: 'card', id: 'wallpapers-card' }, h('h2', {}, 'Узоры и свои обои'), wallpaperSetting()),
    h('div', { class: 'card' }, h('h2', {}, 'Движение'),
      setting('Анимации', 'Как быстро и с каким характером всё появляется',
        segmented([['smooth', 'Плавные'], ['fast', 'Быстрые'], ['bouncy', 'Пружинистые'], ['off', 'Без анимаций']],
          () => S.settings.motion, (value) => set('motion', value))),
      typeof splashSetting === 'function' && splashSetting()),
    pluginsCard(),
  ]],
  ['layout', 'Панели и вкладки', () => [
    presetsCard(),
    h('div', { class: 'card' }, h('h2', {}, 'Панели'),
      setting('Вид панели', 'Классика, всё в одну строку, парящая панель или вкладки слева',
        segmented([['classic', 'Классика'], ['compact', 'Компакт'], ['floating', 'Плавающая'], ['island', 'Остров'], ['vertical', 'Вертикальные вкладки']],
          () => S.settings.barStyle, (value) => set('bar_style', value))),
      ...islandSettings(),
      setting('Компактный режим', 'Вкладки и адресная строка свёрнуты в тонкую полоску сверху и выезжают при наведении мыши — почти весь экран для сайта · Ctrl+Shift+K',
        toggle(() => S.settings.compact, (value) => set('compact', value))),
      setting('Адрес во вкладке', 'Отдельной адресной строки нет, адрес показывает активная вкладка — щелчок по ней или Ctrl+L открывает ввод',
        toggle(() => S.settings.urlInTab, (value) => set('url_in_tab', value))),
      setting('Панель избранного', 'Сайты из избранного под адресной строкой · Ctrl+Shift+B',
        toggle(() => S.settings.favbar, (value) => set('favbar', value))),
      setting('Ссылки в новой вкладке — всегда в фоне', 'Колёсико и Ctrl+щелчок открывают вкладку в фоне всегда. Включите, чтобы и обычный щелчок не уводил со страницы',
        toggle(() => S.settings.leftClickBackground, (value) => set('links_background', value))),
      setting('Боковая панель', 'Заметки, калькулятор и мессенджеры справа · Ctrl+Shift+E',
        toggle(() => S.panelOpen, () => send('toggle_panel')))),
    toolbarMenuCard(),
    myButtonsCard(),
    h('div', { class: 'card' }, h('h2', {}, 'Новая вкладка'),
      setting('Что показывать', 'Часы с поиском, приветствие, плитки сайтов или почти ничего',
        segmented([['clock', 'Часы и поиск'], ['greeting', 'Приветствие'], ['tiles', 'Плитки'], ['minimal', 'Минимализм']],
          () => S.settings.newtabLayout, (value) => set('newtab_layout', value)))),
  ]],
  ['privacy', 'Конфиденциальность', () => [
    passwordsCard(),
    autofillCard(),
    h('div', { class: 'card' }, h('h2', {}, 'Конфиденциальность'),
      setting('Блокировка рекламы и трекеров',
        () => S.ubolId
          ? 'uBlock Origin Lite: фильтры uBlock, EasyList, EasyPrivacy и другие'
          : `Около 3 600 рекламных доменов · заблокировано запросов: ${S.blockedTotal.toLocaleString('ru-RU')}`,
        ubolButton(),
        toggle(() => S.adblock, (value) => set('adblock', value))),
      setting('Журнал посещений', 'Все страницы из раздела «Журнал»',
        confirmButton('Очистить', 'Точно очистить?', () => { send('history_clear'); toast('Журнал очищен'); })),
      setting('Данные сайтов', 'Файлы cookie и кэш — вы выйдете из аккаунтов',
        confirmButton('Удалить', 'Точно удалить?', () => send('clear_data')))),
    proxyCard(),
    zapretCard(),
  ]],
  ['perf', 'Производительность', () => [
    h('div', { class: 'card' }, h('h2', {}, 'Производительность'),
      setting('Усыплять неактивные вкладки', 'Через это время фоновая вкладка засыпает, а через втрое больше выгружается из памяти',
        segmented([[5, '5 мин'], [15, '15 мин'], [30, '30 мин'], [60, '1 ч'], [0, 'Никогда']],
          () => S.settings.sleepMinutes, (value) => set('sleep_minutes', value))),
      setting('Режим эффективности для фоновых вкладок', 'Windows даёт их процессам меньше ресурсов. Вкладку на экране и со звуком не трогаем',
        toggle(() => S.settings.efficiencyMode, (value) => set('efficiency_mode', value))),
      setting('Экономия при работе от батареи', () => S.onBattery
          ? 'Сейчас от батареи: фоновые вкладки засыпают через 5 минут'
          : 'От батареи фоновые вкладки будут засыпать через 5 минут',
        toggle(() => S.settings.batterySaver, (value) => set('battery_saver', value))),
      setting('Процессы движка', () => {
          const want = S.settings.processLimit || 0, now = S.settings.processLimitActive || 0;
          const base = 'Меньше процессов — меньше памяти, но тяжёлая вкладка может притормозить соседние с того же процесса';
          return want !== now ? base + '. Изменение заработает после перезапуска браузера' : base;
        },
        segmented([[0, 'Авто'], [2, '2'], [4, '4'], [8, '8']], () => S.settings.processLimit || 0, (value) => set('process_limit', value)),
        (() => {
          const b = h('button', { class: 'text-btn outline', onclick: () => send('restart_update') }, 'Перезапустить');
          settingsUpdaters.push(() => { b.style.display = (S.settings.processLimit || 0) !== (S.settings.processLimitActive || 0) ? '' : 'none'; });
          return b;
        })())),
  ]],
  ['ext', 'Расширения', () => extensionsCards()],
  ['account', 'Синхронизация', () => [mobileCard(), ...accountCards(), importCard()]],
  ['keys', 'Клавиши', () => keysCards()],
];

function openSettingsCat(id) {
  settingsCat = id;
  el.hubq.value = '';
  hubKey = null;
  renderHubList(true);
}

function settingsPage() {
  settingsUpdaters = [];
  const query = el.hubq.value.trim().toLowerCase();
  const nav = h('div', { class: 'setcats' }, ...SETTINGS_CATS.map(([id, name]) =>
    h('button', { class: 'setcat' + (!query && id === settingsCat ? ' on' : ''), onclick: () => openSettingsCat(id) }, name)));
  let cards;
  if (query) {
    // поиск: из всех разделов оставляем строки с запросом и карточки, где что-то осталось
    cards = SETTINGS_CATS.flatMap(([, , build]) => build()).filter(Boolean).filter((card) => {
      if (card.querySelector('h2')?.textContent.toLowerCase().includes(query)) return true;
      let any = false;
      for (const row of card.querySelectorAll('.set')) {
        if (row.textContent.toLowerCase().includes(query)) any = true;
        else row.remove();
      }
      // сочетания клавиш — не строки параметров, а пары «что — клавиши»: ищем и по ним
      for (const what of card.querySelectorAll('.keys > span')) {
        const keys = what.nextElementSibling;
        if ((what.textContent + ' ' + keys.textContent).toLowerCase().includes(query)) any = true;
        else { what.remove(); keys.remove(); }
      }
      return any;
    });
    if (!cards.length) cards = [emptyState('settings')];
  } else {
    cards = SETTINGS_CATS.find(([id]) => id === settingsCat)[2]().filter(Boolean);
  }
  // значения выставляем после вставки в документ, когда известны размеры кнопок
  requestAnimationFrame(() => {
    settingsUpdaters.forEach((update) => update());
    if (settingsFocus) {
      const target = document.getElementById(settingsFocus + '-card');
      settingsFocus = null;
      target?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    // в узком окне разделы листаются вбок: выбранный должен быть на виду
    const on = nav.querySelector('.on');
    if (on) nav.scrollLeft = Math.max(0, on.offsetLeft - nav.clientWidth / 2 + on.offsetWidth / 2);
  });
  return [nav, ...cards.map((card, i) => { card.style.setProperty('--i', i + 1); return card; })];
}

// ----- диспетчер вкладок -----

const MB = (bytes) => `${Math.round(bytes / 1048576)} МБ`;
const TASK_STATES = {
  active: 'На экране', loaded: 'Работает', sleeping: 'Спит', unloaded: 'Выгружена', start: 'Новая вкладка',
};

function showTasks(data) {
  tasksData = data;
  if (hubSection === 'tasks') renderHubList(!el.hublist.children.length);
}

function taskRows() {
  if (!tasksData) return [h('div', { class: 'empty' }, icon('gauge', 56), 'Считаю память…')];
  const query = el.hubq.value.trim().toLowerCase();
  const d = tasksData;
  const summary = h('div', { class: 'tasksum' },
    h('div', {}, h('b', {}, MB(d.total)), h('small', {}, 'занимает браузер')),
    h('div', {}, h('b', {}, MB(d.other)), h('small', {}, 'интерфейс и служебные процессы')),
    h('div', {}, h('b', {}, d.rows.filter((r) => r.state === 'active' || r.state === 'loaded' || r.state === 'sleeping').length + ' из ' + d.rows.length),
      h('small', {}, 'вкладок в памяти')),
    d.onBattery && h('div', { class: 'battery' }, icon('bolt', 15), `От батареи: вкладки засыпают через ${d.sleepLimit} мин`));
  const rows = d.rows
    .filter((r) => !query || (r.title + r.url).toLowerCase().includes(query))
    .map((r, index) => h('div', { class: 'row task', style: `--i:${index}`, onclick: () => { send('activate', { id: r.id }); closeHub(); } },
      r.state === 'start' ? h('span', { class: 'fav' }, icon('search', 14)) : favicon(r.url, false, r.favicon),
      h('span', { class: 't' }, r.title || (r.state === 'start' ? 'Новая вкладка' : prettyUrl(r.url))),
      h('span', { class: `state s-${r.state}` }, TASK_STATES[r.state]),
      r.eco && h('span', { class: 'state s-eco', title: 'Режим эффективности Windows: процесс получает меньше ресурсов' }, icon('leaf', 12), 'эко'),
      h('span', { class: 'mem' }, r.memory ? MB(r.memory) + (r.shared ? '*' : '') : '—'),
      h('span', { class: 'acts' }, (r.state === 'loaded' || r.state === 'sleeping')
        ? actionButton('moon', 'Выгрузить из памяти', () => send('unload_tab', { id: r.id }))
        : h('i', { class: 'spacer' }))));
  const shared = d.rows.some((r) => r.shared);
  return [summary, ...rows, shared && h('div', { class: 'tasknote' }, '* общий процесс с другой вкладкой того же сайта')];
}

function renderHubList(animate) {
  if (!hubSection) return;
  applyInk(); // после отрисовки: строки могли смениться
  if (hubSection === 'tasks') {
    const key = 'tasks|' + el.hubq.value + '|' + JSON.stringify(tasksData);
    if (key === hubKey) return;
    hubKey = key;
    el.hublist.classList.toggle('stagger', animate);
    el.hublist.replaceChildren(...taskRows().filter(Boolean));
    return;
  }
  if (hubSection === 'settings') {
    // вход и выход из аккаунта меняют сам вид раздела, а не только значения
    const key = 'settings|' + settingsCat + '|' + el.hubq.value + '|' + ((S.account || {}).on ? 'on' : 'off');
    if (hubKey === key) {
      settingsUpdaters.forEach((update) => update());
      return;
    }
    hubKey = key;
    el.hublist.classList.toggle('stagger', animate);
    el.hublist.replaceChildren(...settingsPage());
    el.hublist.scrollTop = 0;
    return;
  }
  // Без изменений в данных список не трогаем — иначе анимации дёргались бы на каждое обновление.
  const data = hubSection === 'history' ? historyItems : hubSection === 'bookmarks' ? S.bookmarks : S.downloads;
  const key = hubSection + '|' + el.hubq.value + '|' + JSON.stringify(data);
  if (key === hubKey) return;
  hubKey = key;

  const rows =
    hubSection === 'history' ? historyRows()
    : hubSection === 'bookmarks' ? bookmarkRows()
    : downloadRows();
  el.hublist.classList.toggle('stagger', animate);
  el.hublist.replaceChildren(...(rows.length ? rows : [emptyState(hubSection)]));
  if (animate) el.hublist.scrollTop = 0;
}

let searchTimer = 0;
el.hubq.addEventListener('input', () => {
  if (hubSection === 'history') {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => send('history', { q: el.hubq.value }), 140);
  } else {
    renderHubList(true);
  }
});

// Очистка журнала подтверждается вторым нажатием.
let armed = false;
function resetHubAction() {
  armed = false;
  el.hubaction.classList.remove('danger');
}
el.hubaction.addEventListener('click', () => {
  if (hubSection === 'downloads') return send('downloads_clear');
  if (hubSection === 'tasks') return send('unload_background');
  if (hubSection !== 'history') return;
  if (!armed) {
    armed = true;
    el.hubaction.classList.add('danger');
    el.hubaction.textContent = 'Точно очистить?';
    setTimeout(() => {
      if (!armed) return;
      resetHubAction();
      if (hubSection) el.hubaction.textContent = SECTIONS[hubSection].action;
    }, 3000);
  } else {
    resetHubAction();
    el.hubaction.textContent = SECTIONS.history.action;
    send('history_clear');
  }
});

for (const button of document.querySelectorAll('#hubnav button')) {
  button.addEventListener('click', () => {
    if (hubSection !== button.dataset.sec) openHub(button.dataset.sec);
  });
}
$('#hubclose').addEventListener('click', () => closeHub());
$('#scrim').addEventListener('mousedown', () => closeHub());

// ---------- клавиатура ----------

document.addEventListener('keydown', (event) => {
  if (menuKind) {
    if (event.key === 'Escape') { closeMenu(); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      menuSel = (menuSel + step + menuItems.length) % menuItems.length;
      menuItems.forEach((node, i) => node.classList.toggle('sel', i === menuSel));
      menuItems[menuSel]?.scrollIntoView({ block: 'nearest' });
      return;
    }
    if (event.key === 'Enter' && menuSel >= 0) { menuItems[menuSel].click(); return; }
  }
  if (event.key !== 'Escape') return;
  if (engineMenu.classList.contains('open')) closeEngineMenu();
  else if (finding) closeFind();
  else if (hubSection) closeHub();
  else if (activeTab()?.loading) send('stop');
});
window.addEventListener('contextmenu', (event) => {
  const input = event.target.closest('input[type=text], textarea');
  if (!input) return;
  event.preventDefault();
  event.stopPropagation();
  // showMenu('input') намеренно оставляет библиотеку/параметры под меню.
  if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
    openInputMenu(input, event.clientX, event.clientY);
  }
});

// ---------- вызовы из Rust ----------

window.ui = {
  setState,
  downloadStarted: animateDownloadStart,
  downloadProgress,
  blockedProgress,
  pluginPreview: showPluginPreview,
  pluginPreviewClosed: () => { pluginPreviewNode?.remove(); pluginPreviewNode = null; },
  widgetData,
  mobileQr: (info) => { mobileQrInfo = info; settingsUpdaters.forEach((update) => update()); },
  setSuggestions,
  setNetSuggestions,
  setFix,
  setHistory,
  setBackdrop,
  overlayReady,
  overlayVisible,
  closeOverlays,
  focusUrl,
  openHub,
  openMenu: () => (menuKind === 'main' ? closeMenu() : openMainMenu()),
  openAllTabs: () => (menuKind === 'alltabs' ? closeMenu() : openAllTabs()),
  openFind,
  closeFind: () => closeFind(false),
  setFind,
  zoomChanged: refreshMainMenu,
  dataCleared: () => toast('Данные сайтов удалены'),
  wallpaperAdjustment,
  toast,
  passwordOffer,
  updateReady,
  groupCreated,
  pageScroll,
  iconsUpdated: () => { iconsVersion++; tilesKey = null; renderStart(); },
  accountError,
  setPair,
  extPopupBox,
  extensionInstalled: (name) => toast(`Расширение «${name}» установлено — оно в меню «пазла» на панели`),
  passwordRevealed,
  passwordsImported: (count) => toast(count ? `Перенесено паролей: ${count}. Не забудьте удалить CSV-файл` : 'Новых паролей в файле не нашлось'),
  passwordsExported: (ok, message) => toast(message),
  pasteText,
  showSiteInfo,
  showTasks,
  proxyInvalid: () => { if (proxyTesting) proxyTesting({ ok: false }); toast('Проверьте адрес и порт прокси'); },
  proxyResult,
  cookiesCleared: (count) => { closeMenu(); toast(`Удалено файлов cookie: ${count}`); },
  imported: (count) => toast(count ? `Перенесено в избранное: ${count}` : 'Новых сайтов для избранного не нашлось'),
};


// ---------- пароли ----------
// Интерфейс знает только сайт и логин. Сам пароль приходит сюда лишь после Windows Hello
// (показать/скопировать), а подставляет его в страницу Rust — по щелчку здесь.

const pwkey = $('#pwkey');
let pwOffer = null;

function renderPasswordKey() {
  const here = S.pwHere || [];
  const show = !!pwOffer || here.length > 0;
  pwkey.classList.toggle('show', show);
  pwkey.classList.toggle('offer', !!pwOffer);
  pwkey.title = pwOffer ? 'Сохранить пароль' : 'Войти с сохранённым паролем';
}

function placeAtKey() {
  const anchor = pwkey.getBoundingClientRect();
  el.menu.style.left = Math.max(8, Math.min(anchor.right - 330, innerWidth - 340)) + 'px';
  el.menu.style.top = anchor.bottom + 10 + 'px';
  el.menu.style.transformOrigin = 'top right';
}

function showPasswordOffer() {
  if (!pwOffer) return;
  const offer = pwOffer;
  const nodes = [
    h('div', { class: 'pw-head' },
      h('span', { class: 'pw-badge' }, icon('key', 20)),
      h('div', {},
        h('b', {}, offer.update ? 'Обновить пароль?' : 'Сохранить пароль?'),
        h('small', {}, offer.site))),
    h('div', { class: 'pw-fields' },
      h('div', { class: 'pw-field' }, h('span', {}, 'Логин'), h('b', {}, offer.username || 'без логина')),
      h('div', { class: 'pw-field' }, h('span', {}, 'Пароль'), h('b', {}, '••••••••••'))),
    h('div', { class: 'pw-note' }, icon('lock', 13), 'Шифруется Windows: прочитать сможет только ваша учётная запись'),
    h('div', { class: 'pw-acts' },
      h('button', { class: 'text-btn', onclick: () => { send('pw_never'); pwOffer = null; closeMenu(); renderPasswordKey(); } }, 'Никогда для сайта'),
      h('button', { class: 'text-btn outline', onclick: () => { send('pw_dismiss'); pwOffer = null; closeMenu(); renderPasswordKey(); } }, 'Не сейчас'),
      h('button', { class: 'text-btn primary', onclick: () => { send('pw_save'); pwOffer = null; closeMenu(); renderPasswordKey(); } }, 'Сохранить')),
  ];
  showMenu('pwsave', nodes, placeAtKey);
}

function showPasswordPicker() {
  const here = S.pwHere || [];
  const nodes = [
    h('div', { class: 'menu-title' }, 'Войти как'),
    ...here.map(([index, username]) => item({
      icon: 'key', label: username || 'без логина', onClick: () => send('pw_fill', { index }),
    })),
    sep(),
    item({ icon: 'gear', label: 'Управление паролями', onClick: () => { settingsCat = 'privacy'; openHub('settings'); } }),
  ];
  showMenu('pwpick', nodes, placeAtKey);
}

$('#translatebtn').addEventListener('click', () => send('translate'));
function pageTranslated() {
  const tab = activeTab();
  return !!tab && (!!tab.translated || /\.translate\.goog\//.test(tab.url || ''));
}
$('#pipbtn').addEventListener('click', () => send('pip'));

// ---------- усилитель звука ----------

function siteBoost(tab) {
  const host = hostOf(tab?.url || '').replace(/^www\./, '');
  return (S.settings.siteBoost || {})[host] ?? 100;
}

let boostTimer = 0;
$('#boostbtn').addEventListener('click', () => {
  if (menuKind === 'boost') return closeMenu();
  const tab = activeTab();
  let level = siteBoost(tab);
  const value = h('div', { class: 'boost-value' });
  const range = h('input', { type: 'range', min: 0, max: 600, step: 10, class: 'range boost-range' });
  const show = () => {
    value.textContent = level + ' %';
    value.classList.toggle('loud', level > 100);
    range.value = level;
    range.style.setProperty('--fill', (level / 6) + '%');
  };
  const pick = (v, now) => {
    level = Math.max(0, Math.min(600, Math.round(v / 10) * 10));
    show();
    clearTimeout(boostTimer);
    // ползунок — плавно, но без лишних сообщений на каждый пиксель
    boostTimer = setTimeout(() => send('boost', { level }), now ? 0 : 60);
  };
  range.addEventListener('input', () => pick(Number(range.value)));
  show();
  showMenu('boost', [
    h('div', { class: 'menu-title' }, 'Усиление звука · ' + hostOf(tab.url).replace(/^www\./, '')),
    h('div', { class: 'boost-box' }, value, range,
      h('div', { class: 'boost-presets' }, ...[100, 200, 300, 400, 600].map((v) =>
        h('button', { class: 'text-btn outline', onclick: () => pick(v, true) }, v + '%')))),
  ], (rect) => {
    const anchor = $('#boostbtn').getBoundingClientRect();
    el.menu.style.top = anchor.bottom + 10 + 'px';
    el.menu.style.left = Math.max(8, Math.min(anchor.right, innerWidth - 8) - rect.width) + 'px';
    el.menu.style.transformOrigin = 'top right';
  });
});

pwkey.addEventListener('click', () => {
  if (menuKind === 'pwsave' || menuKind === 'pwpick') return closeMenu();
  if (pwOffer) showPasswordOffer();
  else showPasswordPicker();
});

function passwordOffer(offer) {
  pwOffer = offer;
  renderPasswordKey();
  showPasswordOffer();
}

// показанные пароли: номер → текст; через 20 секунд снова скрываются
const revealed = new Map();
function passwordRevealed({ index, password, copy }) {
  if (copy) {
    navigator.clipboard.writeText(password).then(() => toast('Пароль скопирован'), () => toast('Не удалось скопировать'));
    return;
  }
  revealed.set(index, password);
  settingsUpdaters.forEach((update) => update());
  setTimeout(() => { revealed.delete(index); settingsUpdaters.forEach((update) => update()); }, 20000);
}

function passwordsCard() {
  const query = h('input', { type: 'text', class: 'field', placeholder: 'Найти сайт или логин', spellcheck: 'false' });
  const list = h('div', { class: 'pw-list' });
  const never = h('div', { class: 'pw-never' });
  const draw = () => {
    const q = query.value.trim().toLowerCase();
    const rows = (S.logins || []).map((login, index) => ({ ...login, index }))
      .filter((l) => !q || l.site.includes(q) || l.username.toLowerCase().includes(q))
      .sort((a, b) => a.site.localeCompare(b.site));
    list.replaceChildren(...(rows.length ? rows.map((l) => h('div', { class: 'pw-row' },
      h('span', { class: 'pw-fav' }, l.site.replace(/^www\./, '').charAt(0).toUpperCase()),
      h('div', { class: 'pw-who' }, h('b', {}, l.site),
        h('small', {}, (l.username || 'без логина') + (l.used ? ` · подставляли ${timeAgo(l.used)}` : ''))),
      healthBadge(l.index),
      h('code', { class: 'pw-secret' + (revealed.has(l.index) ? ' open' : '') }, revealed.get(l.index) ?? '••••••••••'),
      actionButton(revealed.has(l.index) ? 'eyeoff' : 'eye', revealed.has(l.index) ? 'Скрыть' : 'Показать (Windows Hello)', () => {
        if (revealed.has(l.index)) { revealed.delete(l.index); draw(); } else send('pw_reveal', { index: l.index });
      }),
      actionButton('copy', 'Скопировать пароль (Windows Hello)', () => send('pw_reveal', { index: l.index, copy: true })),
      actionButton('trash', 'Удалить', () => send('pw_delete', { index: l.index }))))
      : [h('div', { class: 'pw-empty' }, (S.logins || []).length ? 'Ничего не найдено' : 'Сохранённых паролей пока нет')]));
    const blocked = S.pwNever || [];
    never.replaceChildren(...(blocked.length ? [h('small', {}, 'Не предлагать для: '), ...blocked.map(([origin, site]) =>
      h('span', { class: 'pw-chip' }, site, h('button', { title: 'Снова предлагать', onclick: () => send('pw_unblock', { origin }) }, '×')))] : []));
  };
  query.addEventListener('input', draw);
  settingsUpdaters.push(() => {
    const key = JSON.stringify([S.logins, S.pwHealth, [...revealed]]);
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    draw();
  });
  return h('div', { class: 'card' }, h('h2', {}, 'Пароли'),
    setting('Предлагать сохранять пароли', 'Пароли шифруются Windows (DPAPI) и хранятся только на этом компьютере. На сайт подставляются по щелчку на ключ в адресной строке и только по HTTPS',
      toggle(() => S.settings.passwords, (value) => set('passwords', value))),
    setting('Проверить пароли', () => S.pwChecking
        ? 'Проверяю… Наружу уходят только первые 5 знаков отпечатка пароля, сам пароль никуда не отправляется'
        : 'Ищет пароли в известных утечках (Have I Been Pwned), а ещё повторы и слишком простые пароли',
      (() => {
        const b = h('button', { class: 'text-btn outline', onclick: () => send('pw_check') }, 'Проверить');
        settingsUpdaters.push(() => { b.disabled = !!S.pwChecking || !(S.logins || []).length; });
        return b;
      })()),
    setting('Перенести из другого браузера', 'В Chrome, Edge или Firefox выгрузите пароли в CSV-файл и выберите его здесь. Свой список можно выгрузить тем же форматом — после переноса удалите файл: в нём пароли открытым текстом',
      h('button', { class: 'text-btn outline', onclick: () => send('pw_import') }, 'Импорт из CSV'),
      (() => {
        const b = h('button', { class: 'text-btn outline', onclick: () => send('pw_export') }, 'Экспорт в CSV');
        settingsUpdaters.push(() => { b.disabled = !(S.logins || []).length; });
        return b;
      })()),
    h('div', { class: 'set pw-search' }, h('div', { class: 'label' }, 'Сохранённые пароли',
      h('small', {}, 'Посмотреть или скопировать пароль можно после Windows Hello — ПИН-кода, отпечатка или лица')), query),
    list, never);
}


// ---------- расширения ----------
// WebView2 не рисует кнопки расширений, поэтому у браузера своя: «пазл» на панели.
// Окошко расширения — отдельный webview, который Rust ставит под кнопкой.

const extbtn = $('#extbtn');
const STORE_URL = 'https://chromewebstore.google.com/category/extensions?hl=ru';

function extIcon(ext, size = 18) {
  if (!ext.icon) return h('span', { class: 'exticon none' }, icon('puzzle', size - 2));
  return h('img', { class: 'exticon', src: `http://rb.localhost/exticon/${ext.id}`, width: size, height: size, alt: '' });
}

function renderExtButton() {
  extbtn.classList.toggle('show', (S.extensions || []).length > 0);
}

function openExtPopup(ext) {
  if (!ext.popup) {
    if (ext.options) send('ext_options', { id: ext.id });
    return;
  }
  const box = h('div', { class: 'extframe' });
  showMenu('ext', [box], () => {
    const anchor = extbtn.getBoundingClientRect();
    const right = Math.min(innerWidth - 8, anchor.right + 6);
    const top = anchor.bottom + 8;
    el.menu.classList.add('extbox');
    Object.assign(el.menu.style, { left: right - 360 + 'px', top: top + 'px', width: '360px', height: '120px' });
    send('ext_popup', { id: ext.id, right, top });
  });
}

function extPopupBox(r) {
  if (menuKind !== 'ext') return;
  Object.assign(el.menu.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
}

function showExtMenu() {
  const list = S.extensions || [];
  const nodes = [
    h('div', { class: 'menu-title' }, 'Расширения'),
    ...list.map((ext) => {
      const node = h('button', { class: 'mi ext-mi' + (ext.enabled ? '' : ' off'), disabled: !ext.enabled },
        h('span', { class: 'ic' }, extIcon(ext, 18)),
        h('span', { class: 'lbl' }, ext.name),
        !ext.popup && ext.options ? h('span', { class: 'kb' }, 'настройки') : null);
      node.addEventListener('click', () => {
        if (ext.popup) { closeMenu(); setTimeout(() => openExtPopup(ext), 140); }
        else { closeMenu(); if (ext.options) send('ext_options', { id: ext.id }); }
      });
      return node;
    }),
    sep(),
    item({ icon: 'open', label: 'Chrome Web Store', onClick: () => send('open', { url: STORE_URL, newTab: true }) }),
    item({ icon: 'gear', label: 'Управление расширениями', onClick: () => { settingsCat = 'ext'; openHub('settings'); } }),
  ];
  showMenu('extlist', nodes, () => {
    const anchor = extbtn.getBoundingClientRect();
    el.menu.style.left = Math.max(8, Math.min(anchor.right - 300, innerWidth - 310)) + 'px';
    el.menu.style.top = anchor.bottom + 10 + 'px';
    el.menu.style.transformOrigin = 'top right';
  });
}

extbtn.addEventListener('click', () => {
  if (menuKind === 'extlist' || menuKind === 'ext') return closeMenu();
  showExtMenu();
});

let extScanned = false;
function extensionsCards() {
  if (!extScanned) { extScanned = true; send('ext_scan'); }
  const list = h('div', { class: 'ext-list' });
  const browsers = h('div', {});
  settingsUpdaters.push(() => {
    const exts = S.extensions || [];
    list.replaceChildren(...(exts.length ? exts.map((ext) => h('div', { class: 'ext-row' + (ext.enabled ? '' : ' off') },
      extIcon(ext, 32),
      h('div', { class: 'ext-who' }, h('b', {}, ext.name),
        h('small', {}, [ext.version && `версия ${ext.version}`, ext.source].filter(Boolean).join(' · '))),
      ext.options && h('button', { class: 'text-btn outline', onclick: () => { send('ext_options', { id: ext.id }); closeHub(); } }, 'Настройки'),
      ext.builtin
        ? h('small', { class: 'ext-note' }, 'вкл./выкл. — «Блокировка рекламы»')
        : h('label', { class: 'switch' },
          (() => { const i = h('input', { type: 'checkbox' }); i.checked = ext.enabled; i.addEventListener('change', () => send('ext_enable', { id: ext.id, on: i.checked })); return i; })(),
          h('i')),
      !ext.builtin && actionButton('trash', 'Удалить', () => send('ext_remove', { id: ext.id }))))
      : [h('div', { class: 'pw-empty' }, 'Расширений пока нет')]));
    const found = S.extBrowsers || [];
    browsers.replaceChildren(...(found.length
      ? found.map(([name, count]) => setting(name,
        count ? `Можно перенести: ${count}` : 'Всё уже перенесено или переносить нечего',
        h('button', { class: 'text-btn ' + (count ? 'primary' : 'outline'), disabled: !count, onclick: () => send('ext_import', { browser: name }) }, 'Перенести')))
      : [h('div', { class: 'pw-empty' }, 'Других браузеров с расширениями не нашлось')]));
  });
  return [
    h('div', { class: 'card' }, h('h2', {}, 'Установленные расширения'), list),
    h('div', { class: 'card' }, h('h2', {}, 'Добавить'),
      setting('Chrome Web Store', 'Откройте страницу расширения в магазине и нажмите «Установить в Alloy» внизу справа. Пакет проверяется по подписи магазина',
        h('button', { class: 'text-btn primary', onclick: () => { send('open', { url: STORE_URL, newTab: true }); closeHub(); } }, 'Открыть магазин')),
      h('div', { class: 'ext-warn' }, icon('alert', 14),
        'Поддерживаются расширения нового формата (Manifest V3), старые (MV2) не устанавливаются')),
    h('div', { class: 'card' }, h('h2', {}, 'Перенести из другого браузера'),
      h('div', { class: 'ext-hint' }, 'Копируются сами расширения. Их настройки и вход остаются в том браузере'),
      browsers),
  ];
}


// ---------- аккаунт ----------

let accountErrorText = '';
let pairInfo = null; // { code, svg } — код связки и его QR

function accountError(text) {
  accountErrorText = text;
  settingsUpdaters.forEach((update) => update());
  toast(text);
}

function setPair(info) {
  pairInfo = info;
  settingsUpdaters.forEach((update) => update());
}

function timeAgo(seconds) {
  if (!seconds) return 'ещё не было';
  const diff = Math.max(0, Date.now() / 1000 - seconds);
  if (diff < 60) return 'только что';
  if (diff < 3600) return `${Math.round(diff / 60)} мин назад`;
  if (diff < 86400) return `${Math.round(diff / 3600)} ч назад`;
  return new Date(seconds * 1000).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
}

const SYNCED = [
  ['gear', 'Параметры, темы, цвета и обои'], ['star', 'Избранное'], ['clock', 'Журнал'],
  ['key', 'Пароли'], ['puzzle', 'Расширения'], ['zoom', 'Масштаб сайтов'], ['file', 'Заметки'],
];

// QR-код: навести камеру телефона — откроется страница загрузки Alloy для Android
let mobileQrInfo = null; // { url, svg } — присылает Rust
function mobileCard() {
  const qr = h('div', { class: 'sync-qr' });
  const open = h('button', { class: 'text-btn outline', onclick: () => mobileQrInfo && send('open', { url: mobileQrInfo.url }) }, 'Открыть страницу');
  if (!mobileQrInfo) send('mobile_qr');
  settingsUpdaters.push(() => { if (mobileQrInfo && !qr.firstChild) qr.innerHTML = mobileQrInfo.svg; });
  return h('div', { class: 'card' }, h('h2', {}, 'Alloy на телефоне'),
    h('div', { class: 'mobile-qr' }, qr,
      h('div', {},
        h('b', {}, 'Отсканируйте камерой телефона'),
        h('p', {}, 'Откроется страница последней версии. Скачайте файл Alloy с окончанием .apk и установите его — Android спросит разрешение на установку из браузера.'),
        open)));
}

function accountCards() {
  const a = S.account || {};
  if (!a.on) {
    const code = h('input', { type: 'text', class: 'field', placeholder: 'RBSYNC1.…', spellcheck: 'false', autocomplete: 'off' });
    const error = h('div', { class: 'acc-error' });
    settingsUpdaters.push(() => {
      error.textContent = accountErrorText;
      error.style.display = accountErrorText ? '' : 'none';
    });
    return [
      h('div', { class: 'card' }, h('h2', {}, 'Синхронизация с телефоном и компьютерами'),
        h('div', { class: 'ext-hint acc-intro' },
          'Пароли, журнал, избранное и отправка вкладок — без аккаунтов и паролей. Телефон подключается один раз по QR-коду. Дома данные идут напрямую по Wi‑Fi за секунды, вне дома — через ваш диск WebDAV (Яндекс Диск, Nextcloud). Всё зашифровано ключом, который знают только ваши устройства'),
        h('div', { class: 'acc-synced' }, ...SYNCED.map(([name, text]) => h('span', {}, icon(name, 14), text))),
        h('div', { class: 'set' }, h('div', { class: 'label' }, 'Это первое устройство', h('small', {}, 'Создать связку и показать QR-код для телефона')),
          h('div', { class: 'controls' }, h('button', { class: 'text-btn primary', onclick: () => { accountErrorText = ''; send('sync_enable'); } }, 'Включить синхронизацию'))),
        h('div', { class: 'set' }, h('div', { class: 'label' }, 'Уже есть на другом компьютере', h('small', {}, 'Вставьте код связки: там Параметры → Синхронизация → «Скопировать код»')),
          h('div', { class: 'controls' }, code,
            h('button', { class: 'text-btn outline', onclick: () => { accountErrorText = ''; send('sync_join', { code: code.value }); } }, 'Подключить'))),
        error),
    ];
  }
  // ---- синхронизация включена ----
  if (!pairInfo) send('sync_pair');
  const status = h('small', {});
  const error = h('div', { class: 'acc-error' });
  const peers = h('div', { class: 'sync-peers' });
  const qr = h('div', { class: 'sync-qr' });
  const codeText = h('code', { class: 'sync-code' });
  settingsUpdaters.push(() => {
    const acc = S.account || {};
    status.textContent = `${acc.device || 'Этот компьютер'} · синхронизация: ${timeAgo(acc.synced)}`;
    const text = acc.error ? `Ошибка: ${acc.error}` : accountErrorText;
    error.textContent = text;
    error.style.display = text ? '' : 'none';
    const list = acc.peers || [];
    const key = JSON.stringify(list.map((p) => [p.name, Math.round((Date.now() / 1000 - p.seen) / 60)]));
    if (peers.dataset.key !== key) {
      peers.dataset.key = key;
      peers.replaceChildren(...(list.length
        ? list.map((p) => h('div', { class: 'sync-peer' }, icon('phone', 16),
          h('b', {}, p.name), h('small', {}, Date.now() / 1000 - p.seen < 120 ? 'на связи по Wi‑Fi' : `по Wi‑Fi ${timeAgo(p.seen)}`)))
        : [h('small', { class: 'sync-none' }, 'Телефон ещё не подключали')]));
    }
    if (pairInfo && qr.dataset.code !== pairInfo.code) {
      qr.dataset.code = pairInfo.code;
      qr.innerHTML = pairInfo.svg;
      codeText.textContent = pairInfo.code.slice(0, 28) + '…';
    }
  });
  const copyCode = () => {
    if (!pairInfo) return;
    navigator.clipboard.writeText(pairInfo.code).then(() => toast('Код связки скопирован — не пересылайте его посторонним'));
  };
  return [
    h('div', { class: 'card' },
      h('div', { class: 'acc-head' },
        h('span', { class: 'acc-avatar' }, icon('sync', 22)),
        h('div', { class: 'acc-who' }, h('b', {}, 'Синхронизация включена'), status),
        h('button', { class: 'text-btn primary', onclick: () => send('account_sync') }, 'Синхронизировать'),
        confirmButton('Выключить', 'Точно выключить?', () => { pairInfo = null; send('account_logout'); })),
      error,
      h('div', { class: 'acc-synced' }, ...SYNCED.map(([name, text]) => h('span', {}, icon(name, 14), text)))),
    h('div', { class: 'card' }, h('h2', {}, 'Подключить телефон'),
      h('div', { class: 'sync-pair' }, qr,
        h('div', { class: 'sync-steps' },
          h('ol', {},
            h('li', {}, 'Откройте Alloy на телефоне'),
            h('li', {}, 'Меню → Синхронизация → «Сканировать QR-код»'),
            h('li', {}, 'Наведите камеру на этот код')),
          h('div', { class: 'ext-hint' }, 'Код — это ключ к вашим данным: не показывайте его посторонним. Другой компьютер подключается тем же кодом, вставленным в его параметры'),
          h('div', { class: 'sync-codebar' }, codeText,
            h('button', { class: 'text-btn outline', onclick: copyCode }, 'Скопировать код')),
          peers))),
    davCard(a),
  ];
}

function davCard(a) {
  const dav = a.webdav;
  if (dav) {
    const status = h('small', {});
    settingsUpdaters.push(() => {
      const d = (S.account || {}).webdav || {};
      status.textContent = `${d.user} · ${d.url} · ${timeAgo(d.synced)}`;
    });
    return h('div', { class: 'card' }, h('h2', {}, 'Через интернет: диск WebDAV'),
      h('div', { class: 'set' }, h('div', { class: 'label' }, 'Диск подключён', status),
        h('div', { class: 'controls' }, confirmButton('Отключить', 'Отключить диск?', () => send('sync_webdav_off')))),
      h('div', { class: 'ext-hint acc-note' }, 'Когда телефон не в домашней сети или компьютер выключен, данные идут через зашифрованный файл на диске. Новые телефоны получают доступ к диску прямо из QR-кода'));
  }
  const url = h('input', { type: 'text', class: 'field', value: 'https://webdav.yandex.ru', spellcheck: 'false' });
  const user = h('input', { type: 'text', class: 'field', placeholder: 'логин Яндекса', spellcheck: 'false', autocomplete: 'off' });
  const pass = h('input', { type: 'password', class: 'field', placeholder: 'пароль приложения', autocomplete: 'off' });
  const go = h('button', { class: 'text-btn primary', onclick: () => { accountErrorText = ''; send('sync_webdav', { url: url.value, user: user.value, pass: pass.value }); } }, 'Подключить');
  settingsUpdaters.push(() => {
    const busy = !!(S.account || {}).busy;
    go.textContent = busy ? 'Проверяю…' : 'Подключить';
    go.disabled = busy;
  });
  [url, user, pass].forEach((input) => input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go.click(); }));
  return h('div', { class: 'card' }, h('h2', {}, 'Через интернет: диск WebDAV'),
    h('div', { class: 'ext-hint acc-intro' },
      'Необязательно. Нужен, чтобы данные доходили, когда телефон не дома. Для Яндекс Диска создайте пароль приложения: id.yandex.ru → Безопасность → Пароли приложений → «Файлы»'),
    setting('Адрес', 'Яндекс Диск: https://webdav.yandex.ru', url),
    setting('Логин', '', user),
    setting('Пароль приложения', 'Хранится зашифрованным на этом компьютере', pass),
    h('div', { class: 'set' }, h('div', { class: 'label' }), h('div', { class: 'controls' }, go)));
}


// ---------- свои кнопки на панели ----------
// Кнопка открывает сайт одним нажатием, а если он уже открыт — переключает на его вкладку.

const MYBTN_PRESETS = [
  ['Яндекс Музыка', 'https://music.yandex.ru/'], ['VK Музыка', 'https://vk.com/audio'],
  ['YouTube Music', 'https://music.youtube.com/'], ['YouTube', 'https://www.youtube.com/'],
  ['Telegram', 'https://web.telegram.org/k/'], ['VK', 'https://vk.com/'], ['MAX', 'https://web.max.ru/'],
  ['ChatGPT', 'https://chatgpt.com/'], ['GigaChat', 'https://giga.chat/'], ['DeepSeek', 'https://chat.deepseek.com/'],
  ['Кинопоиск', 'https://www.kinopoisk.ru/'], ['Яндекс Почта', 'https://mail.yandex.ru/'],
  ['Gmail', 'https://mail.google.com/'], ['Переводчик', 'https://translate.yandex.ru/'],
];

let mybtnsKey = null;
function renderMyButtons() {
  const list = S.settings.buttons || [];
  const key = JSON.stringify(list);
  if (key === mybtnsKey) return;
  mybtnsKey = key;
  $('#mybtns').replaceChildren(...list.map((b, index) => {
    const button = h('button', { class: 'icon-btn mybtn', title: `${b.name} — ${hostOf(b.url)}` }, favicon(b.url, true));
    button.addEventListener('click', (event) => send('my_button', { url: b.url, newTab: event.ctrlKey }));
    button.addEventListener('auxclick', (event) => { if (event.button === 1) send('open', { url: b.url, newTab: true }); });
    button.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      showMenu('mybtn', [
        h('div', { class: 'menu-title' }, b.name),
        item({ icon: 'open', label: 'Открыть в новой вкладке', onClick: () => send('open', { url: b.url, newTab: true }) }),
        item({ icon: 'gear', label: 'Настроить кнопки', onClick: () => { settingsCat = 'layout'; openHub('settings'); } }),
        item({ icon: 'trash', label: 'Убрать кнопку', danger: true, onClick: () => setButtons(list.filter((_, i) => i !== index)) }),
      ], () => {
        const anchor = button.getBoundingClientRect();
        el.menu.style.left = Math.max(8, Math.min(anchor.left - 10, innerWidth - 280)) + 'px';
        el.menu.style.top = anchor.bottom + 10 + 'px';
      });
    });
    return button;
  }));
}

const setButtons = (list) => set('buttons', list);

function toolbarMenuCard() {
  const chips = (list, getHidden, onToggle) => h('div', { class: 'tm-chips' }, ...list.map(([key, name]) => {
    const chip = h('button', { class: 'tm-chip', onclick: () => onToggle(key, !getHidden().includes(key)) }, h('span', { class: 'tm-dot' }), name);
    settingsUpdaters.push(() => chip.classList.toggle('on', !getHidden().includes(key)));
    return chip;
  }));
  return h('div', { class: 'card' }, h('h2', {}, 'Панель инструментов и меню'),
    h('div', { class: 'ext-hint acc-intro' }, 'Нажмите, чтобы показать или спрятать. Кнопку на панели можно убрать и правым щелчком по ней'),
    h('div', { class: 'tm-head' }, 'Кнопки на панели'),
    chips(TOOLBAR_TOOLS, () => S.settings.hiddenTools || [], setToolHidden),
    h('div', { class: 'tm-head' }, 'Пункты меню «…»'),
    chips(MENU_ITEMS, () => S.settings.hiddenMenu || [], setMenuHidden));
}

function myButtonsCard() {
  const list = h('div', { class: 'mybtns-list' });
  const name = h('input', { type: 'text', class: 'field name', placeholder: 'Название', spellcheck: 'false' });
  const url = h('input', { type: 'text', class: 'field url', placeholder: 'music.yandex.ru', spellcheck: 'false' });
  const add = (title, address) => {
    let link = address.trim();
    if (!link) return toast('Укажите адрес сайта');
    if (!/^https?:\/\//i.test(link)) link = 'https://' + link;
    const buttons = S.settings.buttons || [];
    if (buttons.length >= 12) return toast('Не больше 12 кнопок');
    if (buttons.some((b) => b.url === link)) return toast('Такая кнопка уже есть');
    setButtons([...buttons, { name: title.trim() || hostOf(link), url: link }]);
    name.value = url.value = '';
  };
  url.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(name.value, url.value); });
  const move = (index, delta) => {
    const buttons = [...(S.settings.buttons || [])];
    const [b] = buttons.splice(index, 1);
    buttons.splice(Math.max(0, Math.min(buttons.length, index + delta)), 0, b);
    setButtons(buttons);
  };
  settingsUpdaters.push(() => {
    const buttons = S.settings.buttons || [];
    const key = JSON.stringify(buttons);
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    list.replaceChildren(...(buttons.length ? buttons.map((b, i) => h('div', { class: 'mybtn-row' },
      favicon(b.url, true),
      h('div', { class: 'ext-who' }, h('b', {}, b.name), h('small', {}, b.url)),
      i > 0 && actionButton('up', 'Левее', () => move(i, -1)),
      i < buttons.length - 1 && actionButton('down', 'Правее', () => move(i, 1)),
      actionButton('trash', 'Убрать', () => setButtons(buttons.filter((_, j) => j !== i)))))
      : [h('div', { class: 'pw-empty' }, 'Своих кнопок пока нет — выберите готовую или добавьте любой сайт')]));
  });
  const current = activeTab();
  return h('div', { class: 'card' }, h('h2', {}, 'Свои кнопки на панели'),
    h('div', { class: 'ext-hint acc-intro' }, 'Сайт одним нажатием. Если он уже открыт — кнопка переключит на его вкладку. Колёсико или Ctrl — в новой вкладке, правая кнопка — меню'),
    list,
    h('div', { class: 'mybtn-presets' }, ...MYBTN_PRESETS.map(([title, link]) =>
      h('button', { onclick: () => add(title, link) }, favicon(link, true), title))),
    h('div', { class: 'set mybtn-add' }, h('div', { class: 'label' }, 'Свой сайт', h('small', {}, 'Название и адрес')),
      h('div', { class: 'controls' }, name, url,
        current && current.url.startsWith('http') && h('button', { class: 'text-btn outline', onclick: () => add(current.title || '', current.url) }, 'Текущий сайт'),
        h('button', { class: 'text-btn primary', onclick: () => add(name.value, url.value) }, 'Добавить'))));
}

let pluginPreviewNode = null;
function showPluginPreview(plugin) {
  pluginPreviewNode?.remove();
  const sections = [];
  const iconPreview = () => {
    if (plugin.icon?.pixels?.length !== 16) return h('span', { class: 'plugin-preview-icon' }, 'Значок 16×16');
    const canvas = h('canvas', { class: 'plugin-preview-icon-canvas', width: '64', height: '64', 'aria-label': 'Предпросмотр значка' });
    const context = canvas.getContext('2d');
    plugin.icon.pixels.forEach((row, y) => [...row].forEach((pixel, x) => {
      if (pixel === '.') return;
      const color = plugin.icon.palette[parseInt(pixel, 16)];
      if (color) { context.fillStyle = color; context.fillRect(x * 4, y * 4, 4, 4); }
    }));
    return canvas;
  };
  if (plugin.theme) {
    const swatches = Object.entries(plugin.theme).filter(([, color]) => color).map(([name, color]) =>
      h('span', { class: 'plugin-swatch', title: `${name}: ${color}`, style: `--swatch:${color}` }, name));
    sections.push(h('section', {}, h('b', {}, 'Тема'), h('div', { class: 'plugin-preview-swatches' }, ...swatches)));
  }
  if (plugin.wallpaper) sections.push(h('section', {}, h('b', {}, 'Обои'),
    h('div', { class: 'plugin-preview-wall', style: `background:linear-gradient(${plugin.wallpaper.angle}deg, ${plugin.wallpaper.colors.join(',')})` }, plugin.wallpaper.name)));
  if (plugin.splash) sections.push(h('section', {}, h('b', {}, 'Заставка'),
    h('div', { class: 'plugin-preview-splash', style: `background:linear-gradient(135deg, ${plugin.splash.colors.join(',')})` },
      h('strong', {}, plugin.splash.title), plugin.splash.subtitle && h('span', {}, plugin.splash.subtitle))));
  if (plugin.widgets?.length) sections.push(h('section', {}, h('b', {}, `Виджеты · ${plugin.widgets.length}`),
    h('div', { class: 'plugin-preview-widgets' }, ...plugin.widgets.map((widget) =>
      h('article', {}, h('strong', {}, widget.title), h('span', {}, widget.text || (widget.url ? 'Открывает сайт по нажатию' : 'Текстовый виджет')), widget.wide && h('small', {}, 'широкий'))))));
  if (plugin.icon) sections.push(h('section', {}, h('b', {}, 'Значок окна'), iconPreview()));
  const replacing = (S.plugins || []).some((installed) => installed.id === plugin.id);
  const overlay = h('div', { class: 'plugin-preview-overlay', role: 'presentation' });
  const card = h('section', { class: 'plugin-preview-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Предпросмотр плагина' },
    h('button', { class: 'plugin-preview-close icon-btn', title: 'Отмена', onclick: () => send('plugin_cancel') }, icon('x', 18)),
    h('div', { class: 'plugin-preview-kicker' }, `ПАКЕТ · v${plugin.version || '1.0.0'}`),
    h('h2', {}, plugin.name),
    h('p', {}, plugin.description || 'Нет описания.'),
    h('div', { class: 'plugin-preview-id' }, `ID: ${plugin.id}`),
    sections.length ? h('div', { class: 'plugin-preview-sections' }, ...sections) : h('p', {}, 'Пакет не добавляет визуальных элементов.'),
    h('div', { class: 'plugin-preview-warning' }, replacing
      ? 'Пакет с этим ID уже установлен и будет заменён после подтверждения. Код не запускается, доступа к страницам или паролям нет.'
      : 'Это пакет данных, он не запускает код и не получает доступ к страницам или паролям.'),
    h('div', { class: 'plugin-preview-actions' },
      h('button', { class: 'text-btn outline', onclick: () => send('plugin_cancel') }, 'Отмена'),
      h('button', { class: 'text-btn primary', onclick: () => send('plugin_install') }, replacing ? 'Обновить' : 'Установить')));
  overlay.append(card);
  overlay.addEventListener('mousedown', (event) => { if (event.target === overlay) send('plugin_cancel'); });
  overlay.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.preventDefault(); send('plugin_cancel'); } });
  pluginPreviewNode = overlay;
  document.body.append(overlay);
  card.querySelector('.plugin-preview-actions .primary')?.focus();
}

function pluginsCard() {
  const plugins = S.plugins || [];
  const rows = plugins.length ? plugins.map((plugin) => {
    const enabled = toggle(() => !!(S.plugins || []).find((p) => p.id === plugin.id)?.enabled,
      (value) => send('plugin_toggle', { id: plugin.id, enabled: value }));
    return setting(plugin.name,
      `${plugin.description || 'Плагин без описания'} · v${plugin.version || '1.0.0'} · ${[
        plugin.theme && 'тема', plugin.icon && 'значок окна', plugin.wallpaper && 'обои', plugin.splash && 'заставка', plugin.widgets?.length && `виджеты: ${plugin.widgets.length}`,
      ].filter(Boolean).join(', ')}`,
      enabled,
      confirmButton('Удалить', 'Удалить плагин?', () => send('plugin_remove', { id: plugin.id })));
  }) : [h('div', { class: 'pw-empty' }, 'Плагины не установлены. Импортируйте JSON-пакет из папки или создайте свой по docs/plugin-api.md.')];
  return h('div', { class: 'card plugin-card' },
    h('h2', {}, 'Плагины и модификации'),
    h('p', { class: 'ext-hint' }, 'Пакеты могут добавлять темы, значок окна, градиентные обои, заставку и простые виджеты. Это только данные: плагины не запускают код и не читают страницы, пароли или файлы.'),
    h('div', { class: 'set' }, h('div', { class: 'label' }, 'Добавить модификацию', h('small', {}, 'Выберите JSON-файл плагина Alloy')),
      h('div', { class: 'controls' }, h('button', { class: 'text-btn primary', onclick: () => send('plugin_import') }, 'Импортировать'))),
    h('div', { class: 'plugin-list' }, ...rows));
}

function islandSettings() {
  const width = h('input', { type: 'range', min: 40, max: 100, step: 2, class: 'range' });
  const widthText = h('span', { class: 'rangeval' });
  width.addEventListener('input', () => { widthText.textContent = width.value + ' %'; set('island_width', Number(width.value)); });
  const round = h('input', { type: 'range', min: 0, max: 100, step: 5, class: 'range' });
  const roundText = h('span', { class: 'rangeval' });
  round.addEventListener('input', () => { roundText.textContent = round.value + ' %'; set('island_radius', Number(round.value)); });
  const rows = [
    setting('Ширина острова', 'Сколько окна занимает остров', width, widthText),
    setting('Скругление', '100 % — капсула, 0 % — почти прямоугольник', round, roundText),
    setting('Вкладки внутри острова', 'Одна строка: слева кнопки и адрес, справа вкладки — больше места для страниц',
      toggle(() => S.settings.islandTabs, (value) => set('island_tabs', value))),
  ];
  settingsUpdaters.push(() => {
    const island = S.settings.barStyle === 'island';
    rows.forEach((row) => { row.style.display = island ? '' : 'none'; });
    if (document.activeElement !== width) width.value = S.settings.islandWidth ?? 62;
    if (document.activeElement !== round) round.value = S.settings.islandRadius ?? 100;
    widthText.textContent = width.value + ' %';
    roundText.textContent = round.value + ' %';
  });
  return rows;
}


// ---------- автозаполнение адресов и карт ----------

const afbtn = $('#afbtn');
function renderAutofillButton() {
  const here = S.afHere;
  afbtn.classList.toggle('show', !!(here && (here.card || here.address)));
}
afbtn.addEventListener('click', () => {
  if (menuKind === 'autofill') return closeMenu();
  const here = S.afHere || {};
  const data = S.autofill || { addresses: [], cards: [] };
  const nodes = [];
  if (here.card) {
    nodes.push(h('div', { class: 'menu-title' }, 'Карта'));
    data.cards.forEach((c, index) => nodes.push(item({ icon: 'card', label: `${c.label} · ${c.expires}`, onClick: () => send('af_fill', { kind: 'card', index }) })));
    if (!data.cards.length) nodes.push(h('div', { class: 'pw-empty' }, 'Карт пока нет'));
  }
  if (here.address) {
    nodes.push(h('div', { class: 'menu-title' }, 'Адрес и контакты'));
    data.addresses.forEach((a, index) => nodes.push(item({ icon: 'home', label: a.label || 'Адрес', onClick: () => send('af_fill', { kind: 'address', index }) })));
    if (!data.addresses.length) nodes.push(h('div', { class: 'pw-empty' }, 'Адресов пока нет'));
  }
  nodes.push(sep(), item({ icon: 'gear', label: 'Адреса и карты…', onClick: () => { settingsCat = 'privacy'; openHub('settings'); } }));
  showMenu('autofill', nodes, () => {
    const anchor = afbtn.getBoundingClientRect();
    el.menu.style.left = Math.max(8, Math.min(anchor.right - 320, innerWidth - 330)) + 'px';
    el.menu.style.top = anchor.bottom + 10 + 'px';
  });
});

function autofillCard() {
  const list = h('div', { class: 'mybtns-list' });
  const f = (placeholder, cls = '') => h('input', { type: 'text', class: 'field ' + cls, placeholder, spellcheck: 'false' });
  const addr = { name: f('ФИО'), phone: f('Телефон'), email: f('Почта'), country: f('Страна'), city: f('Город'), street: f('Улица, дом, кв.'), zip: f('Индекс', 'port') };
  const card = { holder: f('Имя на карте'), number: f('Номер карты'), month: f('ММ', 'port'), year: f('ГГ', 'port') };
  card.number.inputMode = 'numeric';
  const addAddress = h('button', { class: 'text-btn primary', onclick: () => {
    const value = Object.fromEntries(Object.entries(addr).map(([k, i]) => [k, i.value.trim()]));
    if (!Object.values(value).some(Boolean)) return toast('Заполните хотя бы одно поле');
    send('af_save', { kind: 'address', value });
    Object.values(addr).forEach((i) => { i.value = ''; });
  } }, 'Сохранить адрес');
  const addCard = h('button', { class: 'text-btn primary', onclick: () => {
    const value = Object.fromEntries(Object.entries(card).map(([k, i]) => [k, i.value.trim()]));
    if (!value.number) return toast('Укажите номер карты');
    send('af_save', { kind: 'card', value });
    Object.values(card).forEach((i) => { i.value = ''; });
  } }, 'Сохранить карту');
  settingsUpdaters.push(() => {
    const data = S.autofill || { addresses: [], cards: [] };
    const key = JSON.stringify(data);
    if (list.dataset.key === key) return;
    list.dataset.key = key;
    const rows = [
      ...data.addresses.map((a, index) => h('div', { class: 'mybtn-row' },
        h('span', { class: 'pw-fav' }, icon('home', 16)),
        h('div', { class: 'ext-who' }, h('b', {}, a.label || 'Адрес'), h('small', {}, [a.address.phone, a.address.email].filter(Boolean).join(' · '))),
        actionButton('trash', 'Удалить', () => send('af_delete', { kind: 'address', index })))),
      ...data.cards.map((c, index) => h('div', { class: 'mybtn-row' },
        h('span', { class: 'pw-fav' }, icon('card', 16)),
        h('div', { class: 'ext-who' }, h('b', {}, c.label), h('small', {}, `${c.holder || ''} · до ${c.expires}`)),
        actionButton('trash', 'Удалить', () => send('af_delete', { kind: 'card', index })))),
    ];
    list.replaceChildren(...(rows.length ? rows : [h('div', { class: 'pw-empty' }, 'Сохранённых адресов и карт пока нет')]));
  });
  return h('div', { class: 'card' }, h('h2', {}, 'Адреса и карты'),
    h('div', { class: 'ext-hint acc-intro' }, 'Шифруются Windows и хранятся только у вас. На сайте нажмите значок карты в адресной строке — поля заполнятся сами. Карта подставляется после Windows Hello и только на защищённые (HTTPS) сайты. Код CVC не сохраняется никогда'),
    list,
    h('div', { class: 'set af-form' }, h('div', { class: 'label' }, 'Новый адрес'),
      h('div', { class: 'controls af-grid' }, ...Object.values(addr), addAddress)),
    h('div', { class: 'set af-form' }, h('div', { class: 'label' }, 'Новая карта'),
      h('div', { class: 'controls af-grid' }, card.holder, card.number, card.month, card.year, addCard)));
}

/** Отметка у пароля после проверки. */
function healthBadge(index) {
  const health = (S.pwHealth || [])[index];
  if (!health) return null;
  if (health.leaked > 0) return h('span', { class: 'pw-badge-bad', title: `Встречался в утечках ${health.leaked.toLocaleString('ru-RU')} раз` }, 'в утечке');
  if (health.reused) return h('span', { class: 'pw-badge-warn', title: 'Тот же пароль стоит на другом сайте' }, 'повторяется');
  if (health.weak) return h('span', { class: 'pw-badge-warn', title: 'Короткий или простой' }, 'простой');
  return h('span', { class: 'pw-badge-ok' }, 'надёжный');
}



// ---------- группы вкладок ----------

const GROUP_COLORS = {
  blue: '#3b82f6', purple: '#8b5cf6', pink: '#ec4899', red: '#ef4444',
  orange: '#f97316', yellow: '#eab308', green: '#22c55e', cyan: '#06b6d4', grey: '#8b8fa3',
};
const groupChips = new Map();
let lastGroupRenderState = '';
const groupOf = (gid) => (S.groups || []).find((g) => g.id === gid);

/** Метки групп перед первой вкладкой каждой группы и цветная полоска у вкладок. */
function renderGroups() {
  const groups = S.groups || [];
  const key = JSON.stringify([groups.map((g) => [g.id, g.name, g.color, g.collapsed]),
    S.tabs.map((tab) => [tab.id, tab.group]), S.active, S.split ? [S.split.left, S.split.right] : null]);
  if (key === lastGroupRenderState) return;
  lastGroupRenderState = key;
  const groupById = new Map(groups.map((group) => [group.id, group]));
  const firstTab = new Map(), counts = new Map();
  for (const tab of S.tabs) {
    if (!tab.group) continue;
    counts.set(tab.group, (counts.get(tab.group) || 0) + 1);
    if (!firstTab.has(tab.group)) firstTab.set(tab.group, tab);
  }
  for (const [gid, chip] of groupChips) {
    if (!groupById.has(gid)) { chip.remove(); groupChips.delete(gid); }
  }
  for (const tab of S.tabs) {
    const node = tabEls.get(tab.id);
    if (!node) continue;
    const group = groupById.get(tab.group);
    node.classList.toggle('grouped', !!group);
    node.classList.toggle('gcollapsed', !!group?.collapsed && tab.id !== S.active);
    if (group) node.style.setProperty('--gc', GROUP_COLORS[group.color] || group.color);
    else node.style.removeProperty('--gc');
    const split = S.split && (S.split.left === tab.id || S.split.right === tab.id);
    node.classList.toggle('in-split', !!split);
  }
  for (const group of groups) {
    const first = firstTab.get(group.id);
    if (!first) continue;
    let chip = groupChips.get(group.id);
    if (!chip) {
      chip = h('button', { class: 'gchip' });
      const gid = group.id;
      chip.addEventListener('pointerdown', (event) => startGroupDrag(event, gid, chip));
      chip.addEventListener('contextmenu', (event) => { event.preventDefault(); openGroupMenu(gid, chip); });
      groupChips.set(group.id, chip);
    }
    chip.style.setProperty('--gc', GROUP_COLORS[group.color] || group.color);
    chip.classList.toggle('collapsed', !!group.collapsed);
    const count = counts.get(group.id) || 0;
    chip.textContent = group.name || (group.collapsed ? String(count) : '');
    chip.classList.toggle('empty', !chip.textContent);
    chip.title = (group.name || 'Группа') + ` · вкладок: ${count}\nЩелчок — свернуть или развернуть, перетаскивание — переставить группу, правая кнопка — меню`;
    const firstNode = tabEls.get(first.id);
    if (firstNode && chip.nextSibling !== firstNode) el.tabs.insertBefore(chip, firstNode);
  }
}

function openGroupMenu(gid, anchor) {
  const group = groupOf(gid);
  if (!group) return;
  const name = h('input', { type: 'text', class: 'field gname', placeholder: 'Название группы', value: group.name, spellcheck: 'false' });
  name.addEventListener('keydown', (event) => {
    event.stopPropagation();
    if (event.key === 'Enter') { send('group_edit', { group: gid, name: name.value }); closeMenu(); }
  });
  name.addEventListener('change', () => send('group_edit', { group: gid, name: name.value }));
  const colors = h('div', { class: 'gcolors' }, ...Object.entries(GROUP_COLORS).map(([key, value]) =>
    h('button', { class: 'swatch' + (group.color === key ? ' on' : ''), style: `--c:${value}`, title: key,
      onclick: () => { send('group_edit', { group: gid, color: key, name: name.value }); closeMenu(); } })));
  const nodes = [
    h('div', { class: 'gedit' }, name, colors),
    sep(),
    item({ icon: group.collapsed ? 'down' : 'up', label: group.collapsed ? 'Развернуть' : 'Свернуть',
      onClick: () => send('group_edit', { group: gid, collapsed: !group.collapsed }) }),
    item({ icon: 'plus', label: 'Новая вкладка в группе', onClick: () => send('group_new_tab', { group: gid }) }),
    item({ icon: 'x', label: 'Разгруппировать', onClick: () => send('group_ungroup', { group: gid }) }),
    item({ icon: 'trash', label: 'Закрыть группу', danger: true, onClick: () => send('group_close', { group: gid }) }),
  ];
  showMenu('group', nodes, () => {
    const r = anchor.getBoundingClientRect();
    el.menu.style.left = Math.max(8, Math.min(r.left, innerWidth - 300)) + 'px';
    el.menu.style.top = r.bottom + 8 + 'px';
  });
  setTimeout(() => name.focus(), 60);
}

/** Пункты групп и разделённого экрана для меню вкладки. */
function tabMenuExtras(tab) {
  const items = [];
  const others = (S.groups || []).filter((g) => g.id !== tab.group);
  items.push(item({ icon: 'plus', label: 'Добавить в новую группу', onClick: () => send('group_new', { id: tab.id }) }));
  for (const g of others) {
    items.push(item({ icon: 'folder', label: `В группу «${g.name || 'без названия'}»`, onClick: () => send('group_add', { id: tab.id, group: g.id }) }));
  }
  if (tab.group) items.push(item({ icon: 'x', label: 'Убрать из группы', onClick: () => send('group_remove', { id: tab.id }) }));
  items.push(sep());
  const inSplit = S.split && (S.split.left === tab.id || S.split.right === tab.id);
  if (inSplit) {
    items.push(item({ icon: 'split', label: 'Поменять половины местами', onClick: () => send('split_swap') }));
    items.push(item({ icon: 'x', label: 'Убрать разделение экрана', onClick: () => send('unsplit') }));
  } else if (tab.id !== S.active && !tab.start) {
    items.push(item({ icon: 'split', label: 'Открыть рядом с текущей', onClick: () => send('split', { id: tab.id }) }));
  }
  return items;
}

let groupJustCreated = 0;
function groupCreated(gid) {
  groupJustCreated = gid;
}

// ---------- разделённый экран ----------

$('#splitbtn').addEventListener('click', () => {
  const inSplit = S.split && (S.split.left === S.active || S.split.right === S.active);
  send(inSplit ? 'unsplit' : 'split');
});
function renderSplitButton() {
  const inSplit = !!S.split && (S.split.left === S.active || S.split.right === S.active);
  $('#splitbtn').classList.toggle('on', inSplit);
  $('#splitbtn').title = inSplit ? 'Убрать разделение экрана' : 'Разделить экран: эта вкладка и предыдущая рядом';
}


// ---------- установка и обновления ----------

function installCard() {
  const status = h('small', {});
  const installBtn = h('button', { class: 'text-btn primary', onclick: () => send('install') }, 'Установить в систему');
  const ready = h('div', { class: 'upd-ready' }, icon('check', 16), h('span', {}, 'Новая версия уже установлена — перезапустите браузер, вкладки вернутся'),
    h('button', { class: 'text-btn primary', onclick: () => send('restart_update') }, 'Перезапустить'));
  const source = h('small', {});
  const github = h('button', { class: 'text-btn outline', onclick: () => send('update_source_github') }, 'Брать с GitHub');
  settingsUpdaters.push(() => {
    const i = S.install || {};
    status.textContent = i.isInstalledCopy
      ? `Установлен в ${i.dir} · версия ${i.version}`
      : i.installed ? `Есть установленная копия в ${i.dir}, а эта запущена из ${i.exe}` : `Запущен из ${i.exe} · версия ${i.version}`;
    installBtn.style.display = i.isInstalledCopy ? 'none' : '';
    installBtn.textContent = i.installed ? 'Обновить установленную копию' : 'Установить в систему';
    ready.style.display = i.updateReady ? '' : 'none';
    source.textContent = S.settings.updateSource ? `Новые сборки берутся из ${S.settings.updateSource}` : 'Новые версии приходят с GitHub (darki234/rust-browser)';
    github.style.display = S.settings.updateSource ? '' : 'none';
  });
  return h('div', { class: 'card' }, h('h2', {}, 'Установка и обновления'),
    h('div', { class: 'set' }, h('div', { class: 'label' }, 'Alloy', status), h('div', { class: 'controls' }, installBtn)),
    ready,
    setting('Обновляться автоматически', 'Раз в час браузер проверяет источник и сам ставит новую версию — без закрытия, она начнёт работать со следующего запуска',
      toggle(() => S.settings.autoUpdate, (value) => set('auto_update', value))),
    h('div', { class: 'set' }, h('div', { class: 'label' }, 'Источник обновлений', source),
      h('div', { class: 'controls' },
        github,
        h('button', { class: 'text-btn outline', onclick: () => send('pick_update_source') }, 'Выбрать файл'),
        h('button', { class: 'text-btn outline', onclick: () => send('check_update') }, 'Проверить сейчас'))));
}

function updateReady() {
  toast('Новая версия установлена — перезапустите браузер, когда будет удобно');
}


// ---------- редактор сочетаний клавиш ----------

const KEY_ACTIONS = [
  ['new_tab', 'Новая вкладка', 'Ctrl+T'], ['close_tab', 'Закрыть вкладку', 'Ctrl+W'],
  ['reopen_tab', 'Вернуть закрытую вкладку', 'Ctrl+Shift+T'], ['new_window', 'Новое окно', 'Ctrl+N'],
  ['inprivate', 'Окно InPrivate', 'Ctrl+Shift+N'], ['focus_url', 'Адресная строка', 'Ctrl+L, Alt+D, F6'],
  ['next_tab', 'Следующая вкладка', 'Ctrl+Tab'], ['prev_tab', 'Предыдущая вкладка', 'Ctrl+Shift+Tab'],
  ['reload', 'Обновить', 'Ctrl+R, F5'], ['back', 'Назад', 'Alt+←'], ['forward', 'Вперёд', 'Alt+→'],
  ['bookmark', 'В избранное', 'Ctrl+D'], ['bookmarks', 'Избранное', 'Ctrl+Shift+O'],
  ['history', 'Журнал', 'Ctrl+H'], ['downloads', 'Загрузки', 'Ctrl+J'], ['settings', 'Очистить данные', 'Ctrl+Shift+Del'],
  ['find', 'Найти на странице', 'Ctrl+F'], ['zoom_in', 'Крупнее', 'Ctrl+='], ['zoom_out', 'Мельче', 'Ctrl+−'],
  ['print', 'Печать', 'Ctrl+P'], ['fullscreen', 'Во весь экран', 'F11'], ['devtools', 'Инструменты разработчика', 'F12'],
  ['favbar', 'Панель избранного', 'Ctrl+Shift+B'], ['task_manager', 'Диспетчер вкладок', 'Shift+Esc'],
  ['panel', 'Боковая панель', 'Ctrl+Shift+E'], ['pip', 'Картинка в картинке', 'Alt+P'],
  ['compact', 'Компактный режим', 'Ctrl+Shift+K'], ['site_only', 'Только сайт', 'Ctrl+Shift+F'], ['split', 'Разделить экран', '—'],
  ['all_tabs', 'Все вкладки', 'Ctrl+Shift+A'],
  ['paste_go', 'Вставить и перейти', 'Ctrl+Shift+L'], ['menu', 'Меню', 'Alt+F'],
];
const KEY_NAMES = { 37: '←', 38: '↑', 39: '→', 40: '↓', 32: 'Пробел', 13: 'Enter', 9: 'Tab', 27: 'Esc', 46: 'Del', 8: 'Backspace',
  33: 'PageUp', 34: 'PageDown', 36: 'Home', 35: 'End', 45: 'Insert', 187: '=', 189: '−', 188: ',', 190: '.', 191: '/', 186: ';', 222: "'", 219: '[', 221: ']', 220: '\\', 192: '`' };
let recordingAction = null;

function comboLabel(event) {
  const key = event.keyCode;
  const name = KEY_NAMES[key] || (key >= 112 && key <= 123 ? 'F' + (key - 111) : (key >= 48 && key <= 90 ? String.fromCharCode(key) : event.key.toUpperCase()));
  return [event.ctrlKey && 'Ctrl', event.shiftKey && 'Shift', event.altKey && 'Alt', name].filter(Boolean).join('+');
}

function stopRecording() {
  recordingAction = null;
  send('keys_record', { on: false });
  removeEventListener('keydown', recordKey, true);
  settingsUpdaters.forEach((u) => u());
}

function recordKey(event) {
  event.preventDefault();
  event.stopPropagation();
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return;
  if (event.key === 'Escape' && !event.ctrlKey && !event.altKey && !event.shiftKey) return stopRecording();
  const isF = event.keyCode >= 112 && event.keyCode <= 123;
  if (!event.ctrlKey && !event.altKey && !isF) {
    toast('Добавьте Ctrl или Alt — одиночные клавиши нужны сайтам');
    return;
  }
  const mods = (event.ctrlKey ? 1 : 0) | (event.shiftKey ? 2 : 0) | (event.altKey ? 4 : 0);
  const label = comboLabel(event);
  const list = (S.settings.shortcuts || []).filter((s) => s.action !== recordingAction);
  const taken = list.find((s) => s.key === event.keyCode && s.mods === mods)
    || KEY_ACTIONS.find(([id, , def]) => id !== recordingAction && !list.some((s) => s.action === id) && def.split(', ').includes(label));
  if (taken) {
    const name = KEY_ACTIONS.find(([id]) => id === (taken.action || taken[0]))?.[1];
    toast(`${label} уже занято: «${name}». Сначала поменяйте его там`);
    return;
  }
  set('shortcuts', [...list, { action: recordingAction, key: event.keyCode, mods, label }]);
  stopRecording();
}

function keysCards() {
  const rows = KEY_ACTIONS.map(([id, name, def]) => {
    // подпись сразу — по ней ищет поиск в параметрах
    const kbd = h('kbd', {}, (S.settings.shortcuts || []).find((s) => s.action === id)?.label || def);
    const change = h('button', { class: 'text-btn outline', onclick: () => {
      if (recordingAction) stopRecording();
      recordingAction = id;
      send('keys_record', { on: true });
      addEventListener('keydown', recordKey, true);
      settingsUpdaters.forEach((u) => u());
    } }, 'Изменить');
    const reset = h('button', { class: 'text-btn', onclick: () => set('shortcuts', (S.settings.shortcuts || []).filter((s) => s.action !== id)) }, 'Сбросить');
    settingsUpdaters.push(() => {
      const custom = (S.settings.shortcuts || []).find((s) => s.action === id);
      const recording = recordingAction === id;
      kbd.textContent = recording ? 'Нажмите сочетание… (Esc — отмена)' : custom ? custom.label : def;
      kbd.classList.toggle('rec', recording);
      kbd.classList.toggle('custom', !!custom && !recording);
      reset.style.display = custom ? '' : 'none';
    });
    return h('div', { class: 'set keyrow' }, h('div', { class: 'label' }, name), h('div', { class: 'controls' }, kbd, reset, change));
  });
  return [
    h('div', { class: 'card' }, h('h2', {}, 'Сочетания клавиш'),
      h('div', { class: 'ext-hint acc-intro' }, 'Нажмите «Изменить» и затем новое сочетание. Своё сочетание заменяет стандартное для этого действия. Ctrl+1…9 — вкладка по номеру'),
      ...rows,
      h('div', { class: 'set' }, h('div', { class: 'label' }), h('div', { class: 'controls' },
        h('button', { class: 'text-btn outline', onclick: () => set('shortcuts', []) }, 'Вернуть все стандартные')))),
  ];
}

// ---------- готовые раскладки ----------
// Один щелчок — набор настроек вида сразу (как пресеты Vivaldi): схема рисуется SVG.
const PRESETS = [
  { id: 'classic', name: 'Классика', hint: 'вкладки и адрес в две строки',
    set: { bar_style: 'classic', compact: false, favbar: true },
    svg: '<rect x="2" y="2" width="56" height="5" rx="1.5" class="a"/><rect x="2" y="9" width="56" height="5" rx="1.5" class="b"/><rect x="2" y="16" width="56" height="2" rx="1" class="c"/>' },
  { id: 'island', name: 'Остров', hint: 'всё в плавающем островке',
    set: { bar_style: 'island', island_tabs: true, compact: false, favbar: false },
    svg: '<rect x="10" y="3" width="40" height="7" rx="3.5" class="a"/>' },
  { id: 'min', name: 'Минимум', hint: 'одна строка, прячется сама',
    set: { bar_style: 'compact', compact: true, favbar: false },
    svg: '<rect x="2" y="2" width="56" height="2" rx="1" class="a"/>' },
  { id: 'vertical', name: 'Вертикальная', hint: 'вкладки списком слева',
    set: { bar_style: 'vertical', compact: false, favbar: false },
    svg: '<rect x="2" y="2" width="14" height="32" rx="2" class="a"/><rect x="4" y="5" width="10" height="2" rx="1" class="b"/><rect x="4" y="9" width="10" height="2" rx="1" class="b"/><rect x="4" y="13" width="10" height="2" rx="1" class="b"/>' },
  { id: 'floating', name: 'Плавающая', hint: 'парящая панель над сайтом',
    set: { bar_style: 'floating', compact: false, favbar: false },
    svg: '<rect x="2" y="2" width="56" height="5" rx="1.5" class="b"/><rect x="5" y="9" width="50" height="6" rx="3" class="a"/>' },
];
// подсвечивается по виду панели; избранное — мелочь, его могли включить отдельно
const presetActive = (p) => Object.entries(p.set).filter(([k]) => k !== 'favbar').every(([k, v]) =>
  (k === 'bar_style' ? S.settings.barStyle : k === 'island_tabs' ? !!S.settings.islandTabs : !!S.settings[k]) === v);
function presetsCard() {
  const grid = h('div', { class: 'presets' });
  const render = () => grid.replaceChildren(...PRESETS.map((p) => {
    const art = h('span', { class: 'preset-art' });
    art.innerHTML = `<svg viewBox="0 0 60 36"><rect x=".5" y=".5" width="59" height="35" rx="4" class="w"/>${p.svg}</svg>`;
    return h('button', { class: 'preset' + (presetActive(p) ? ' on' : ''), title: p.hint,
      onclick: () => { for (const [k, v] of Object.entries(p.set)) set(k, v); toast(`Раскладка «${p.name}»`); setTimeout(render, 150); } },
      art, h('b', {}, p.name), h('small', {}, p.hint));
  }));
  render();
  return h('div', { class: 'card' }, h('h2', {}, 'Готовые раскладки'), grid);
}

// ---------- компактный режим ----------
// Панели свёрнуты в тонкую полоску сверху; наведение раскрывает их поверх страницы,
// а сама страница не сдвигается.

// «Только сайт» — тот же компактный режим, но полоска невидима, а сайт занимает всё окно
const compactOn = () => (!!S.settings.compact || !!S.siteOnly) && !activeTab()?.start && !vertical() && !document.body.classList.contains('fullscreen');
let compactOpen = false;
let compactTimer = 0;
const compactExtra = () => (compactOpen ? Math.max(0, Math.round(el.chrome.getBoundingClientRect().height) - 6) : 0);

function setCompactOpen(open) {
  clearTimeout(compactTimer);
  if (open === compactOpen) return;
  compactOpen = open;
  document.body.classList.toggle('compact-open', open);
  if (open) {
    requestAnimationFrame(() => { if (compactOpen && !layerKind) send('overlay', { mode: 'sheet', height: compactExtra() + (sheetOpen ? sheetHeight : 0) }); });
  } else if (!layerKind && !sheetOpen) {
    send('overlay', { mode: 'none' });
  }
}
function scheduleCompactClose() {
  clearTimeout(compactTimer);
  compactTimer = setTimeout(() => {
    if (document.activeElement === el.url || menuKind || sheetOpen || layerKind) return scheduleCompactClose();
    setCompactOpen(false);
  }, 600);
}
el.chrome.addEventListener('mouseenter', () => { if (compactOn()) setCompactOpen(true); });
el.chrome.addEventListener('mouseleave', () => { if (compactOn() && compactOpen) scheduleCompactClose(); });
el.url.addEventListener('focus', () => { if (compactOn()) setCompactOpen(true); });
el.url.addEventListener('blur', () => { if (compactOn() && compactOpen) scheduleCompactClose(); });

function renderCompact() {
  const on = compactOn();
  if (document.body.classList.contains('compact-mode') !== on) {
    document.body.classList.toggle('compact-mode', on);
    if (!on && compactOpen) setCompactOpen(false);
    requestAnimationFrame(reportChrome);
  }
}


// ---------- предпросмотр вкладки при наведении ----------
// Снимок делается, когда с вкладки уходят; карточка висит поверх страницы, а окно
// интерфейса на это время пропускает её (как уведомления).

const peekEl = $('#peek');
let peekTimer = 0, peekHideTimer = 0, peekId = null;

function schedulePeek(id, node) {
  clearTimeout(peekHideTimer);
  clearTimeout(peekTimer);
  // карточка уже открыта у соседней вкладки — переключаемся сразу
  peekTimer = setTimeout(() => showPeek(id, node), peekId !== null ? 60 : 420);
}

function showPeek(id, node) {
  const tab = S.tabs.find((t) => t.id === id);
  if (!tab || tab.start || layerKind || menuKind || !node.isConnected) return hidePeek(true);
  peekId = id;
  const host = hostOf(tab.url) || tab.url;
  const shot = tab.shot && tab.id !== S.active ? `http://rb.localhost/tabshot/${tab.id}?v=${tab.shot}` : '';
  const state = tab.id === S.active ? '' : tab.sleeping ? 'Вкладка спит — не тратит ресурсы' : '';
  peekEl.replaceChildren(
    ...(shot ? [h('div', { class: 'shot' }, h('img', { src: shot, alt: '' }))] : []),
    h('div', { class: 'info' },
      h('div', { class: 'title' }, tab.title || prettyUrl(tab.url)),
      h('div', { class: 'host' }, favicon(tab.url, false, tab.favicon), h('span', {}, host)),
      ...(state ? [h('div', { class: 'state' }, state)] : [])),
  );
  // под вкладкой; у вертикальных вкладок — справа от колонки
  const r = node.getBoundingClientRect();
  const width = 300;
  peekEl.style.width = width + 'px';
  if (vertical()) {
    peekEl.style.left = Math.round(r.right + 10) + 'px';
    peekEl.style.top = Math.round(Math.min(r.top, innerHeight - 260)) + 'px';
  } else {
    peekEl.style.left = Math.round(Math.max(8, Math.min(r.left, innerWidth - width - 8))) + 'px';
    peekEl.style.top = Math.round(r.bottom + 8) + 'px';
  }
  peekEl.classList.add('show');
  requestAnimationFrame(() => {
    const b = peekEl.getBoundingClientRect();
    // вырез точно по карточке: за её краем окно интерфейса показало бы свой фон
    send('peek', { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) });
  });
}

function hidePeek(now = false) {
  clearTimeout(peekTimer);
  clearTimeout(peekHideTimer);
  const hide = () => {
    if (peekId === null) return;
    peekId = null;
    peekEl.classList.remove('show');
    setTimeout(() => { if (peekId === null) send('peek', {}); }, 160);
  };
  if (now) hide(); else peekHideTimer = setTimeout(hide, 120);
}

// ---------- адресная строка-кнопка ----------
// Если места мало (узкий остров, окно), строка сворачивается в круглую кнопку-лупу
// вместо обрезанного «Адр…». Щелчок или Ctrl+L — растягивается на всю панель.

const urlbox = $('#urlbox');
const toolbarEl = $('#toolbar');

/** Сколько места досталось бы строке, если бы она была обычной. */
function urlRoom() {
  let used = 0;
  const walk = (parent) => {
    for (const c of parent.children) {
      if (c === urlbox) continue;
      const cs = getComputedStyle(c);
      if (cs.display === 'contents') { walk(c); continue; }
      if (cs.display === 'none' || cs.position === 'absolute') continue;
      used += c.offsetWidth + parseFloat(cs.marginLeft) + parseFloat(cs.marginRight);
    }
  };
  walk(toolbarEl);
  const cs = getComputedStyle(toolbarEl);
  const gap = parseFloat(cs.columnGap) || 0;
  return toolbarEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - used - gap * toolbarEl.children.length - 12;
}

function measureUrl() {
  if (urlbox.classList.contains('expanded')) return;
  document.body.classList.toggle('url-in-tab', urlInTab());
  // в «Компакте» строка своей ширины (короткая, раскрывается при вводе) — по месту её не сворачиваем
  const compact = document.body.classList.contains('bar-compact');
  const collapse = urlInTab() || (!vertical() && !compact && toolbarEl.clientWidth > 0 && urlRoom() < 200);
  document.body.classList.toggle('url-collapsed', collapse);
}
// размер острова поменялся (ширина в параметрах, окно) — пересчитать и строку, и форму окна
new ResizeObserver(() => requestAnimationFrame(() => { measureUrl(); reportChrome(); })).observe(toolbarEl);

// адрес во вкладке: включён и раскладка не вертикальная
function urlInTab() { return !!S.settings.urlInTab && !vertical(); }
function openUrlFromTab(node) {
  expandUrl(node);
  el.url.focus();
  el.url.select();
}

function expandUrl(from) {
  if (!document.body.classList.contains('url-collapsed') || urlbox.classList.contains('expanded')) return;
  // строка вырастает из кнопки (или из вкладки): запоминаем, где она стоит, — оттуда и раскрытие
  const anchor = from instanceof Element ? from : (urlInTab() ? tabEls.get(S.active) : null);
  const bar = (urlInTab() ? el.chrome : toolbarEl).getBoundingClientRect();
  const btn = (anchor || urlbox).getBoundingClientRect();
  urlbox.style.setProperty('--from-l', Math.max(0, btn.left - bar.left - 6) + 'px');
  urlbox.style.setProperty('--from-r', Math.max(0, bar.right - btn.right - 6) + 'px');
  urlbox.classList.add('expanded');
}
function collapseUrl() {
  if (!urlbox.classList.contains('expanded')) return;
  urlbox.classList.remove('expanded');
  requestAnimationFrame(measureUrl);
}
urlbox.addEventListener('mousedown', (event) => {
  if (!document.body.classList.contains('url-collapsed') || urlbox.classList.contains('expanded')) return;
  event.preventDefault();
  expandUrl();
  el.url.focus();
  el.url.select();
  urlJustExpanded = true;
});
// щелчок по свёрнутой строке только раскрывает её, а не открывает сведения о сайте
let urlJustExpanded = false;
urlbox.addEventListener('click', (event) => {
  if (!urlJustExpanded) return;
  urlJustExpanded = false;
  event.stopPropagation();
}, true);
el.url.addEventListener('focus', () => expandUrl());
el.url.addEventListener('blur', () => setTimeout(() => {
  if (document.activeElement !== el.url && !menuKind) collapseUrl();
}, 150));

// ---------- заставка запуска ----------

const SPLASHES = {
  oxidize: { name: 'Окисление', ms: 1550 },
  screw: { name: 'Закручивание', ms: 1600 },
  blueprint: { name: 'Чертёж', ms: 2000 },
  alloy: { name: 'Сплав', ms: 1750 },
  hexgrid: { name: 'Соты', ms: 1600 },
  wrench: { name: 'Ключ', ms: 1800 },
  minimal: { name: 'Минимализм', ms: 750 },
};
// заставки до смены значка — показываем «Окисление»
const SPLASH_DEFAULT = 'oxidize';

// ----- гайка для заставок: та же, что на значке (вид сбоку), в координатах 0…100 -----
// Части разнесены по группам, чтобы гайку можно было показать «в лоб» и наклонить:
// верхняя грань растянута по вертикали вдвое — это правильный шестигранник спереди,
// боковые грани сжаты в линию. Наклон — возврат обоих к обычному виду.
const NUT_FACES = {
  l: '10,38 30,55.3 30,79.3 10,62',
  f: '30,55.3 70,55.3 70,79.3 30,79.3',
  r: '70,55.3 90,38 90,62 70,79.3',
  t: '90,38 70,55.3 30,55.3 10,38 30,20.7 70,20.7',
};
const PATINA = ['#2f8f77', '#287c67', '#1f6352', '#3aa58a'];
const COPPER = ['#b96a36', '#a25b2d', '#874b24', '#cf7a42'];
function nutSvg([l, f, r, t], cls = '') {
  return `<g class="nut ${cls}">`
    + `<g class="nt-walls"><polygon class="nf nf-l" points="${NUT_FACES.l}" fill="${l}"/><polygon class="nf nf-f" points="${NUT_FACES.f}" fill="${f}"/><polygon class="nf nf-r" points="${NUT_FACES.r}" fill="${r}"/></g>`
    + `<g class="nt-move"><g class="nt-top"><polygon class="nf nf-t" points="${NUT_FACES.t}" fill="${t}"/>`
    + `<g class="nt-hole"><ellipse cx="50" cy="38" rx="17" ry="8.5" fill="#1d1d22"/><path d="M36 40 A17 8.5 0 0 0 64 40" fill="none" stroke="${r}" stroke-width="2"/></g></g></g></g>`;
}
const scene = (body, cls = '') => `<svg class="scene ${cls}" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
// щелчки: шесть коротких чёрточек вокруг гайки, вид спереди (центр 50,50)
const ticks = () => '<g class="ticks">' + [0, 60, 120, 180, 240, 300].map((a) => {
  const c = Math.cos((a - 30) * Math.PI / 180), s = Math.sin((a - 30) * Math.PI / 180);
  return `<line x1="${50 + c * 47}" y1="${50 + s * 47}" x2="${50 + c * 55}" y2="${50 + s * 55}"/>`;
}).join('') + '</g>';

// фигура из шести кубических кривых: окружность или шестигранник (для перетекания одного в другое)
function sixPath(r, round) {
  const pts = [0, 60, 120, 180, 240, 300].map((a) => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
  const k = 4 / 3 * Math.tan(Math.PI / 12);
  const P = (i) => pts[i % 6].map((v) => 50 + v * r);
  let d = `M${P(0).join(' ')}`;
  for (let i = 0; i < 6; i++) {
    const [a, b] = [P(i), P(i + 1)];
    const [ta, tb] = [pts[i % 6], pts[(i + 1) % 6]];
    const c1 = round ? [a[0] - ta[1] * k * r, a[1] + ta[0] * k * r] : [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3];
    const c2 = round ? [b[0] + tb[1] * k * r, b[1] - tb[0] * k * r] : [a[0] + (b[0] - a[0]) * 2 / 3, a[1] + (b[1] - a[1]) * 2 / 3];
    d += ` C${c1.map((v) => v.toFixed(2)).join(' ')} ${c2.map((v) => v.toFixed(2)).join(' ')} ${b.map((v) => v.toFixed(2)).join(' ')}`;
  }
  return d + 'Z';
}

const SPLASH_SCENES = {
  // медная гайка, по ней пятнами расходится патина
  oxidize: () => {
    const spots = [[30, 40, 22], [62, 30, 20], [76, 60, 22], [40, 68, 22], [52, 48, 20], [18, 58, 16], [86, 42, 14], [56, 80, 16]];
    return scene(`<defs><clipPath id="ox">${spots.map(([x, y, r], i) => `<circle class="spot" style="--i:${i}" cx="${x}" cy="${y}" r="${r}"/>`).join('')}</clipPath></defs>`
      + `<g class="rise">${nutSvg(COPPER)}<g clip-path="url(#ox)">${nutSvg(PATINA)}</g></g>`);
  },
  // гайка спереди наворачивается тремя щелчками и наклоняется
  screw: () => scene(nutSvg(PATINA, 'front') + ticks()),
  // лист чертежа: рамка, три вида гайки с осевыми, размерами и резьбой; потом остаётся одна гайка
  blueprint: () => {
    // d — когда элемент начинает появляться (секунды)
    const ln = (shape, d, extra = '') => shape.replace(/^<(\w+)/, `<$1 class="ln${extra}" pathLength="1" style="--d:${d}s"`);
    const thin = (shape, d, cls = 'thin') => shape.replace(/^<(\w+)/, `<$1 class="${cls}" style="--d:${d}s"`);
    const label = (x, y, text, d, anchor = 'middle') => `<text class="lbl" x="${x}" y="${y}" text-anchor="${anchor}" style="--d:${d}s">${text}</text>`;
    // размер: выносные линии, размерная линия с засечками и число
    const dimH = (x1, x2, y, from, text, d) => thin(`<line x1="${x1}" y1="${from}" x2="${x1}" y2="${y + 3}"/>`, d)
      + thin(`<line x1="${x2}" y1="${from}" x2="${x2}" y2="${y + 3}"/>`, d)
      + thin(`<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}"/>`, d + 0.05)
      + thin(`<path d="M${x1 - 1.6} ${y + 1.6} l3.2 -3.2 M${x2 - 1.6} ${y + 1.6} l3.2 -3.2"/>`, d + 0.1, 'thin tick')
      + label((x1 + x2) / 2, y - 2.2, text, d + 0.15);
    const dimV = (y1, y2, x, from, text, d, side = 1) => thin(`<line x1="${from}" y1="${y1}" x2="${x + 3 * side}" y2="${y1}"/>`, d)
      + thin(`<line x1="${from}" y1="${y2}" x2="${x + 3 * side}" y2="${y2}"/>`, d)
      + thin(`<line x1="${x}" y1="${y1}" x2="${x}" y2="${y2}"/>`, d + 0.05)
      + thin(`<path d="M${x - 1.6} ${y1 + 1.6} l3.2 -3.2 M${x - 1.6} ${y2 + 1.6} l3.2 -3.2"/>`, d + 0.1, 'thin tick')
      + label(x + 3.5 * side, (y1 + y2) / 2 + 2.4, text, d + 0.15, side > 0 ? 'start' : 'end');

    // вид спереди (слева): шестигранник, фаска, отверстие, резьба тонкой дугой на три четверти
    const fx = -72, R = 26;
    const hex = [0, 60, 120, 180, 240, 300].map((a) => `${(fx + Math.cos(a * Math.PI / 180) * R).toFixed(1)},${(50 + Math.sin(a * Math.PI / 180) * R).toFixed(1)}`).join(' ');
    const front = thin(`<line x1="${fx - 34}" y1="50" x2="${fx + 34}" y2="50"/>`, 0.12, 'axis')
      + thin(`<line x1="${fx}" y1="16" x2="${fx}" y2="84"/>`, 0.14, 'axis')
      + ln(`<polygon points="${hex}"/>`, 0.18)
      + ln(`<circle cx="${fx}" cy="50" r="22.5"/>`, 0.34, ' fine')
      + ln(`<circle cx="${fx}" cy="50" r="10.5"/>`, 0.42)
      + ln(`<path d="M${fx + 13} 50 A13 13 0 1 1 ${fx} 37"/>`, 0.5, ' fine')
      + dimV(27.5, 72.5, fx - 36, fx - 14, 'S 36', 0.6, -1)
      + dimH(fx - R, fx + R, 88, 76, '41,6', 0.66)
      + thin(`<path d="M${fx + 7} 42 L${fx + 20} 12 H${fx + 34}"/>`, 0.74)
      + label(fx + 21, 10, 'M24', 0.8, 'start');

    // вид сбоку (справа): высота гайки, рёбра граней, скрытое отверстие пунктиром, фаски
    const sx = 122, W = 52, top = 38.75, bot = 61.25;
    const side = thin(`<line x1="${sx + W / 2}" y1="26" x2="${sx + W / 2}" y2="74"/>`, 0.2, 'axis')
      + ln(`<path d="M${sx + 3} ${top} H${sx + W - 3} L${sx + W} ${top + 3} V${bot - 3} L${sx + W - 3} ${bot} H${sx + 3} L${sx} ${bot - 3} V${top + 3} Z"/>`, 0.28)
      + ln(`<path d="M${sx + 13} ${top} V${bot} M${sx + W - 13} ${top} V${bot}"/>`, 0.44, ' fine')
      + thin(`<path d="M${sx + W / 2 - 10.5} ${top} V${bot} M${sx + W / 2 + 10.5} ${top} V${bot}"/>`, 0.5, 'thin hidden')
      + dimV(top, bot, sx + W + 8, sx + W + 1, 'm 18', 0.62)
      + thin(`<path d="M${sx + W - 1.5} ${top + 1.5} L${sx + W + 10} ${top - 12} H${sx + W + 22}"/>`, 0.72)
      + label(sx + W + 11, top - 13.8, '30°', 0.78, 'start');

    // главный вид — сама гайка: контур, осевые, размеры; в конце грани заливаются цветом
    const iso = Object.entries(NUT_FACES).map(([k, p], i) => ln(`<polygon points="${p}"/>`, [0.3, 0.38, 0.46, 0.22][i])).join('')
      + ln('<ellipse cx="50" cy="38" rx="17" ry="8.5"/>', 0.56);
    const isoAux = thin('<line x1="2" y1="38" x2="98" y2="38"/>', 0.16, 'axis') + thin('<line x1="50" y1="8" x2="50" y2="90"/>', 0.18, 'axis')
      + dimH(10, 90, 94, 82, '41,6', 0.7);

    return scene(`<g class="aux">${front}${side}${isoAux}</g>`
      + `<g class="fill">${nutSvg(PATINA)}</g><g class="outline">${iso}</g>`, 'bp');
  },
  // медь и олово стекаются, капля застывает шестигранником и зеленеет
  alloy: () => scene(
    '<circle class="drop cu" cx="50" cy="50" r="14" fill="#cf7a42"/><circle class="drop sn" cx="50" cy="50" r="14" fill="#c3c8d0"/>'
    // время SMIL считается от появления сцены на экране
    + `<path class="blob" fill="#b08d57" d="${sixPath(19, true)}">`
    + `<animate attributeName="d" values="${sixPath(19, true)};${sixPath(40, false)}" begin=".44s" dur=".44s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".3 0 .1 1"/>`
    + '<animate attributeName="fill" values="#b08d57;#3aa58a" begin=".84s" dur=".3s" fill="freeze"/></path>'
    + nutSvg(PATINA, 'front')),
  // соты разлетаются по экрану и собираются в одну гайку
  hexgrid: () => scene(`<g class="pop">${nutSvg(PATINA)}</g>`),
  // ключ заходит, проворачивает гайку на грань и уходит
  wrench: () => scene(`<g class="asm">${nutSvg(PATINA, 'front')}`
    + '<g transform="translate(50 50)"><g class="wr">'
    + '<path class="wr-body" d="M-34 -35.5 L36 -35.5 Q42 -35.5 42 -29.5 L42 29.5 Q42 35.5 36 35.5 L-34 35.5 Q-36 46 -22.4 49.1 '
    + 'A60 60 0 0 0 70.8 12 L212 8.5 A8.5 8.5 0 0 0 212 -8.5 L70.8 -12 A60 60 0 0 0 -22.4 -49.1 Q-36 -46 -34 -35.5 Z"/>'
    + '<rect class="wr-groove" x="92" y="-3.5" width="96" height="7" rx="3.5"/>'
    + '<circle class="wr-hole" cx="206" cy="0" r="4"/></g></g></g>' + ticks()),
  minimal: () => scene(nutSvg(PATINA)),
};

/** Соты на весь экран рисуются на холсте: волна от центра, потом все ячейки стягиваются в середину.
 *  Ячейки SVG движок перерисовывал на каждом кадре — заставка дёргалась. */
function hexCanvas(canvas, until) {
  const ctx = canvas.getContext('2d');
  const dpr = devicePixelRatio || 1;
  const w = innerWidth, hh = innerHeight;
  canvas.width = w * dpr;
  canvas.height = hh * dpr;
  ctx.scale(dpr, dpr);
  const R = 40, dx = R * 1.5, dy = R * Math.sqrt(3);
  const cx = w / 2, cy = hh / 2, max = Math.hypot(cx, cy);
  const ink = getComputedStyle(document.documentElement).getPropertyValue('--text').trim() || '#eceef5';
  const cells = [];
  for (let i = -1; i * dx < w + R; i++) {
    for (let j = -1; j * dy < hh + R; j++) {
      const x = i * dx, y = j * dy + (i % 2 ? dy / 2 : 0);
      cells.push({ x, y, d: Math.hypot(x - cx, y - cy) / max, tone: (i * 7 + j * 13) % 9 === 0 });
    }
  }
  const unit = [0, 1, 2, 3, 4, 5].map((k) => [Math.cos(k * Math.PI / 3) * (R - 3), Math.sin(k * Math.PI / 3) * (R - 3)]);
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const back = (v) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * (v - 1) ** 3 + c1 * (v - 1) ** 2; };
  const start = performance.now();
  const frame = (now) => {
    if (!canvas.isConnected) return;
    const t = (now - start) / 1000;
    ctx.clearRect(0, 0, w, hh);
    if (now > until) return;
    for (const tone of [false, true]) {
      ctx.beginPath();
      for (const c of cells) {
        if (c.tone !== tone) continue;
        const grow = back(clamp((t - c.d * 0.34) / 0.42));
        const e = clamp((t - (0.64 + (1 - c.d) * 0.12)) / 0.5) ** 3;
        const k = grow * (1 - 0.85 * e);
        if (k <= 0.01 || e >= 0.98) continue;
        const x = c.x + (cx - c.x) * e, y = c.y + (cy - c.y) * e;
        ctx.moveTo(x + unit[0][0] * k, y + unit[0][1] * k);
        for (let n = 1; n < 6; n++) ctx.lineTo(x + unit[n][0] * k, y + unit[n][1] * k);
        ctx.closePath();
      }
      ctx.globalAlpha = 1 - clamp((t - 0.9) / 0.35);
      ctx.fillStyle = tone ? 'rgba(58, 165, 138, .5)' : ink;
      if (!tone) ctx.globalAlpha *= 0.07;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

let splashRun = 0;
/** Играет заставку; preview — показ из параметров, тогда Rust не трогаем. */
function playSplash(kind, preview = false) {
  const box = $('#splash');
  let pluginSplash = kind.startsWith('plugin:')
    ? (S.plugins || []).find((plugin) => plugin.id === kind.slice(7) && plugin.enabled)?.splash
    : null;
  if (!SPLASHES[kind] && !pluginSplash && kind !== 'off') kind = SPLASH_DEFAULT;
  if (kind.startsWith('plugin:') && !pluginSplash) kind = SPLASH_DEFAULT;
  const info = pluginSplash ? { ms: pluginSplash.duration_ms } : SPLASHES[kind];
  if (!info) { if (!preview) send('splash_done'); return; }
  box.className = 'show s-' + (pluginSplash ? 'plugin' : kind);
  reportHubShape(); // если заставку показывают из параметров — на время на всё окно
  const title = pluginSplash
    ? h('div', { class: 'stitle plugin-stitle' }, pluginSplash.title)
    : h('div', { class: 'stitle' }, ...[...'Alloy'].map((ch, i) => h('span', { style: `--i:${i}` }, ch)));
  const logo = h('div', { class: 'slogo' });
  if (pluginSplash) logo.append(h('span', { class: 'plugin-splash-mark' }, 'A'));
  else logo.innerHTML = SPLASH_SCENES[kind]();
  const splashBg = h('div', { class: 'sbg' });
  if (pluginSplash) splashBg.style.backgroundImage = `linear-gradient(135deg, ${pluginSplash.colors.join(', ')})`;
  box.replaceChildren(splashBg, !pluginSplash && kind === 'hexgrid' ? h('canvas', { class: 'scanvas' }) : '',
    h('div', { class: 'scenter' }, logo, title,
      pluginSplash?.subtitle && h('p', { class: 'plugin-splash-subtitle' }, pluginSplash.subtitle),
      h('div', { class: 'sbar' }, h('i'))));
  if (kind === 'hexgrid') hexCanvas(box.querySelector('canvas'), performance.now() + 1500);
  if (kind === 'blueprint') {
    // рамка листа, как на настоящем чертеже
    box.querySelector('.sbg').after(h('div', { class: 'bp-frame' }));
  }
  let done = false;
  const run = ++splashRun;
  const finish = () => {
    if (done) return;
    done = true;
    removeEventListener('keydown', finish, true);
    // поверх уже играет следующая заставка (в параметрах щёлкнули другую) — её не обрываем
    if (run !== splashRun) { if (!preview) send('splash_done'); return; }
    box.classList.add('leave');
    setTimeout(() => {
      if (!preview) send('splash_done');
      if (run !== splashRun) return;
      box.className = '';
      box.replaceChildren();
      reportHubShape();
    }, 460);
  };
  box.onmousedown = finish;
  addEventListener('keydown', finish, true);
  setTimeout(finish, info.ms);
}

function splashSetting() {
  const show = h('button', { class: 'text-btn outline', onclick: () => playSplash(S.settings.splash, true) }, 'Показать');
  const options = [
    ...Object.entries(SPLASHES).map(([id, s]) => [id, s.name]),
    ...(S.plugins || []).filter((plugin) => plugin.enabled && plugin.splash).map((plugin) => ['plugin:' + plugin.id, plugin.splash.title]),
    ['off', 'Без заставки'],
  ];
  const chips = options.map(([id, name]) => h('button', {
    class: 'setcat',
    onclick: () => { set('splash', id); if (id !== 'off') playSplash(id, true); },
  }, name));
  settingsUpdaters.push(() => {
    const pluginCurrent = (S.plugins || []).some((plugin) => plugin.enabled && plugin.splash && S.settings.splash === 'plugin:' + plugin.id);
    const current = SPLASHES[S.settings.splash] || pluginCurrent || S.settings.splash === 'off' ? S.settings.splash : SPLASH_DEFAULT;
    chips.forEach((chip, i) => chip.classList.toggle('on', options[i][0] === current));
    show.disabled = current === 'off';
  });
  return h('div', {},
    setting('Заставка при запуске', 'Короткая анимация, пока открываются вкладки. Щелчок или клавиша пропускают её', show),
    h('div', { class: 'splash-picks' }, ...chips));
}

if (BOOT.splash && BOOT.splash !== 'off') {
  try { playSplash(BOOT.splash); } catch (e) { $('#splash').className = ''; send('splash_done'); }
}

send('ready');
