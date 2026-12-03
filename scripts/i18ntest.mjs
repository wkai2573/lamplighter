// Language detection, priority, persistence and the settings-panel switch, observed from outside the page.
// Needs the dev server: bun run dev, then bun scripts/i18ntest.mjs (BASE=http://localhost:800x/ if not 8000,
// BROWSER=<path to a Chromium-based browser> if Edge will not launch).
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });

const base = process.env.BASE || 'http://localhost:8000/';
const browser = await puppeteer.launch({
  executablePath: process.env.BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  headless: 'new',
  args: ['--use-angle=d3d11', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'],
  defaultViewport: { width: 1280, height: 720 },
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EXPECT = {
  'zh-Hant': { title: '守燈人 · The Lamplighter', lt: '守燈人', lmsg: '點燃燈芯……', main: '守燈人', sub: 'The Lamplighter', start: '開始旅程', langRow: '語　言' },
  en: { title: 'The Lamplighter · 守燈人', lt: 'The Lamplighter', lmsg: 'Lighting the wick…', main: 'The Lamplighter', sub: '守燈人', start: 'Begin the Journey', langRow: 'Language' },
  ja: { title: '灯守り · The Lamplighter', lt: '灯守り', lmsg: '灯芯に火をともす……', main: '灯守り', sub: 'The Lamplighter', start: '旅をはじめる', langRow: '言　語' },
};

let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '  → ' + detail}`);
};

// Each case runs in its own browser context, so localStorage starts empty.
// navLangs fakes the browser's preferred-language list before any page script runs.
async function open({ query = '', settings = null, navLangs = ['fr-FR'] } = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const logs = [];
  page.on('pageerror', (e) => logs.push(e.message));
  await page.evaluateOnNewDocument((langs) => {
    Object.defineProperty(Navigator.prototype, 'languages', { get: () => langs });
    Object.defineProperty(Navigator.prototype, 'language', { get: () => langs[0] });
    // record every text the loading message shows, starting from the static markup
    window.__lmsgLog = [];
    new MutationObserver(() => {
      const t = document.querySelector('#loading .lmsg')?.textContent;
      if (t && window.__lmsgLog[window.__lmsgLog.length - 1] !== t) window.__lmsgLog.push(t);
    }).observe(document, { subtree: true, childList: true, characterData: true });
  }, navLangs);
  if (settings) {
    await page.goto(base + 'style.css');
    await page.evaluate((s) => localStorage.setItem('lamplighter.settings', JSON.stringify(s)), settings);
  }
  await page.goto(base + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#title .t-main'), { timeout: 30000 });
  return { ctx, page, logs };
}

const pageState = (page) =>
  page.evaluate(() => ({
    lang: document.documentElement.lang,
    title: document.title,
    lt: document.querySelector('#loading .lt').textContent,
    lmsg: window.__lmsgLog,
    main: document.querySelector('#title .t-main').textContent,
    sub: document.querySelector('#title .t-sub').textContent,
    stored: localStorage.getItem('lamplighter.settings'),
  }));

function expectLang(name, s, lang) {
  const e = EXPECT[lang];
  check(`${name}: <html lang> = ${lang}`, s.lang === lang, s.lang);
  check(`${name}: 分頁標題`, s.title === e.title, s.title);
  check(`${name}: 載入畫面標題`, s.lt === e.lt, s.lt);
  check(`${name}: 載入畫面訊息`, s.lmsg.includes(e.lmsg), JSON.stringify(s.lmsg));
  check(`${name}: 標題大字與小字`, s.main === e.main && s.sub === e.sub, `${s.main} / ${s.sub}`);
}

const menuTexts = (page) => page.$$eval('#title .menu .mi', (els) => els.map((e) => e.textContent));
const storedLang = (s) => (s.stored ? JSON.parse(s.stored).lang : undefined);

// ---------------------------------------------------------------- three ways in, with full load
for (const [name, opts, lang] of [
  ['網址參數', { query: '?lang=en' }, 'en'],
  ['設定', { settings: { lang: 'ja' } }, 'ja'],
  ['瀏覽器語言', { navLangs: ['ja-JP', 'en-US'] }, 'ja'],
]) {
  const { ctx, page, logs } = await open(opts);
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(1500);
  expectLang(name, await pageState(page), lang);
  const menu = await menuTexts(page);
  check(`${name}: 標題選單`, menu[0] === EXPECT[lang].start, JSON.stringify(menu));
  await page.screenshot({ path: `shots/i18n_title_${lang}_${opts.query ? 'url' : opts.settings ? 'settings' : 'nav'}.png` });
  check(`${name}: 無頁面錯誤`, logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- priority and mapping (no need to wait for the world)
for (const [name, opts, lang] of [
  ['網址參數蓋過設定', { query: '?lang=en', settings: { lang: 'ja' }, navLangs: ['zh-TW'] }, 'en'],
  ['設定蓋過瀏覽器語言', { settings: { lang: 'ja' }, navLangs: ['en-US'] }, 'ja'],
  ['偏好清單取第一個支援的語言', { navLangs: ['fr-FR', 'ko', 'en-GB', 'ja'] }, 'en'],
  ['zh-CN 對應繁體中文', { navLangs: ['zh-CN'] }, 'zh-Hant'],
  ['不支援的語言退回英文', { navLangs: ['fr-FR', 'ko-KR'] }, 'en'],
  ['無效的網址參數往下判斷', { query: '?lang=xx', navLangs: ['ja'] }, 'ja'],
]) {
  const { ctx, page } = await open(opts);
  const s = await pageState(page);
  check(`${name}: <html lang> = ${lang}`, s.lang === lang, s.lang);
  check(`${name}: 標題大字`, s.main === EXPECT[lang].main, s.main);
  await ctx.close();
}

// ---------------------------------------------------------------- the URL parameter is never stored
{
  const { ctx, page } = await open({ query: '?lang=ja', navLangs: ['en-US'] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(1500);
  // title (no save): 開始旅程 / 設定 / 操作說明 → open settings, then nudge the master volume so settings get saved
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await sleep(500);
  await page.keyboard.press('ArrowLeft');
  await sleep(200);
  const s = await pageState(page);
  check('網址參數不寫入設定: 設定已存檔', !!s.stored, s.stored);
  check('網址參數不寫入設定: 沒有語言欄位', storedLang(s) === undefined, s.stored);
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('#title .t-main'));
  check('網址參數不寫入設定: 下次不帶參數時用瀏覽器語言', (await pageState(page)).lang === 'en');
  await ctx.close();
}

// ---------------------------------------------------------------- switching in the settings panel
{
  const { ctx, page, logs } = await open({ navLangs: ['zh-TW'] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(1500);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await sleep(500);
  const rows = () => page.$$eval('.panel .rows .row', (els) => els.map((e) => [...e.children].map((c) => c.textContent)));
  const before = await rows();
  const langIdx = before.findIndex((r) => r[0] === EXPECT['zh-Hant'].langRow);
  check('設定面板: 語言列在返回之前', langIdx >= 0 && langIdx === before.length - 2, JSON.stringify(before));
  check('設定面板: 語言列顯示目前語言', before[langIdx]?.[1] === '繁體中文', JSON.stringify(before[langIdx]));
  // the language row sits right above 返回: up twice from the first row wraps to it
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  await sleep(300);
  let s = await pageState(page);
  let after = await rows();
  check('切換到英文: <html lang>', s.lang === 'en', s.lang);
  check('切換到英文: 分頁標題', s.title === EXPECT.en.title, s.title);
  check('切換到英文: 標題大字立即改變', s.main === EXPECT.en.main, s.main);
  check('切換到英文: 語言列立即重繪', after[langIdx]?.[0] === EXPECT.en.langRow && after[langIdx]?.[1] === 'English', JSON.stringify(after[langIdx]));
  check('切換到英文: 面板後方的標題選單立即重繪', (await menuTexts(page))[0] === EXPECT.en.start, JSON.stringify(await menuTexts(page)));
  check('切換到英文: 設定已寫入', storedLang(s) === 'en', s.stored);
  await page.screenshot({ path: 'shots/i18n_settings_en.png' });
  await page.keyboard.press('ArrowRight');
  await sleep(300);
  after = await rows();
  check('再切換: 循環到日本語', after[langIdx]?.[1] === '日本語' && (await pageState(page)).lang === 'ja', JSON.stringify(after[langIdx]));
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await sleep(300);
  after = await rows();
  check('再切換: 循環回英文', after[langIdx]?.[1] === 'English', JSON.stringify(after[langIdx]));
  await page.keyboard.press('Escape');
  await sleep(400);
  check('返回標題: 選單為英文', (await menuTexts(page))[0] === EXPECT.en.start, JSON.stringify(await menuTexts(page)));
  check('無頁面錯誤', logs.length === 0, logs.join(' | '));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(1500);
  s = await pageState(page);
  check('重新載入後語言不變', s.lang === 'en' && s.main === EXPECT.en.main, `${s.lang} ${s.main}`);
  check('重新載入後選單為英文', (await menuTexts(page))[0] === EXPECT.en.start, JSON.stringify(await menuTexts(page)));
  await ctx.close();
}

await browser.close();
console.log(failed ? `\n${failed} 項失敗` : '\n全部通過');
process.exit(failed ? 1 : 0);
