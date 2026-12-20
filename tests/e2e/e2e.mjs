// Сквозные проверки Alloy через отладочный порт WebView2.
// Запускается из run-e2e.ps1, который поднимает тестовую копию браузера.
// node e2e.mjs <порт> <file-URL тестовой страницы> <путь к exe>
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [, , PORT, FIXTURE, EXE] = process.argv;
const results = [];
const artifactDir = process.env.E2E_ARTIFACTS || join(process.cwd(), 'target', 'e2e-artifacts');
mkdirSync(artifactDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function targets() {
  return (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter((t) => t.type === 'page');
}

/** Соединение с целью: интерфейс браузера или страница вкладки. */
async function connect(pick) {
  let target, seen = [], lastError = '';
  for (let i = 0; i < 150 && !target; i++) {
    try { seen = await targets(); lastError = ''; target = seen.find(pick); }
    catch (error) { lastError = `${error.message}${error.cause?.code ? ` (${error.cause.code})` : ''}`; }
    if (!target) await sleep(200);
  }
  if (!target) throw new Error(`цель не найдена за 30 с; CDP: ${lastError || JSON.stringify(seen.map(({ type, title, url }) => ({ type, title, url })))}`);
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      const request = pending.get(m.id);
      pending.delete(m.id);
      clearTimeout(request.timer);
      if (m.error) request.reject(new Error(m.error.message || `CDP error: ${m.error.code}`));
      else request.resolve(m.result);
    } else listeners.forEach((fn) => fn(m));
  };
  ws.onclose = () => {
    for (const request of pending.values()) { clearTimeout(request.timer); request.reject(new Error('соединение CDP закрыто')); }
    pending.clear();
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const i = ++id;
    const timer = setTimeout(() => { pending.delete(i); reject(new Error(`тайм-аут CDP: ${method}`)); }, 20000);
    pending.set(i, { resolve, reject, timer });
    try { ws.send(JSON.stringify({ id: i, method, params })); }
    catch (error) { clearTimeout(timer); pending.delete(i); reject(error); }
  });
  const evaluate = async (expression) => {
    const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'ошибка в скрипте');
    return r.result?.value;
  };
  return { ws, call, evaluate, on: (fn) => listeners.push(fn), close: () => ws.close() };
}

const isUi = (t) => t.url.startsWith('about:') && t.title === 'Alloy';

async function waitFor(fn, timeout = 8000, step = 150) {
  const start = Date.now();
  let last;
  while (Date.now() - start < timeout) {
    try { last = await fn(); if (last) return last; } catch (e) { last = e.message; }
    await sleep(step);
  }
  throw new Error(`не дождались (последнее значение: ${JSON.stringify(last)})`);
}

async function check(name, fn) {
  const start = Date.now();
  try {
    await fn();
    results.push({ name, ok: true, ms: Date.now() - start });
    console.log(`  ✓ ${name} (${Date.now() - start} мс)`);
  } catch (error) {
    results.push({ name, ok: false, error: error.message });
    try {
      await ui.call('Page.enable');
      const shot = await ui.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      if (shot?.data && !existsSync(join(artifactDir, 'e2e-failure.png'))) writeFileSync(join(artifactDir, 'e2e-failure.png'), Buffer.from(shot.data, 'base64'));
    } catch (captureError) { console.error('Не удалось сохранить скриншот сбоя:', captureError.message); }
    console.log(`  ✗ ${name}: ${error.message}`);
  }
}

process.on('uncaughtException', (error) => {
  try { writeFileSync(join(artifactDir, 'e2e-results.json'), JSON.stringify({ checks: results, fatal: error.stack || error.message, failed: 1 }, null, 2)); } catch {}
  console.error('E2E завершился аварийно:', error);
  process.exit(1);
});

const ui = await connect(isUi);
const tabsCount = () => ui.evaluate('S.tabs.length');
const waitLayerClosed = (timeout = 3000) => waitFor(
  () => ui.evaluate("!el.layer.classList.contains('open') && !el.layer.classList.contains('closing')"), timeout,
);

await check('интерфейс загрузился', async () => {
  await waitFor(() => ui.evaluate('S.tabs.length >= 1 && lastChrome > 0'));
});

await check('начало скачивания заметно подсвечивает кнопку и прогресс', async () => {
  const previous = await ui.evaluate('JSON.stringify(S.downloads)');
  try {
    await ui.evaluate("setState({ downloads: [{ id: 987654321, name: 'e2e.bin', url: 'https://example.test/e2e.bin', path: '', state: 'progress', received: 25, total: 100 }] })");
    await ui.evaluate('ui.downloadStarted()');
    await waitFor(() => ui.evaluate("document.querySelector('#downloads').classList.contains('active') && document.querySelector('#downloads').classList.contains('bounce')"));
    const animations = await ui.evaluate("({ button: getComputedStyle(document.querySelector('#downloads')).animationName, icon: getComputedStyle(document.querySelector('#downloads > svg:first-child')).animationName })");
    if (animations.icon !== 'drop' || animations.button !== 'dl-button') throw new Error(`анимации кнопки: ${JSON.stringify(animations)}`);
    await waitFor(() => ui.evaluate("parseFloat(getComputedStyle(document.querySelector('#downloads .ring')).opacity) > 0.9"));
  } finally { await ui.evaluate(`setState({ downloads: ${previous} })`); }
});

await check('точечное обновление прогресса загрузки не теряет счётчики и кольцо', async () => {
  const previous = await ui.evaluate('JSON.stringify(S.downloads)');
  try {
    await ui.evaluate("setState({ downloads: [{ id: 987654321, name: 'e2e.bin', url: 'https://example.test/e2e.bin', path: '', state: 'progress', received: 25, total: 100 }] })");
    await ui.evaluate('ui.downloadProgress(987654321, 60, 100)');
    const result = await ui.evaluate("({ received: S.downloads[0].received, offset: parseFloat(getComputedStyle(document.querySelector('#downloads')).getPropertyValue('--offset')) })");
    if (result.received !== 60 || Math.abs(result.offset - 40.2) > 0.1) throw new Error(`состояние прогресса: ${JSON.stringify(result)}`);
  } finally { await ui.evaluate(`setState({ downloads: ${previous} })`); }
});

