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

// Text of the open panel. A row is [label, value], or [label] for volume bars and plain buttons.
const panelState = (page) =>
  page.evaluate(() => {
    const box = document.querySelector('.panel:not(.hidden) .box');
    if (!box) return null;
    const row = (e) => {
      if (!e.children.length) return [e.textContent];
      const label = e.children[0].textContent;
      return e.querySelector('.bar') ? [label] : [label, e.children[1].textContent];
    };
    return {
      heading: box.querySelector('h2').textContent,
      rows: [...box.querySelectorAll('.rows .row')].map(row),
      keys: [...box.querySelectorAll('.keys tr')].map((tr) => [...tr.children].map((td) => td.textContent.trim())),
      notes: [...box.querySelectorAll('.note')].map((e) => e.textContent),
    };
  });

const PANELS = {
  'zh-Hant': {
    settings: {
      heading: '設　定',
      rows: [['主音量'], ['音　樂'], ['音　效'], ['環境音'], ['畫　質', '高'], ['畫面震動', '開'], ['語　言', '繁體中文'], ['返　回']],
      keys: [],
      notes: ['← → 調整　·　Esc 返回'],
    },
    pause: { heading: '暫　停', rows: [['繼　續'], ['設　定'], ['操作說明'], ['回到標題']], keys: [], notes: [] },
    controls: {
      heading: '操作說明',
      rows: [['返　回']],
      keys: [
        ['AD / ←→', '移動'],
        ['空白鍵 / W', '跳躍（長按跳得更高）'],
        ['S + 空白鍵', '從木板上落下'],
        ['Shift / 滑鼠右鍵', '高舉提燈：照得更遠，驅退暗影，燈油消耗加快'],
        ['F / 滑鼠左鍵', '光爆：消耗燈油，驅散周圍的暗影'],
        ['E', '點亮石燈（存檔點，補滿燈油）'],
        ['Esc', '暫停'],
        ['M', '靜音'],
      ],
      notes: ['也支援遊戲手把　·　建議戴上耳機'],
    },
  },
  en: {
    settings: {
      heading: 'Settings',
      rows: [['Master Volume'], ['Music'], ['Sound Effects'], ['Ambience'], ['Graphics', 'High'], ['Screen Shake', 'On'], ['Language', 'English'], ['Back']],
      keys: [],
      notes: ['← → Adjust · Esc Back'],
    },
    pause: { heading: 'Paused', rows: [['Resume'], ['Settings'], ['Controls'], ['Return to Title']], keys: [], notes: [] },
    controls: {
      heading: 'Controls',
      rows: [['Back']],
      keys: [
        ['AD / ←→', 'Move'],
        ['Space / W', 'Jump (hold to jump higher)'],
        ['S + Space', 'Drop down through planks'],
        ['Shift / Right Click', 'Raise the lantern: reaches farther, repels Shadows, burns more oil'],
        ['F / Left Click', 'Flare: burn oil, scatter Shadows'],
        ['E', 'Light a stone lantern (saves progress, refills oil)'],
        ['Esc', 'Pause'],
        ['M', 'Mute'],
      ],
      notes: ['Gamepad supported · Headphones recommended'],
    },
  },
  ja: {
    settings: {
      heading: '設　定',
      rows: [['主音量'], ['音　楽'], ['効果音'], ['環境音'], ['画　質', '高'], ['画面の揺れ', 'オン'], ['言　語', '日本語'], ['戻　る']],
      keys: [],
      notes: ['← → 調整　·　Esc 戻る'],
    },
    pause: { heading: '一時停止', rows: [['再　開'], ['設　定'], ['操作説明'], ['タイトルへ']], keys: [], notes: [] },
    controls: {
      heading: '操作説明',
      rows: [['戻　る']],
      keys: [
        ['AD / ←→', '移動'],
        ['スペース / W', 'ジャンプ（長押しで高く跳ぶ）'],
        ['S + スペース', '板の足場から降りる'],
        ['Shift / 右クリック', 'ランタンを掲げる：遠くまで照らして影を退けるが、油の減りが速くなる'],
        ['F / 左クリック', '閃光：油を使い、周りの影を追い払う'],
        ['E', '石灯籠に火を灯す（記録と油の補充）'],
        ['Esc', '一時停止'],
        ['M', 'ミュート'],
      ],
      notes: ['ゲームパッドにも対応　·　ヘッドホン推奨'],
    },
  },
};

function expectPanel(name, actual, panel, lang) {
  const want = PANELS[lang][panel];
  for (const part of ['heading', 'rows', 'keys', 'notes']) {
    check(`${name}: ${part}`, JSON.stringify(actual?.[part]) === JSON.stringify(want[part]), JSON.stringify(actual?.[part]));
  }
  // language names are written in their own script; everything else in an English panel must be free of full-width spaces
  if (lang === 'en') check(`${name}: 英文不使用全形空格`, !!actual && !JSON.stringify(actual).includes('　'), JSON.stringify(actual));
}

// Moves the selection down from the first row of a freshly opened panel, confirms, and waits for the redraw.
async function choose(page, index) {
  for (let i = 0; i < index; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await sleep(500);
}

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
  expectPanel('設定面板（中文）', await panelState(page), 'settings', 'zh-Hant');
  // the language row sits right above 返回: up twice from the first row wraps to it
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  await sleep(300);
  let s = await pageState(page);
  let after = await rows();
  expectPanel('切換到英文: 設定面板當場重繪', await panelState(page), 'settings', 'en');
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
  expectPanel('切換到日文: 設定面板當場重繪', await panelState(page), 'settings', 'ja');
  await page.screenshot({ path: 'shots/i18n_settings_ja.png' });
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

// ---------------------------------------------------------------- pause and controls panels, switching mid-game
{
  // skip=1 drops straight into play, where Esc opens the pause panel
  const { ctx, page, logs } = await open({ query: '?skip=1', navLangs: ['zh-TW'] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(1500);
  await page.keyboard.press('Escape');
  await sleep(600);
  for (const [i, lang] of ['zh-Hant', 'en', 'ja'].entries()) {
    if (i > 0) {
      // pause → settings, one step to the right on the language row, back to pause
      await choose(page, 1);
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowRight');
      await sleep(300);
      await page.keyboard.press('Escape');
      await sleep(500);
    }
    expectPanel(`暫停面板（${lang}）`, await panelState(page), 'pause', lang);
    await page.screenshot({ path: `shots/i18n_pause_${lang}.png` });
    await choose(page, 2);
    expectPanel(`操作說明面板（${lang}）`, await panelState(page), 'controls', lang);
    await page.screenshot({ path: `shots/i18n_controls_${lang}.png` });
    await page.keyboard.press('Escape');
    await sleep(500);
  }
  check('暫停與操作說明: 無頁面錯誤', logs.length === 0, logs.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(failed ? `\n${failed} 項失敗` : '\n全部通過');
process.exit(failed ? 1 : 0);