await check('точечные счётчики блокировщика обновляются корректно', async () => {
  const previous = await ui.evaluate("({ id: S.active, blocked: S.tabs.find((tab) => tab.id === S.active)?.blocked || 0, total: S.blockedTotal })");
  try {
    await ui.evaluate(`ui.blockedProgress([[${previous.id}, ${previous.blocked + 1}]], ${previous.total + 1})`);
    const current = await ui.evaluate("({ blocked: S.tabs.find((tab) => tab.id === S.active)?.blocked || 0, total: S.blockedTotal, badge: document.querySelector('#shieldbadge').textContent })");
    if (current.blocked !== previous.blocked + 1 || current.total !== previous.total + 1) throw new Error(`счётчики: ${JSON.stringify(current)}`);
  } finally {
    await ui.evaluate(`ui.blockedProgress([[${previous.id}, ${previous.blocked}]], ${previous.total})`);
  }
});

await check('повторное состояние вкладок не вызывает лишний перерасчёт layout', async () => {
  const reads = await ui.evaluate(`(() => {
    const original = Element.prototype.getBoundingClientRect;
    let reads = 0;
    Element.prototype.getBoundingClientRect = function() { if (this.classList?.contains('tab')) reads++; return original.call(this); };
    try { setState({ tabs: S.tabs.map((tab) => ({ ...tab })) }); }
    finally { Element.prototype.getBoundingClientRect = original; }
    return reads;
  })()`);
  if (reads !== 0) throw new Error(`состояние без изменений вызвало чтение геометрии ${reads} раз`);
});

await check('поиск по фото передаёт выбранный файл в Google и Яндекс', async () => {
  const results = await ui.evaluate(`(() => {
    const input = document.querySelector('#imagefile');
    if (!input || !input.hidden || !input.accept.includes('image') || !document.querySelector('#imgsearch')) throw Error('не настроен выбор изображения');
    const original = Object.getOwnPropertyDescriptor(HTMLFormElement.prototype, 'submit');
    const oldSearch = S.search;
    const routes = [];
    HTMLFormElement.prototype.submit = function() {
      const file = this.querySelector('input[type=file]')?.files?.[0];
      routes.push({ action: this.action, method: this.method, name: this.querySelector('input[type=file]')?.name, file: file?.name });
    };
    try {
      for (const engine of ['google', 'yandex']) {
        S.search = engine;
        const transfer = new DataTransfer(); transfer.items.add(new File(['image'], 'sample.png', { type: 'image/png' }));
        input.files = transfer.files; input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    } finally { Object.defineProperty(HTMLFormElement.prototype, 'submit', original); S.search = oldSearch; input.value = ''; }
    return routes;
  })()`);
  if (results.length !== 2 || results.some((r) => r.method !== 'post' || r.file !== 'sample.png') ||
      !results[0].action.includes('google.com/searchbyimage/upload') || results[0].name !== 'encoded_image' ||
      !results[1].action.includes('yandex.ru/images/search') || results[1].name !== 'upfile') throw new Error(JSON.stringify(results));
  await ui.evaluate("ui.pluginPreview({id:'e2e-preview',name:'E2E Preview',version:'1.0.0',description:'Проверка предпросмотра',theme:{accent:'#336699'},wallpaper:{name:'Сумерки',angle:135,colors:['#112233','#445566']},splash:{title:'Привет',subtitle:'Тест',colors:['#223344','#667788'],duration_ms:1800},widgets:[{id:'welcome',title:'Приветствие',text:'Текст',wide:true}],icon:{palette:['#ffffff']}})");
  await waitFor(() => ui.evaluate("!!document.querySelector('.plugin-preview-card[role=dialog]')"));
  const details = await ui.evaluate("({sections:document.querySelectorAll('.plugin-preview-sections section').length, widget:document.querySelector('.plugin-preview-widgets strong')?.textContent, bg:document.querySelector('.plugin-preview-wall')?.style.backgroundImage})");
  if (details.sections !== 5 || details.widget !== 'Приветствие' || !details.bg.includes('linear-gradient')) throw new Error('предпросмотр не показывает все элементы пакета');
  await ui.evaluate('ui.pluginPreviewClosed()');
});

await check('меню поисковика располагается выше плиток новой вкладки', async () => {
  await ui.evaluate("send('new_tab')");
  await waitFor(() => ui.evaluate('activeTab()?.start'));
  await ui.evaluate('engineBtn.click()');
  await waitFor(() => ui.evaluate("engineMenu.classList.contains('open')"));
  const z = await ui.evaluate("getComputedStyle(document.querySelector('.searchbox')).zIndex");
  if (z !== '5') throw new Error(`строка поиска не поднимается над плитками: z-index=${z}`);
  await ui.evaluate("engineBtn.click(); send('close_tab', { id: S.active })");
  await waitFor(() => ui.evaluate('S.tabs.length === 1'));
});

await check('открывается страница во вкладке', async () => {
  await ui.evaluate(`send('navigate', { text: ${JSON.stringify(FIXTURE)} })`);
  await waitFor(async () => (await targets()).some((t) => t.title === 'Тестовая страница'));
  await waitFor(() => ui.evaluate('activeTab().url.startsWith("file:") && !activeTab().loading'));
});

await check('ссылка открывается одним щелчком', async () => {
  const server = createServer((req, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end('<title>One click</title><p>Открыто</p>'); });
  await new Promise((r) => server.listen(8765, '127.0.0.1', r));
  try {
    const page = await connect((t) => t.url === FIXTURE);
    try {
      const [x, y] = await page.evaluate(`(() => { const a = document.createElement('a'); a.href = 'http://127.0.0.1:8765/one-click'; a.textContent = 'Одно нажатие'; a.style.cssText = 'position:fixed;z-index:999999;left:24px;top:24px;padding:18px;background:#fff'; document.body.append(a); const r = a.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
      for (const type of ['mousePressed', 'mouseReleased']) await page.call('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
      await waitFor(() => ui.evaluate("activeTab()?.url.includes(':8765/one-click')"));
      await ui.evaluate(`send('navigate', { text: ${JSON.stringify(FIXTURE)} })`);
      await waitFor(() => ui.evaluate('activeTab().url.startsWith("file:") && !activeTab().loading'));
    } finally { page.close(); }
  } finally { server.close(); }
});

await check('контекстное меню выделенного текста открывает действия поиска', async () => {
  const page = await connect((t) => t.url === FIXTURE);
  try {
    await page.evaluate("(() => { const attach = Element.prototype.attachShadow; window.__e2eShadow = null; Element.prototype.attachShadow = function(options) { const root = attach.call(this, options); if (this.localName === 'rb-translate') window.__e2eShadow = root; return root; }; window.__rbTranslateText('Проверка выделенного текста', 80, 80); })()");
    await waitFor(() => page.evaluate("!!document.querySelector('rb-translate')"));
    const buttons = await page.evaluate("[...window.__e2eShadow.querySelectorAll('.b button')].map((b) => b.className)");
    if (!buttons.includes('tr') || !buttons.includes('co') || !buttons.includes('se')) throw new Error('нет кнопок: ' + buttons.join(','));
    // «Искать в интернете» открывает новую вкладку с поисковиком из настроек
    await page.evaluate("window.__e2eShadow.querySelector('.se').click()");
    await waitFor(() => ui.evaluate('S.tabs.length >= 2 && S.tabs.some((t) => /[?&](q|text)=/.test(t.url))'));
    await ui.evaluate("send('close_tab', { id: S.active })");
    await page.evaluate("getSelection().removeAllRanges(); document.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))");
  } finally {
    page.close();
  }
});

await check('заставка запуска отыграла и освободила окно', async () => {
  await waitFor(() => ui.evaluate("!document.getElementById('splash').className && window.__rbShape < 300"));
});

await check('новая вкладка открывается и закрывается', async () => {
  const before = await tabsCount();
  await ui.evaluate("send('new_tab')");
  await waitFor(async () => (await tabsCount()) === before + 1 && (await ui.evaluate('activeTab().start')));
  await ui.evaluate("send('close_tab', { id: S.active })");
  await waitFor(async () => (await tabsCount()) === before);
});

await check('закрытые вкладки и группы сохраняются и восстанавливаются', async () => {
  await ui.evaluate("for (const tab of [...S.tabs]) if (tab.id !== S.active) send('close_tab', { id: tab.id })");
  await waitFor(() => ui.evaluate('S.tabs.length === 1'));
  const tabId = await ui.evaluate('S.active');
  await ui.evaluate(`send('group_new', { id: ${tabId} })`);
  await waitFor(() => ui.evaluate('!!activeTab()?.group'));
  const groupId = await ui.evaluate('activeTab().group');
  await ui.evaluate(`send('group_edit', { group: ${groupId}, name: 'E2E Group' })`);
  await waitFor(() => ui.evaluate(`S.groups.some((group) => group.id === ${groupId} && group.name === 'E2E Group')`));
  await ui.evaluate("for (const tab of [...S.tabs]) send('close_tab', { id: tab.id })");
  await waitFor(() => ui.evaluate('S.tabs.length === 1 && activeTab().start'));
  const journal = JSON.parse(readFileSync(join(process.env.RUST_BROWSER_DATA, 'closed-tabs.json'), 'utf8'));
  if (!Array.isArray(journal) || !journal.some((tab) => tab.url === FIXTURE) || journal.some((tab) => !/^(https?:|file:)/i.test(tab.url))) throw new Error('журнал закрытых вкладок отсутствует, неполон или содержит недопустимый URL');
  const groups = JSON.parse(readFileSync(join(process.env.RUST_BROWSER_DATA, 'closed-groups.json'), 'utf8'));
  if (!groups.some((group) => group.id === groupId && group.name === 'E2E Group')) throw new Error('закрытая группа не сохранена');
  await ui.evaluate('ui.openAllTabs()');
  await waitFor(() => ui.evaluate("menuKind === 'alltabs' && !!document.querySelector('.alltabs-row.recently-closed')"));
  await ui.evaluate("document.querySelector('.alltabs-row.recently-closed').click()");
  await waitFor(() => ui.evaluate(`activeTab().url === ${JSON.stringify(FIXTURE)} && !activeTab().loading && !!activeTab().group`));
  if (await ui.evaluate(`S.groups.find((group) => group.id === ${groupId})?.name`) !== 'E2E Group') throw new Error('повторно открытая вкладка не вернула свою группу');
  await ui.evaluate('send("close_tab", { id: S.active })');
  await waitFor(() => ui.evaluate('S.tabs.length === 1'));
});

await check('меню «⋯» открывается поверх страницы', async () => {
  await ui.evaluate('openMainMenu()');
  await waitFor(() => ui.evaluate("menuKind === 'main' && el.layer.classList.contains('open')"));
  await ui.evaluate('closeMenu()');
  await waitFor(() => ui.evaluate("!el.layer.classList.contains('open')"), 3000);
});

await check('параметры открываются', async () => {
  await ui.evaluate("openHub('settings')");
  await waitFor(() => ui.evaluate("el.hub.offsetHeight > 200 && document.querySelectorAll('.card').length >= 1 && document.querySelectorAll('.setcat.on').length === 1")).catch(async (error) => {
    const state = await ui.evaluate(`JSON.stringify({ layerKind, hubSection, layer: el.layer.className, hubHeight: el.hub.offsetHeight, cards: document.querySelectorAll('.card').length, selectedCategories: document.querySelectorAll('.setcat.on').length, viewport: [innerWidth, innerHeight], hubRect: (() => { const r = el.hub.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })() })`);
    throw new Error(`${error.message}; состояние интерфейса: ${state}`);
  });
  await ui.evaluate('closeHub()');
  await waitLayerClosed().catch(async (error) => {
    const state = await ui.evaluate(`JSON.stringify({ shape: window.__rbShape, layerKind, hubSection, layer: el.layer.className, body: document.body.className, viewport: [innerWidth, innerHeight] })`);
    throw new Error(`закрытие параметров: ${error.message}; состояние интерфейса: ${state}`);
  });
});

await check('поиск по странице находит текст', async () => {
  await ui.evaluate(`if (activeTab()?.start) send('navigate', { text: ${JSON.stringify(FIXTURE)} })`);
  await waitFor(() => ui.evaluate(`activeTab()?.url === ${JSON.stringify(FIXTURE)} && !activeTab().loading`));
  await ui.evaluate("openFind(); el.findq.value = 'браузер'; el.findq.dispatchEvent(new Event('input'))");
  await waitFor(() => ui.evaluate("/\\d/.test(el.findcount.textContent) && !el.findcount.classList.contains('none')"));
  await ui.evaluate('closeFind()');
});

await check('масштаб меняется и показывается', async () => {
  await ui.evaluate("send('zoom', { dir: 'in' })");
  await waitFor(() => ui.evaluate('activeTab().zoom > 1 && el.zoombadge.classList.contains("show")'));
  await ui.evaluate("send('zoom', { dir: 'reset' })");
  await waitFor(() => ui.evaluate('activeTab().zoom === 1'));
});

await check('у адресной строки есть своё меню', async () => {
  const [x, y] = await ui.evaluate('(() => { const b = el.url.getBoundingClientRect(); return [b.left + 60, b.top + b.height / 2]; })()');
  for (const type of ['mousePressed', 'mouseReleased']) {
    await ui.call('Input.dispatchMouseEvent', { type, x, y, button: 'right', buttons: type === 'mousePressed' ? 2 : 0, clickCount: 1 });
  }
  await waitFor(() => ui.evaluate("menuKind === 'input' && el.menu.querySelectorAll('.mi').length >= 7"));
  await ui.evaluate('closeMenu()');
});

await check('подсказки не перезапускают анимацию при наборе', async () => {
  await ui.evaluate('el.url.focus(); el.url.select()');
  for (const ch of 'тест') {
    await ui.call('Input.insertText', { text: ch });
    await sleep(120);
  }
  await waitFor(() => ui.evaluate("el.sheet.classList.contains('open')"));
  const rows = await ui.evaluate("[...el.suggestions.children].map((n) => n.className)");
  if (rows.some((c) => c === 'sug')) throw new Error(`строки снова анимируются: ${rows}`);
  await ui.evaluate("el.url.blur(); send('focus_content')");
});

await check('обои меняются', async () => {
  const before = await tabsCount();
  await ui.evaluate("send('set', { key: 'wallpaper', value: 'waves' }); send('new_tab')");
  await waitFor(() => ui.evaluate("document.body.dataset.wall === 'waves'"));
  await ui.evaluate("send('set', { key: 'wallpaper', value: 'mono' }); send('close_tab', { id: S.active })");
  // закрытие асинхронное: ждём, иначе следующая проверка посчитает вкладки неверно
  await waitFor(async () => (await tabsCount()) === before);
});

await check('настройка фотообоев предлагает предпросмотр, готово и отмену', async () => {
  await ui.evaluate("ui.wallpaperAdjustment({ id: 'e2e-preview', url: 'http://rb.localhost/wallpaper/default', previous: 'mono', fit: 'cover' })");
  await waitFor(() => ui.evaluate("!!document.querySelector('.wall-adjust-card[role=dialog]')"));
  await ui.evaluate("document.querySelector('.wall-adjust-fit button:nth-child(2)').click()");
  if (await ui.evaluate("document.querySelector('.wall-adjust-preview img').style.objectFit") !== 'contain') throw new Error('режим показа целого фото не применился');
  await ui.evaluate("document.querySelector('.wall-adjust-actions .primary').click(); send('set', { key: 'wallpaper_fit', value: 'cover' })");
  await waitFor(() => ui.evaluate("!document.querySelector('.wall-adjust')"));
});

await check('цвет браузера и вертикальные вкладки', async () => {
  await ui.evaluate("send('set', { key: 'accent', value: '#e5484d' }); send('set', { key: 'bar_style', value: 'vertical' })");
  await waitFor(() => ui.evaluate("document.body.classList.contains('bar-vertical') && lastChromeKey.startsWith('0|')"));
  const accent = await ui.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent')");
  if (!accent.includes('hsl')) throw new Error(`цвет не применился: ${accent}`);
  await ui.evaluate("send('set', { key: 'accent', value: '' }); send('set', { key: 'bar_style', value: 'classic' })");
  await waitFor(() => ui.evaluate("!document.body.classList.contains('bar-vertical') && lastChromeKey.endsWith('|0')"));
});

await check('свой цвет точно перекрашивает верхнюю панель и сбрасывается к теме', async () => {
  await ui.evaluate("send('set', { key: 'panel_color', value: '#da2f82' })");
  await waitFor(() => ui.evaluate("S.settings.panelColor === '#da2f82' && document.body.classList.contains('panel-custom')"));
  const color = await ui.evaluate("getComputedStyle(document.querySelector('#titlebar')).backgroundColor");
  if (color !== 'rgb(218, 47, 130)') throw new Error(`цвет верхней панели не применился: ${color}`);
  await ui.evaluate("send('set', { key: 'panel_color', value: '' })");
  await waitFor(() => ui.evaluate("!document.body.classList.contains('panel-custom')"));
});

await check('живые обои рисуются', async () => {
  const before = await tabsCount();
  await ui.evaluate("send('set', { key: 'wallpaper', value: 'particles' }); send('new_tab')");
  await waitFor(() => ui.evaluate("live.kind === 'particles' && live.items.length > 0"));
  await ui.evaluate("send('set', { key: 'wallpaper', value: 'mono' }); send('close_tab', { id: S.active })");
  await waitFor(async () => (await tabsCount()) === before);
});

await check('боковая панель открывается и закрывается', async () => {
  await ui.evaluate("send('toggle_panel')");
  await waitFor(async () => (await ui.evaluate('S.panelOpen')) && (await targets()).some((t) => t.title === 'Панель'));
  await ui.evaluate("send('toggle_panel')");
  await waitFor(async () => !(await ui.evaluate('S.panelOpen')));
});

await check('параметры по разделам и поиск по ним', async () => {
  await ui.evaluate("openHub('settings')");
  await waitFor(() => ui.evaluate("document.querySelectorAll('.setcat').length === 8"));
  await ui.evaluate("openSettingsCat('layout')");
  await waitFor(() => ui.evaluate("!!document.querySelector('.mybtn-add input')"));
  await ui.evaluate("document.querySelector('.mybtn-add input').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 80, clientY: 80 }))");
  await waitFor(() => ui.evaluate("menuKind === 'input' && layerKind === 'menu' && hubSection === 'settings'"));
  await ui.evaluate('closeMenu()');
  await waitFor(() => ui.evaluate("layerKind === 'hub' && hubSection === 'settings'"));
  await ui.evaluate("openSettingsCat('privacy')");
  await waitFor(() => ui.evaluate("[...document.querySelectorAll('.card h2')].some((h) => h.textContent === 'Пароли')"));
  await ui.evaluate("el.hubq.value = 'прозрачн'; el.hubq.dispatchEvent(new Event('input'))");
  await waitFor(() => ui.evaluate("document.querySelectorAll('.card .set').length === 1 && el.hublist.textContent.includes('Прозрачность панелей')"));
  await ui.evaluate("el.hubq.value = ''; closeHub()");
  await waitLayerClosed();
});

await check('поиск по параметрам находит сочетания клавиш', async () => {
  await ui.evaluate("openHub('settings')");
  await waitFor(() => ui.evaluate("document.querySelectorAll('.setcat').length === 8"));
  await ui.evaluate("el.hubq.value = 'ctrl+f'; el.hubq.dispatchEvent(new Event('input'))");
  // в редакторе клавиш остаётся только строка с этим сочетанием
  await waitFor(() => ui.evaluate("[...document.querySelectorAll('.keyrow kbd')].map((k) => k.textContent).join() === 'Ctrl+F'"));
  await ui.evaluate("el.hubq.value = ''; closeHub()");
  await waitLayerClosed();
});

await check('меню целиком внутри окна', async () => {
  await ui.evaluate('openMainMenu()');
  await waitFor(() => ui.evaluate("menuKind === 'main' && el.layer.classList.contains('open')"));
  await sleep(400); // ждём конца анимации появления
  const box = await ui.evaluate('(() => { const r = el.menu.getBoundingClientRect(); return [r.right, r.bottom, innerWidth, innerHeight]; })()');
  if (box[0] > box[2] || box[1] > box[3]) throw new Error(`меню вылезло за окно: ${box}`);
  await ui.evaluate('closeMenu()');
  await waitLayerClosed();
});

await check('дата на новой вкладке: месяц со строчной', async () => {
  const date = await ui.evaluate("getComputedStyle(el.date).textTransform + ' ' + el.date.textContent");
  if (!/^none [А-ЯЁ][а-яё]+, \d+ [а-яё]+$/.test(date)) throw new Error(`дата: ${date}`);
});

await check('заставки в параметрах не обрывают друг друга', async () => {
  await ui.evaluate("openHub('settings')");
  await waitFor(() => ui.evaluate("el.hub.offsetHeight > 200"));
  await ui.evaluate("playSplash('oxidize', true)");
  await sleep(600);
  await ui.evaluate("playSplash('screw', true)");
  await sleep(900); // первая уже закончилась бы, вторая ещё должна играть
  const cls = await ui.evaluate("document.getElementById('splash').className");
  if (cls !== 'show s-screw') throw new Error(`вторая заставка оборвалась: ${cls}`);
  await waitFor(() => ui.evaluate("!document.getElementById('splash').className"), 3000);
  await ui.evaluate('closeHub()');
  await waitLayerClosed();
});

await check('остров и свои кнопки на панели', async () => {
  await ui.evaluate("send('set', { key: 'bar_style', value: 'island' }); send('set', { key: 'buttons', value: [{ name: 'Тест', url: 'https://example.org/' }] })");
  await waitFor(() => ui.evaluate("document.body.classList.contains('bar-island') && document.querySelectorAll('#mybtns .mybtn').length === 1 && getComputedStyle($('#toolbar')).borderRadius !== '0px'"));
  // над страницей остров висит: форма окна интерфейса — полоса вкладок и сам остров
  await waitFor(() => ui.evaluate("document.body.classList.contains('island-float') && chromeShape().parts.length >= 2"));
  await ui.evaluate("send('set', { key: 'island_tabs', value: true })");
  await waitFor(() => ui.evaluate("document.body.classList.contains('island-tabs') && getComputedStyle(el.chrome).display === 'grid' && $('#urlbox').offsetWidth >= 200"));
  await ui.evaluate("send('set', { key: 'island_tabs', value: false }); send('set', { key: 'bar_style', value: 'classic' }); send('set', { key: 'buttons', value: [] })");
  await waitFor(() => ui.evaluate("!document.body.classList.contains('bar-island') && !document.querySelectorAll('#mybtns .mybtn').length && lastChromeKey.endsWith('|0')"));
});

await check('разделённый экран и группы вкладок', async () => {
  await waitFor(() => ui.evaluate('S.tabs.length === 1')).catch((e) => { throw new Error('шаг 1: ' + e.message); });
  await ui.evaluate(`if (activeTab()?.start) send('navigate', { text: ${JSON.stringify(FIXTURE)} })`);
  await waitFor(() => ui.evaluate(`activeTab()?.url === ${JSON.stringify(FIXTURE)} && !activeTab().loading`)).catch((e) => { throw new Error('шаг 1b: ' + e.message); });
  const first = await ui.evaluate('S.active');
  await ui.evaluate(`send('open', { url: ${JSON.stringify(FIXTURE + '#b')}, newTab: true })`);
  await waitFor(async () => (await targets()).some((t) => t.url === FIXTURE + '#b')).catch((e) => { throw new Error('шаг 2: ' + e.message); });
  await waitFor(() => ui.evaluate(`S.tabs.length === 2 && activeTab()?.url === ${JSON.stringify(FIXTURE + '#b')}`)).catch((e) => { throw new Error('шаг 2b: ' + e.message); });
  const second = await ui.evaluate('S.active');
  await ui.evaluate("send('split')");
  // В тестах окно свёрнуто и за пределами экрана, поэтому document.visibilityState
  // сообщает hidden даже у корректно показанных половин; проверяем состояние split в UI.
  await waitFor(() => ui.evaluate(`S.split?.left === ${second} && S.split?.right === ${first}`), 15000).catch((e) => { throw new Error('шаг 3: ' + e.message); });
  // закрыли активную половину — на экране остаётся вторая
  await ui.evaluate(`send('close_tab', { id: ${second} })`);
  await waitFor(() => ui.evaluate(`!S.split && S.active === ${first}`)).catch((e) => { throw new Error('шаг 4: ' + e.message); });
  // группы: вкладка, брошенная внутрь группы, вступает в неё
  for (const hash of ['#g1', '#g2']) {
    await ui.evaluate(`send('open', { url: ${JSON.stringify(FIXTURE + hash)}, newTab: true })`);
    await waitFor(async () => (await targets()).some((t) => t.url === FIXTURE + hash)).catch((e) => { throw new Error('шаг 5: ' + e.message); });
  }
  await waitFor(() => ui.evaluate('S.tabs.length === 3')).catch((e) => { throw new Error('шаг 6: ' + e.message); });
  const [, g1, g2] = await ui.evaluate('S.tabs.map((t) => t.id)');
  await ui.evaluate(`send('group_new', { id: ${g1} })`);
  await waitFor(() => ui.evaluate('S.groups.length === 1')).catch((e) => { throw new Error('шаг 7: ' + e.message); });
  await ui.evaluate('closeMenu()');
  await ui.evaluate(`send('group_add', { id: ${g2}, group: S.groups[0].id })`);
  await waitFor(() => ui.evaluate(`S.tabs.every((t) => (t.group !== 0) === (t.id !== ${first}))`)).catch((e) => { throw new Error('шаг 8: ' + e.message); });
  await ui.evaluate(`send('move_tab', { id: ${first}, index: 1 })`);
  await waitFor(() => ui.evaluate(`S.tabs[1].id === ${first} && S.tabs[1].group === S.groups[0].id`)).catch((e) => { throw new Error('шаг 9: ' + e.message); });
  await ui.evaluate(`send('group_remove', { id: ${first} })`);
  await waitFor(() => ui.evaluate(`S.tabs[1].group === 0`)).catch((e) => { throw new Error('шаг 10: ' + e.message); });
  // свернули группу с активной вкладкой — активна вкладка вне группы
  await ui.evaluate(`send('activate', { id: ${g2} }); send('group_edit', { group: S.groups[0].id, collapsed: true })`);
  await waitFor(() => ui.evaluate(`S.active === ${first}`)).catch((e) => { throw new Error('шаг 11: ' + e.message); });
  await ui.evaluate(`send('group_close', { group: S.groups[0].id })`);
  await waitFor(() => ui.evaluate(`S.tabs.length === 1 && !S.groups.length && S.active === ${first}`)).catch((e) => { throw new Error('шаг 12: ' + e.message); });
});

await check('узкий остров: адресная строка-кнопка раскрывается', async () => {
  await ui.evaluate("send('set', { key: 'bar_style', value: 'island' }); send('set', { key: 'island_width', value: 40 })");
  await waitFor(() => ui.evaluate("document.body.classList.contains('url-collapsed') && urlbox.offsetWidth < 50"));
  await ui.evaluate("urlbox.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))");
  await waitFor(() => ui.evaluate("urlbox.classList.contains('expanded') && urlbox.offsetWidth > 300"));
  await ui.evaluate("el.url.blur(); send('set', { key: 'island_width', value: 62 }); send('set', { key: 'bar_style', value: 'classic' })");
  await waitFor(() => ui.evaluate("!urlbox.classList.contains('expanded') && !document.body.classList.contains('url-collapsed')"));
});

await check('готовые раскладки, адрес во вкладке и «только сайт»', async () => {
  const server = createServer((req, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end('<title>Страница</title><p>текст</p>'); });
  await new Promise((r) => server.listen(8768, '127.0.0.1', r));
  try {
    await ui.evaluate("send('navigate', { text: 'http://127.0.0.1:8768/a' })");
    await waitFor(() => ui.evaluate("activeTab()?.url.includes(':8768/a') && !activeTab().start")).catch((e) => { throw new Error('шаг 1: ' + e.message); });
    // раскладка «Остров» одним щелчком и подсветка выбранной
    await ui.evaluate("settingsCat = 'layout'; openHub('settings')");
    await waitFor(() => ui.evaluate("document.querySelectorAll('.preset').length === 5")).catch((e) => { throw new Error('шаг 2: ' + e.message); });
    await ui.evaluate("[...document.querySelectorAll('.preset')].find((b) => b.textContent.startsWith('Остров')).click()");
    await waitFor(() => ui.evaluate("S.settings.barStyle === 'island' && !!S.settings.islandTabs")).catch((e) => { throw new Error('шаг 3: ' + e.message); });
    await waitFor(() => ui.evaluate("document.querySelector('.preset.on b')?.textContent === 'Остров'")).catch((e) => { throw new Error('шаг 4: ' + e.message); });
    await ui.evaluate("closeHub(); send('set', { key: 'bar_style', value: 'classic' }); send('set', { key: 'island_tabs', value: false })");
    await waitFor(() => ui.evaluate("!layerKind"));
    // адрес во вкладке: строки нет, вкладка показывает адрес, Ctrl+L раскрывает ввод
    await ui.evaluate("send('set', { key: 'url_in_tab', value: true })");
    await waitFor(() => ui.evaluate("document.body.classList.contains('url-in-tab') && getComputedStyle(urlbox).display === 'none'")).catch((e) => { throw new Error('шаг 5: ' + e.message); });
    await waitFor(() => ui.evaluate("document.querySelector('.tab.active .title').textContent.includes('127.0.0.1:8768/a')")).catch((e) => { throw new Error('шаг 6: ' + e.message); });
    await ui.evaluate("ui.focusUrl()"); // как Ctrl+L
    await waitFor(() => ui.evaluate("urlbox.classList.contains('expanded') && urlbox.offsetWidth > 300")).catch((e) => { throw new Error('шаг 7: ' + e.message); });
    // в неактивном тестовом окне blur не приходит — закрываем подсказки и строку сами
    await ui.evaluate("el.url.blur(); closeSheet(); collapseUrl(); send('set', { key: 'url_in_tab', value: false })");
    await waitFor(() => ui.evaluate("!document.body.classList.contains('url-in-tab') && getComputedStyle(urlbox).display !== 'none'")).catch((e) => { throw new Error('шаг 8: ' + e.message); });
    // «только сайт»: панели — невидимая полоска, сайт с самого верха
    await ui.evaluate("send('site_only')");
    await waitFor(() => ui.evaluate("S.siteOnly && document.body.classList.contains('site-only') && window.__rbShape <= 6")).catch(async (e) => { throw new Error('шаг 9: ' + e.message); });
    await ui.evaluate("send('site_only')");
    await waitFor(() => ui.evaluate("!S.siteOnly && window.__rbShape > 60")).catch((e) => { throw new Error('шаг 10: ' + e.message); });
  } finally {
    server.close();
  }
});

await check('адресная строка исправляет раскладку и опечатки', async () => {
  await ui.evaluate("ui.focusUrl(); el.url.value = 'ghbdtn'; el.url.dispatchEvent(new Event('input', { bubbles: true }))");
  await waitFor(() => ui.evaluate("suggestRows[0]?.fix && suggestRows[0].url === 'привет' && selected === 0"));
  await ui.evaluate("el.url.value = 'пртвет'; el.url.dispatchEvent(new Event('input', { bubbles: true }))");
  await waitFor(() => ui.evaluate("suggestRows[0]?.fix && suggestRows[0].url === 'привет'"));
  await ui.evaluate("el.url.value = 'привет'; el.url.dispatchEvent(new Event('input', { bubbles: true }))");
  await waitFor(() => ui.evaluate("suggestRows.length > 0 && !suggestRows[0].fix"));
  await ui.evaluate("el.url.value = ''; el.url.blur(); closeSheet()");
});

await check('тема AMOLED и прозрачные панели', async () => {
  await ui.evaluate("send('set', { key: 'theme', value: 'amoled' }); send('set', { key: 'glass', value: 40 })");
  await waitFor(() => ui.evaluate("document.body.classList.contains('amoled') && document.body.classList.contains('glass') && getComputedStyle(document.body).getPropertyValue('--bg').trim() === '#000000'"));
  await ui.evaluate("send('set', { key: 'theme', value: 'dark' }); send('set', { key: 'glass', value: 0 })");
  await waitFor(() => ui.evaluate("!document.body.classList.contains('amoled') && !document.body.classList.contains('glass')"));
});

await check('плагины применяют только декларативную тему, обои и виджеты', async () => {
  const old = await ui.evaluate("JSON.stringify(S.plugins || [])");
  const oldWall = await ui.evaluate('S.settings.wallpaper');
  await ui.evaluate(`S.plugins = [{ id: 'e2e-pack', name: 'E2E pack', enabled: true, theme: { accent: '#d88b68', background: '#17151b' }, wallpaper: { name: 'E2E gradient', angle: 135, colors: ['#49364f', '#202333'] }, splash: { title: 'E2E splash', subtitle: 'Проверка', colors: ['#49364f', '#202333'], duration_ms: 2200 }, widgets: [{ id: 'hello', title: 'Приветствие', text: 'Тестовый виджет', url: 'https://example.org/' }] }]; S.settings.wallpaper = 'plugin:e2e-pack'; appearanceKey = null; wallKey = null; applyAppearance(S.settings); renderWallpaper()`);
  await waitFor(() => ui.evaluate("document.body.dataset.wall === 'plugin' && document.getElementById('wall').style.backgroundImage.includes('linear-gradient')"));
  const text = await ui.evaluate("renderWidget({ id: 'e2e-widget', kind: 'plugin', pluginId: 'e2e-pack', widgetId: 'hello' }).textContent");
  if (!text.includes('Тестовый виджет') || !text.includes('Приветствие')) throw new Error('виджет не отрисовался: ' + text);
  await ui.evaluate("playSplash('plugin:e2e-pack', true); document.querySelector('#splash').onmousedown();");
  await ui.evaluate(`S.plugins = ${old}; S.settings.wallpaper = ${JSON.stringify(oldWall)}; appearanceKey = null; wallKey = null; applyAppearance(S.settings); renderStart()`);
});

await check('менеджер паролей сохраняет и подставляет пароль', async () => {
  const page = '<!doctype html><meta charset="utf-8"><title>Вход</title><form action="/done"><input id="u" type="email"><input id="p" type="password"><button id="go">Войти</button></form>';
  const server = createServer((req, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(req.url.startsWith('/done') ? '<title>Готово</title>ok' : page); });
  await new Promise((r) => server.listen(8766, '127.0.0.1', r));
  try {
    await ui.evaluate("send('navigate', { text: 'http://127.0.0.1:8766/login' })");
    let login = await connect((t) => t.url.includes(':8766/login'));
    await waitFor(() => login.evaluate("!!document.getElementById('go')"));
    await login.evaluate("document.getElementById('u').value = 'e2e@test.local'; document.getElementById('p').value = 'e2e-Пароль-1'; document.getElementById('go').click()");
    login.close();
    await waitFor(() => ui.evaluate("!!pwOffer && menuKind === 'pwsave'"));
    await ui.evaluate("document.querySelector('.pw-acts .primary').click()");
    await waitFor(() => ui.evaluate("(S.logins || []).some((l) => l.username === 'e2e@test.local')"));
    await ui.evaluate("send('navigate', { text: 'http://127.0.0.1:8766/login' })");
    await waitFor(() => ui.evaluate("(S.pwHere || []).length === 1 && pwkey.classList.contains('show')"));
    await ui.evaluate("send('pw_fill', { index: S.pwHere[0][0] })");
    login = await connect((t) => t.url.includes(':8766/login'));
    const filled = await waitFor(() => login.evaluate("document.getElementById('p').value === 'e2e-Пароль-1' && document.getElementById('u').value"));
    login.close();
    if (filled !== 'e2e@test.local') throw new Error(`подставилось не то: ${filled}`);
    await ui.evaluate("send('pw_delete', { index: S.pwHere[0][0] }); send('navigate', { text: " + JSON.stringify(FIXTURE) + " })");
    await waitFor(() => ui.evaluate("!(S.logins || []).length"));
  } finally {
    server.close();
  }
});

await check('синхронизация: код связки, обмен с телефоном по сети, диск WebDAV', async () => {
  let stage = 0;
  try {
  await ui.evaluate("accountErrorText = ''; pairInfo = null; send('sync_enable')");
  stage = 1; await waitFor(() => ui.evaluate("(S.account || {}).on === true"));
  await ui.evaluate("send('sync_pair')");
  stage = 2; const code = await waitFor(() => ui.evaluate("pairInfo && pairInfo.code"));
  if (!code.startsWith('RBSYNC1.')) throw new Error('код связки: ' + code);
  if (!(await ui.evaluate("pairInfo.svg.includes('<svg')"))) throw new Error('нет QR-кода');
  const pair = JSON.parse(Buffer.from(code.slice(8).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
  const key = Buffer.from(pair.k, 'base64');
  const seal = (bundle) => {
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    const data = Buffer.concat([cipher.update(JSON.stringify(bundle)), cipher.final(), cipher.getAuthTag()]);
    return JSON.stringify({ format: 'rust-browser-sync/2', group: pair.g, nonce: nonce.toString('base64'), data: data.toString('base64') });
  };
  const open = (text) => {
    const env = JSON.parse(text);
    const raw = Buffer.from(env.data, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(env.nonce, 'base64'));
    decipher.setAuthTag(raw.subarray(raw.length - 16));
    return JSON.parse(Buffer.concat([decipher.update(raw.subarray(0, raw.length - 16)), decipher.final()]).toString());
  };
  const base = `http://127.0.0.1:${pair.p}`;
  // чужая связка — отказ
  const stranger = await fetch(base + '/rb-rev', { headers: { 'X-RB-Group': 'not-our-group' } });
  if (stranger.status !== 403) throw new Error('чужого пустили: ' + stranger.status);
  // «телефон» приносит закладку и вкладку для компьютера
  const before = await tabsCount();
  const phone = {
    sections: {
      bookmarks: [{ url: 'https://e2e-phone.example/', title: 'С телефона' }],
      sent_tabs: [{ id: 'e2e-tab-1', url: 'https://example.org/#from-phone', title: 'С телефона', from: 'E2E Phone', to: 'pc', time: Math.floor(Date.now() / 1000) }],
    },
    device: 'E2E Phone', id: 'e2ephone', time: Math.floor(Date.now() / 1000),
  };
  const answer = await fetch(base + '/rb-sync', { method: 'POST', headers: { 'X-RB-Group': pair.g }, body: seal(phone) });
  if (answer.status !== 200) throw new Error('обмен: ' + answer.status);
  const merged = open(await answer.text());
  if (!merged.sections.bookmarks.some((b) => b.url === 'https://e2e-phone.example/')) throw new Error('закладка телефона не слилась');
  if (merged.sections.history) throw new Error('телефону ушли лишние разделы');
  // перехваченный старый пакет не принимается
  const replay = await fetch(base + '/rb-sync', { method: 'POST', headers: { 'X-RB-Group': pair.g }, body: seal({ ...phone, time: phone.time - 600 }) });
  if (replay.status !== 403) throw new Error('старый пакет приняли: ' + replay.status);
  stage = 3; await waitFor(async () => (await tabsCount()) === before + 1);
  stage = 4; await waitFor(() => ui.evaluate("(S.account.peers || []).some((p) => p.name === 'E2E Phone')"));
  // диск WebDAV: маленький сервер с паролем
  const files = new Map();
  const dav = createServer((req, res) => {
    if (req.headers.authorization !== 'Basic ' + Buffer.from('e2e:секрет').toString('base64')) { res.writeHead(401); return res.end(); }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      if (req.method === 'PUT') { files.set(req.url, Buffer.concat(chunks)); res.writeHead(201); return res.end(); }
      const file = files.get(req.url);
      if (!file) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { ETag: '"' + file.length + '"', 'Content-Length': file.length });
      res.end(req.method === 'HEAD' ? undefined : file);
    });
  });
  await new Promise((r) => dav.listen(0, '127.0.0.1', r));
  try {
    const url = `http://127.0.0.1:${dav.address().port}/dav`;
    await ui.evaluate(`accountErrorText = ''; send('sync_webdav', { url: ${JSON.stringify(url)}, user: 'e2e', pass: 'неверный' })`);
    stage = 5; await waitFor(() => ui.evaluate("accountErrorText.includes('логин')"), 15000);
    await ui.evaluate(`send('sync_webdav', { url: ${JSON.stringify(url)}, user: 'e2e', pass: 'секрет' })`);
    stage = 6; await waitFor(() => ui.evaluate("!!(S.account.webdav && S.account.webdav.synced)"), 20000, 300);
    const stored = files.get(`/dav/rust-browser-${pair.g}.rbsync`);
    if (!stored) throw new Error('на диск ничего не записалось');
    if (stored.toString().includes('e2e-phone')) throw new Error('на диске открытый текст');
    const onDisk = open(stored.toString());
    if (!onDisk.sections.bookmarks.some((b) => b.url === 'https://e2e-phone.example/')) throw new Error('на диске нет закладки');
    if (!onDisk.sections.history) throw new Error('на диске нет журнала');
  } finally {
    dav.close();
    await ui.evaluate("send('account_logout'); send('close_tab', { id: S.tabs[S.tabs.length - 1].id })");
  }
  await waitFor(() => ui.evaluate('!(S.account || {}).on'));
  } catch (e) { throw new Error(`шаг ${stage}: ${e.message}`); }
});

await check('uBlock Origin Lite установлен и блокирует рекламу', async () => {
  await waitFor(() => ui.evaluate('!!S.ubolId'), 30000, 500);
  const page = await connect((t) => t.title === 'Тестовая страница');
  const failed = new Map();
  const urls = new Map();
  page.on((m) => {
    if (m.method === 'Network.requestWillBeSent') urls.set(m.params.requestId, m.params.request.url);
    if (m.method === 'Network.loadingFailed') failed.set(urls.get(m.params.requestId), m.params.errorText);
  });
  await page.call('Network.enable');
  // домен из фильтров uBlock, которого нет в собственном списке браузера
  await page.evaluate("fetch('https://0019x.com/x.js', { mode: 'no-cors' }).catch(() => 0)");
  await waitFor(() => [...failed.keys()].some((u) => u?.includes('0019x.com')), 8000);
  const error = [...failed].find(([u]) => u?.includes('0019x.com'))[1];
  page.close();
  if (!error.includes('BLOCKED_BY_CLIENT')) throw new Error(`запрос не заблокирован: ${error}`);
});

await check('повторный запуск передаёт адрес открытому окну', async () => {
  const before = await tabsCount();
  const started = Date.now();
  const child = spawn(EXE, [FIXTURE + '#second'], { env: process.env, stdio: 'ignore' });
  const code = await new Promise((r) => child.on('exit', r));
  if (code !== 0) throw new Error(`второй запуск завершился с кодом ${code}`);
  if (Date.now() - started > 3000) throw new Error('второй запуск закрывался слишком долго');
  await waitFor(async () => (await tabsCount()) === before + 1);
});

const failedCount = results.filter((r) => !r.ok).length;
writeFileSync(join(artifactDir, 'e2e-results.json'), JSON.stringify({ checks: results, failed: failedCount }, null, 2));
if (failedCount && !existsSync(join(artifactDir, 'e2e-failure.png'))) {
  try {
    await ui.call('Page.enable');
    const shot = await ui.call('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    if (shot?.data) writeFileSync(join(artifactDir, 'e2e-failure.png'), Buffer.from(shot.data, 'base64'));
  } catch (error) { console.error('Не удалось сохранить скриншот сбоя:', error.message); }
}
ui.close();
console.log(`\nИтого: ${results.length - failedCount} из ${results.length} проверок пройдено`);
process.exit(failedCount ? 1 : 0);
