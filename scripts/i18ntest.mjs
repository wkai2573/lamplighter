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
        ['Shift / Right Click', 'Raise the lantern: reaches farther, repels the Shadows, burns more oil'],
        ['F / Left Click', 'Flare: burn oil, scatter the Shadows'],
        ['E', 'Light a stone lantern (saves game, refills oil)'],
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

// every message build() shows, in order; the static first line set by the inline script comes before these
const LOAD_STEPS = {
  'zh-Hant': ['整理山路……', '種下松林……', '搭起木橋……', '引來潮水……', '喚醒螢火……', '點燃燈芯……', '準備旅程……'],
  en: ['Clearing the mountain path…', 'Planting the pine woods…', 'Raising the wooden bridge…', 'Drawing in the tide…', 'Waking the fireflies…', 'Lighting the wick…', 'Preparing the journey…'],
  ja: ['山道を整える……', '松林を植える……', '木の橋を架ける……', '潮を呼び込む……', '蛍を目覚めさせる……', '灯芯に火をともす……', '旅支度をととのえる……'],
};
function expectLoadSteps(name, s, lang) {
  const steps = s.lmsg.slice(-LOAD_STEPS[lang].length);
  check(`${name}: 載入過程各段訊息`, JSON.stringify(steps) === JSON.stringify(LOAD_STEPS[lang]), JSON.stringify(s.lmsg));
}

// ---------------------------------------------------------------- three ways in, with full load
for (const [name, opts, lang] of [
  ['網址參數', { query: '?lang=en' }, 'en'],
  ['設定', { settings: { lang: 'ja' } }, 'ja'],
  ['瀏覽器語言', { navLangs: ['ja-JP', 'en-US'] }, 'ja'],
  ['瀏覽器語言（中文）', { navLangs: ['zh-TW'] }, 'zh-Hant'],
]) {
  const { ctx, page, logs } = await open(opts);
  const via = opts.query ? 'url' : opts.settings ? 'settings' : 'nav';
  // the loading screen is still up while the world builds
  await page.screenshot({ path: `shots/i18n_loading_${lang}_${via}.png` });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(1500);
  const loaded = await pageState(page);
  expectLang(name, loaded, lang);
  expectLoadSteps(name, loaded, lang);
  const menu = await menuTexts(page);
  check(`${name}: 標題選單`, menu[0] === EXPECT[lang].start, JSON.stringify(menu));
  await page.screenshot({ path: `shots/i18n_title_${lang}_${via}.png` });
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
  await page.screenshot({ path: 'shots/i18n_settings_zh-Hant.png' });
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

// ---------------------------------------------------------------- in-game hints and interaction prompts
// ?skip=1&x=… drops the player at a place where a given hint shows. Expected values are spelled out here,
// not read from the string tables, so a wrong translation fails the test instead of passing against itself.
const hintState = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('#hud .hint');
    if (!el || el.classList.contains('hidden')) return null;
    return {
      keys: [...el.querySelectorAll('kbd')].map((k) => k.textContent),
      or: [...el.querySelectorAll('.or')].map((o) => o.textContent),
      text: el.lastElementChild.textContent,
    };
  });
const promptState = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('#hud .prompt');
    if (!el || el.classList.contains('hidden')) return null;
    return { keys: [...el.querySelectorAll('kbd')].map((k) => k.textContent), text: el.textContent };
  });
const waitFor = async (fn, timeout = 8000) => {
  const end = Date.now() + timeout;
  for (;;) {
    const v = await fn();
    if (v || Date.now() > end) return v;
    await sleep(150);
  }
};

// [x where it shows, expected hint] per language; the first entry is the very first hint of a new journey
const HINTS = {
  'zh-Hant': [
    [-1.2, { keys: ['A', 'D'], or: [], text: '移動' }],
    [16, { keys: ['空白鍵'], or: [], text: '跳躍　長按跳得更高' }],
    [105, { keys: ['Shift', '滑鼠右鍵'], or: ['或'], text: '按住高舉提燈　照得更遠，燈油消耗更快' }],
    [240, { keys: ['F', '滑鼠左鍵'], or: ['或'], text: '光爆　消耗燈油，驅散暗影' }],
    [560, { keys: ['Shift', '滑鼠右鍵'], or: ['或'], text: '高舉提燈，讓晶石顯形' }],
  ],
  en: [
    [-1.2, { keys: ['A', 'D'], or: [], text: 'Move' }],
    [16, { keys: ['Space'], or: [], text: 'Jump · hold to jump higher' }],
    [105, { keys: ['Shift', 'Right Click'], or: ['or'], text: 'Hold to raise the lantern · it reaches farther but burns more oil' }],
    [240, { keys: ['F', 'Left Click'], or: ['or'], text: 'Flare · burns oil, scatters the Shadows' }],
    [560, { keys: ['Shift', 'Right Click'], or: ['or'], text: 'Raise the lantern to reveal the crystals' }],
  ],
  ja: [
    [-1.2, { keys: ['A', 'D'], or: [], text: '移動' }],
    [16, { keys: ['スペース'], or: [], text: 'ジャンプ　長押しでさらに高く' }],
    [105, { keys: ['Shift', '右クリック'], or: ['または'], text: '押し続けてランタンを掲げる　遠くまで照らすが、油の減りが速くなる' }],
    [240, { keys: ['F', '左クリック'], or: ['または'], text: '閃光　油を使い、影を追い払う' }],
    [560, { keys: ['Shift', '右クリック'], or: ['または'], text: 'ランタンを掲げて、結晶を浮かび上がらせる' }],
  ],
};
const PROMPTS = {
  'zh-Hant': { light: '點亮石燈', lighthouse: '長按點亮燈塔' },
  en: { light: 'Light the stone lantern', lighthouse: 'Hold to light the Lighthouse' },
  ja: { light: '石灯籠に火を灯す', lighthouse: '長押しで灯台に火を灯す' },
};
const NAV = { 'zh-Hant': ['zh-TW'], en: ['en-US'], ja: ['ja-JP'] };
// teleporting past a chapter start plays its card; let it fade so a screenshot shows only the hint or prompt
const chapterGone = async (page) => {
  await page.waitForFunction(() => +getComputedStyle(document.querySelector('.chapter')).opacity < 0.02, { timeout: 9000 }).catch(() => {});
  await sleep(300);
};

for (const lang of ['zh-Hant', 'en', 'ja']) {
  const { ctx, page, logs } = await open({ query: '?skip=1', navLangs: NAV[lang] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  const first = await waitFor(() => hintState(page));
  check(`第一條操作提示（${lang}）`, JSON.stringify(first) === JSON.stringify(HINTS[lang][0][1]), JSON.stringify(first));
  if (lang === 'en') check('英文操作提示不使用全形空格', !JSON.stringify(first).includes('　'), JSON.stringify(first));
  // shoot the HUD once the loading screen has faded out
  await page.waitForFunction(() => !document.querySelector('#loading') || document.querySelector('#loading').classList.contains('hide'), { timeout: 10000 });
  await sleep(1600);
  await page.screenshot({ path: `shots/i18n_hint_first_${lang}.png` });
  // teleport to the other hints in the same page
  for (const [x, want] of HINTS[lang].slice(1)) {
    await page.evaluate((px) => window.__game.placePlayer(px), x);
    const got = await waitFor(async () => {
      const s = await hintState(page);
      return s && JSON.stringify(s) === JSON.stringify(want) ? s : null;
    });
    check(`操作提示 x=${x}（${lang}）`, !!got, JSON.stringify(await hintState(page)));
    if (lang === 'en') check(`操作提示 x=${x}（en）不使用全形空格`, !JSON.stringify(want).includes('　'));
    // the longest hint, for checking that the no-wrap row fits the screen
    if (x === 105) {
      await chapterGone(page);
      await page.screenshot({ path: `shots/i18n_hint_raise_${lang}.png` });
    }
  }
  // interaction prompts: beacon at x=56, lighthouse brazier at x=891.5
  await page.evaluate(() => window.__game.placePlayer(54.5));
  let pr = await waitFor(() => promptState(page));
  await chapterGone(page);
  await page.screenshot({ path: `shots/i18n_prompt_${lang}.png` });
  check(
    `點亮石燈提示（${lang}）`,
    !!pr && pr.keys.join() === 'E' && pr.text === `E${lang === 'en' ? ' ' : '　'}${PROMPTS[lang].light}`,
    JSON.stringify(pr),
  );
  await page.evaluate(() => window.__game.placePlayer(891));
  pr = await waitFor(async () => {
    const s = await promptState(page);
    return s && s.text.includes(PROMPTS[lang].lighthouse) ? s : null;
  });
  check(`點亮燈塔提示（${lang}）`, !!pr && pr.keys.join() === 'E', JSON.stringify(pr));
  check(`操作提示與互動提示: 無頁面錯誤（${lang}）`, logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// switching language while paused: the hint and the prompt on screen change at once, and stay changed after resuming
{
  const { ctx, page, logs } = await open({ query: '?skip=1&x=105', navLangs: ['zh-TW'] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  let h = await waitFor(() => hintState(page));
  check('暫停切換語言: 起點為中文提示', h?.text === HINTS['zh-Hant'][2][1].text, JSON.stringify(h));
  await page.keyboard.press('Escape');
  await sleep(600);
  await choose(page, 1);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight'); // zh-Hant → en
  await sleep(300);
  h = await hintState(page);
  check('暫停切換語言: 暫停中提示立即換成英文', JSON.stringify(h) === JSON.stringify(HINTS.en[2][1]), JSON.stringify(h));
  await page.keyboard.press('Escape');
  await sleep(500);
  await page.keyboard.press('Enter'); // pause menu, first row: Resume (Esc would resume and re-pause at once)
  await sleep(1000);
  h = await hintState(page);
  check('暫停切換語言: 回到遊戲後仍為英文提示', JSON.stringify(h) === JSON.stringify(HINTS.en[2][1]), JSON.stringify(h));
  // same for the beacon prompt, switched to Japanese
  await page.evaluate(() => window.__game.placePlayer(54.5));
  let pr = await waitFor(() => promptState(page));
  check('暫停切換語言: 點亮石燈提示為英文', pr?.text.includes(PROMPTS.en.light), JSON.stringify(pr));
  await page.keyboard.press('Escape');
  await sleep(600);
  await choose(page, 1);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight'); // en → ja
  await sleep(300);
  pr = await promptState(page);
  check('暫停切換語言: 暫停中互動提示立即換成日文', !!pr && pr.text.includes(PROMPTS.ja.light), JSON.stringify(pr));
  check('暫停切換語言: 無頁面錯誤', logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- chapters, narration and chase prompt
const chapterState = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.chapter');
    if (!el || !el.children.length) return null;
    const subEl = el.querySelector('.c-sub');
    return {
      on: el.classList.contains('on'),
      num: el.querySelector('.c-num')?.textContent ?? null,
      name: el.querySelector('.c-name')?.textContent ?? null,
      sub: subEl ? subEl.textContent : null,
    };
  });
const narrState = (page) =>
  page.evaluate(() => {
    const ps = [...document.querySelectorAll('.narr p')];
    if (!ps.length) return null;
    return ps.map((p) => ({ text: p.textContent, on: p.classList.contains('on') }));
  });

const CHAPTERS_EXPECT = {
  'zh-Hant': [
    [0, { num: '第一章', name: '林　緣', sub: 'THE FOREST EDGE' }],
    [199, { num: '第二章', name: '沉　村', sub: 'THE DROWNED VILLAGE' }],
    [395, { num: '第三章', name: '斷　橋', sub: 'THE BROKEN BRIDGE' }],
    [530, { num: '第四章', name: '螢　窟', sub: 'THE FIREFLY CAVE' }],
    [724, { num: '終　章', name: '燈　塔', sub: 'THE LIGHTHOUSE' }],
  ],
  en: [
    [0, { num: 'Chapter I', name: 'The Forest Edge', sub: null }],
    [199, { num: 'Chapter II', name: 'The Drowned Village', sub: null }],
    [395, { num: 'Chapter III', name: 'The Broken Bridge', sub: null }],
    [530, { num: 'Chapter IV', name: 'The Firefly Cave', sub: null }],
    [724, { num: 'Final Chapter', name: 'The Lighthouse', sub: null }],
  ],
  ja: [
    [0, { num: '第一章', name: '林　縁', sub: 'THE FOREST EDGE' }],
    [199, { num: '第二章', name: '沈んだ村', sub: 'THE DROWNED VILLAGE' }],
    [395, { num: '第三章', name: '落ちた橋', sub: 'THE BROKEN BRIDGE' }],
    [530, { num: '第四章', name: '蛍　窟', sub: 'THE FIREFLY CAVE' }],
    [724, { num: '終　章', name: '灯　台', sub: 'THE LIGHTHOUSE' }],
  ],
};

// [chapterIdx, [[x, expected lines], ...]] — grouped by chapter so each chapter card's 5.5s cooldown is waited once
const NARR_EXPECT = {
  'zh-Hant': [
    [0, [
      [4, ['世界沉入長夜，已經很久了。', '燈塔熄滅的那一晚，暗影從海上來。']],
      [37, ['我是最後一個守燈人。']],
      [129, ['燈油會耗盡。', '螢火，是林間僅存的光。']],
    ]],
    [1, [
      [200, ['這裡曾經有人。', '他們點著燈，等船回來。']],
      [234, ['暗影畏懼光。', '但光，也會引來牠們。']],
    ]],
    [2, [
      [502, ['燈塔就在群山的另一邊。']],
    ]],
    [3, [
      [533, ['山腹裡沒有月光。', '只有我手中這一點。']],
      [560, ['有些路，只在光裡存在。']],
    ]],
    [4, [
      [727, ['海的聲音。', '燈塔，就在前方。']],
      [773, ['——跑。']],
      [885, ['點亮它。']],
    ]],
  ],
  en: [
    [0, [
      [4, ['The world sank into the long night ages ago.', 'The night the Lighthouse went out, the Shadows came from the sea.']],
      [37, ['I am the last Lamplighter.']],
      [129, ['The oil will run dry.', 'Fireflies are the last light in these woods.']],
    ]],
    [1, [
      [200, ['People lived here once.', 'They kept lights burning, waiting for ships to return.']],
      [234, ['The Shadows fear the light.', 'Yet light draws them near.']],
    ]],
    [2, [
      [502, ['The Lighthouse stands beyond the mountains.']],
    ]],
    [3, [
      [533, ['No moonlight reaches inside the mountain.', 'Only this small light in my hand.']],
      [560, ['Some paths exist only in the light.']],
    ]],
    [4, [
      [727, ['The sound of the sea.', 'The Lighthouse is just ahead.']],
      [773, ['—Run.']],
      [885, ['Light it.']],
    ]],
  ],
  ja: [
    [0, [
      [4, ['世界が長い夜に沈んで、もう久しい。', '灯台の火が消えた夜、影は海からやって来た。']],
      [37, ['私は最後の灯守り。']],
      [129, ['油はやがて尽きる。', '蛍は、森に残された最後の光。']],
    ]],
    [1, [
      [200, ['かつて、ここにも人がいた。', '明かりを灯し、船の帰りを待っていた。']],
      [234, ['影は光を恐れる。', 'だが、光は影を呼び寄せもする。']],
    ]],
    [2, [
      [502, ['灯台は、山並みの向こうにある。']],
    ]],
    [3, [
      [533, ['山の奥には、月明かりも届かない。', 'あるのは、この手の中の小さな光だけ。']],
      [560, ['光の中にしか、現れない道がある。']],
    ]],
    [4, [
      [727, ['海の音。', '灯台は、もう目の前。']],
      [773, ['——走れ。']],
      [885, ['火を灯せ。']],
    ]],
  ],
};

for (const lang of ['zh-Hant', 'en', 'ja']) {
  const { ctx, page, logs } = await open({ query: '?skip=1&x=0', navLangs: NAV[lang] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  for (const [ci, narrs] of NARR_EXPECT[lang]) {
    const [cx, cWant] = CHAPTERS_EXPECT[lang][ci];
    if (ci > 0) await page.evaluate((px) => window.__game.placePlayer(px), cx);
    const ch = await waitFor(async () => {
      const s = await chapterState(page);
      return s && s.on && s.num === cWant.num && s.name === cWant.name ? s : null;
    }, 3000);
    const actualCh = await chapterState(page);
    check(
      `章節卡 ${ci + 1}（${lang}）`,
      !!ch && ch.sub === cWant.sub,
      JSON.stringify(actualCh),
    );
    if (lang === 'en') {
      check(`章節卡 ${ci + 1}（en）不顯示副標且無全形空格`, actualCh?.sub === null && !JSON.stringify(actualCh).includes('　'), JSON.stringify(actualCh));
    }
    if (ci === 0) {
      await sleep(1400);
      await page.screenshot({ path: `shots/i18n_chapter_${lang}.png` });
    }
    // let the 5.5s chapter-card breathing window finish before checking this chapter's narration lines
    await sleep(ci === 0 ? 4500 : 5800);
    for (const [nx, wantLines] of narrs) {
      await page.evaluate((px) => window.__game.placePlayer(px), nx);
      const got = await waitFor(async () => {
        const s = await narrState(page);
        return s && JSON.stringify(s.map((l) => l.text)) === JSON.stringify(wantLines) ? s : null;
      }, 3000);
      const actualNarr = (await narrState(page))?.map((l) => l.text);
      check(`旁白 x=${nx}（${lang}）`, !!got, JSON.stringify(actualNarr));
      if (lang === 'en') {
        check(`旁白 x=${nx}（en）不使用全形空格`, !!actualNarr && !actualNarr.join('').includes('　'), JSON.stringify(actualNarr));
      }
    }
  }
  check(`章節卡與旁白: 無頁面錯誤（${lang}）`, logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// switching language mid-playback must not interrupt or replace the active chapter card or narration;
// the next chapter card / narration uses the new language, and optional duration overrides work
{
  const { ctx, page, logs } = await open({ query: '?skip=1&x=0', navLangs: ['zh-TW'] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  const chBefore = await waitFor(async () => {
    const s = await chapterState(page);
    return s && s.on ? s : null;
  });
  check('語言切換不中斷: 播放中的章節卡為中文', chBefore?.num === '第一章' && chBefore?.name === '林　緣' && chBefore?.sub === 'THE FOREST EDGE', JSON.stringify(chBefore));
  // pause and switch zh-Hant → en while chapter card is visible
  await page.keyboard.press('Escape');
  await sleep(600);
  await choose(page, 1);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  await sleep(300);
  const chAfter = await chapterState(page);
  check('語言切換不中斷: 播放中的章節卡不被替換', JSON.stringify(chAfter) === JSON.stringify(chBefore), JSON.stringify(chAfter));
  await page.keyboard.press('Escape');
  await sleep(400);
  await page.keyboard.press('Enter'); // resume
  // wait for chapter card cooldown so Narration 1 triggers in the newly chosen English
  await sleep(5800);
  await page.evaluate(() => window.__game.placePlayer(4));
  const nBefore = await waitFor(async () => {
    const s = await narrState(page);
    return s && s[0]?.on ? s : null;
  }, 4000);
  const enNarr1 = NARR_EXPECT.en[0][1][0][1];
  check('語言切換不中斷: 下一則旁白改用英文', JSON.stringify(nBefore?.map((l) => l.text)) === JSON.stringify(enNarr1), JSON.stringify(nBefore));
  // pause and switch en → ja while Narration 1 is visible
  await page.keyboard.press('Escape');
  await sleep(600);
  await choose(page, 1);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowRight');
  await sleep(300);
  const nAfter = await narrState(page);
  check('語言切換不中斷: 播放中的旁白不被替換', JSON.stringify(nAfter?.map((l) => l.text)) === JSON.stringify(enNarr1), JSON.stringify(nAfter));
  await page.keyboard.press('Escape');
  await sleep(400);
  await page.keyboard.press('Enter'); // resume
  await page.evaluate(() => window.__game.placePlayer(37));
  const nNext = await waitFor(async () => {
    const s = await narrState(page);
    return s && s[0]?.text === NARR_EXPECT.ja[0][1][1][1][0] ? s : null;
  }, 3000);
  check('語言切換不中斷: 再下一則旁白改用日文', !!nNext, JSON.stringify(await narrState(page)));
  await page.evaluate(() => window.__game.placePlayer(199));
  const chNext = await waitFor(async () => {
    const s = await chapterState(page);
    return s && s.num === '第二章' && s.name === '沈んだ村' ? s : null;
  }, 3000);
  check('語言切換不中斷: 下一個章節卡改用日文', !!chNext && chNext.sub === 'THE DROWNED VILLAGE', JSON.stringify(await chapterState(page)));

  // optional duration override: move back to x=-1.2 so level triggers do not overwrite our test narration
  await page.evaluate(() => window.__game.placePlayer(-1.2));
  await page.evaluate(() => window.__game.ui.narrate(['narr.1.1', 'narr.1.2']));
  await sleep(1000);
  let ns = await narrState(page);
  check('旁白秒數預設: 1 秒時第二行尚未顯示', ns?.[0]?.on === true && ns?.[1]?.on === false, JSON.stringify(ns));
  await sleep(1500);
  ns = await narrState(page);
  check('旁白秒數預設: 2.5 秒時第二行已顯示', ns?.[1]?.on === true, JSON.stringify(ns));

  await page.evaluate(() => window.__game.ui.narrate([{ key: 'narr.1.1', dur: 0.4 }, 'narr.1.2']));
  await sleep(1000);
  ns = await narrState(page);
  check('旁白秒數覆寫（數字）: 1 秒時第二行已提前顯示', ns?.[0]?.on === true && ns?.[1]?.on === true, JSON.stringify(ns));

  await page.evaluate(() => window.__game.ui.narrate([{ key: 'narr.1.1', dur: { en: 0.4 } }, 'narr.1.2']));
  await sleep(1000);
  ns = await narrState(page);
  check('旁白秒數覆寫（指定語言，目前為 ja）: 仍沿用預設 1.9 秒', ns?.[0]?.on === true && ns?.[1]?.on === false, JSON.stringify(ns));

  await page.evaluate(() => window.__game.ui.narrate([{ key: 'narr.1.1', dur: { ja: 0.4 } }, 'narr.1.2']));
  await sleep(1000);
  ns = await narrState(page);
  check('旁白秒數覆寫（指定語言符合 ja）: 1 秒時第二行已提前顯示', ns?.[0]?.on === true && ns?.[1]?.on === true, JSON.stringify(ns));

  check('語言切換與旁白秒數: 無頁面錯誤', logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- HUD oil label, toasts and the death screen
const oilLabel = (page) => page.evaluate(() => document.querySelector('#hud .oil .lbl')?.textContent ?? null);
const toastState = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('#hud .toast');
    if (!el || el.classList.contains('hidden')) return null;
    return { text: el.firstChild?.textContent ?? '', sub: el.querySelector('small')?.textContent ?? '' };
  });
const deathState = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.death');
    return el && !el.classList.contains('hidden') ? el.textContent : null;
  });

const OIL = { 'zh-Hant': '燈油', en: 'Oil', ja: '油' };
const DEATH = { 'zh-Hant': '燈　火　熄　滅', en: 'THE LIGHT GOES OUT', ja: '灯　が　消　え　た' };
const BEACON_TOAST = {
  'zh-Hant': { text: '林緣石燈', sub: '已點亮　·　旅程已記錄' },
  en: { text: 'Forest Edge Lantern', sub: 'Lit · Journey recorded' },
  ja: { text: '林縁の石灯籠', sub: '火を灯した　·　旅を記録した' },
};
const MUTE_TOAST = { 'zh-Hant': ['靜音', '聲音開啟'], en: ['Muted', 'Sound on'], ja: ['ミュート', 'ミュート解除'] };
// the other six stone lanterns, by the x of each lantern (GLOSSARY.md names)
const BEACON_NAMES = {
  'zh-Hant': ['林緣石燈', '山脊石燈', '水神祠', '橋頭石燈', '崖上石燈', '螢窟石燈', '海崖石燈'],
  en: ['Forest Edge Lantern', 'Ridge Lantern', 'Water Shrine', 'Bridgehead Lantern', 'Clifftop Lantern', 'Firefly Cave Lantern', 'Sea Cliff Lantern'],
  ja: ['林縁の石灯籠', '尾根の石灯籠', '水神の祠', '橋詰の石灯籠', '崖上の石灯籠', '蛍窟の石灯籠', '海崖の石灯籠'],
};
const BEACON_X = [56, 170, 293, 388, 512, 635, 754];

for (const lang of ['zh-Hant', 'en', 'ja']) {
  const { ctx, page, logs } = await open({ query: '?skip=1', navLangs: NAV[lang] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(800);
  check(`燈油標籤（${lang}）`, (await oilLabel(page)) === OIL[lang], await oilLabel(page));
  // mute toast, both ways
  for (const [i, want] of MUTE_TOAST[lang].entries()) {
    await page.keyboard.press('KeyM');
    const got = await waitFor(async () => {
      const s = await toastState(page);
      return s && s.text === want ? s : null;
    }, 2000);
    check(`靜音 Toast ${i + 1}（${lang}）`, !!got, JSON.stringify(await toastState(page)));
  }
  // lighting the first stone lantern: name via parameter, plus the "lit · journey recorded" line
  await page.evaluate(() => window.__game.placePlayer(54.5));
  await waitFor(() => promptState(page));
  await page.keyboard.down('KeyE');
  await sleep(150);
  await page.keyboard.up('KeyE');
  const toast = await waitFor(async () => {
    const s = await toastState(page);
    return s && s.text === BEACON_TOAST[lang].text ? s : null;
  }, 6000);
  check(`點亮石燈 Toast（${lang}）`, JSON.stringify(toast) === JSON.stringify(BEACON_TOAST[lang]), JSON.stringify(await toastState(page)));
  if (lang === 'en') check('點亮石燈 Toast（en）不使用全形空格', !!toast && !JSON.stringify(toast).includes('　'), JSON.stringify(toast));
  await page.screenshot({ path: `shots/i18n_toast_${lang}.png` });
  // death screen
  await page.evaluate(() => window.__game.placePlayer(-1.2));
  await page.evaluate(() => window.__game.player.kill('caught'));
  const death = await waitFor(() => deathState(page), 5000);
  check(`死亡畫面（${lang}）`, death === DEATH[lang], JSON.stringify(death));
  if (lang === 'en') check('死亡畫面（en）不使用全形空格', !!death && !death.includes('　'), JSON.stringify(death));
  await page.screenshot({ path: `shots/i18n_death_${lang}.png` });
  check(`HUD、Toast、死亡畫面: 無頁面錯誤（${lang}）`, logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// all seven stone-lantern names, shown through the lighting toast of each lantern
for (const lang of ['en', 'ja']) {
  const { ctx, page, logs } = await open({ query: '?skip=1', navLangs: NAV[lang] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(800);
  for (const [i, x] of BEACON_X.entries()) {
    await page.evaluate((px) => window.__game.placePlayer(px - 1.5), x);
    await waitFor(() => promptState(page));
    await page.keyboard.down('KeyE');
    await sleep(150);
    await page.keyboard.up('KeyE');
    const got = await waitFor(async () => {
      const s = await toastState(page);
      return s && s.text === BEACON_NAMES[lang][i] ? s : null;
    }, 6000);
    check(`石燈名 ${i + 1}（${lang}）`, !!got, JSON.stringify(await toastState(page)));
    await sleep(1200); // let the lighting animation hand control back before the next teleport
  }
  check(`七座石燈名: 無頁面錯誤（${lang}）`, logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// switching language while paused: the oil label changes at once and stays changed after resuming
{
  const { ctx, page, logs } = await open({ query: '?skip=1', navLangs: ['zh-TW'] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await sleep(800);
  check('暫停切換語言: 燈油標籤起點為中文', (await oilLabel(page)) === OIL['zh-Hant'], await oilLabel(page));
  for (const lang of ['en', 'ja']) {
    await page.keyboard.press('Escape');
    await sleep(600);
    await choose(page, 1);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowRight');
    await sleep(300);
    check(`暫停切換語言: 暫停中燈油標籤立即換成 ${lang}`, (await oilLabel(page)) === OIL[lang], await oilLabel(page));
    await page.keyboard.press('Escape');
    await sleep(500);
    await page.keyboard.press('Enter'); // resume
    await sleep(800);
    check(`暫停切換語言: 回到遊戲後燈油標籤仍為 ${lang}`, (await oilLabel(page)) === OIL[lang], await oilLabel(page));
  }
  check('暫停切換語言（燈油標籤）: 無頁面錯誤', logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// ---------------------------------------------------------------- ending and credits
const ENDING = {
  'zh-Hant': ['光越過海面，照向每一條回家的路。', '長夜，終於過去了。', '守燈人放下提燈，靜靜看著日出。'],
  en: ['The light crosses the sea, toward every road home.', 'The long night is over at last.', 'The Lamplighter sets down the lantern and quietly watches the sunrise.'],
  ja: ['光は海を越え、すべての帰り道を照らしていく。', '長い夜が、ようやく明けた。', '灯守りはランタンを置き、静かに日の出を見つめた。'],
};
const CREDITS = {
  'zh-Hant': {
    title: '守燈人', sub: 'The Lamplighter',
    labels: ['旅程時間', '收集螢火', '點亮石燈', '燈火熄滅'],
    line: '一切畫面與聲音皆由程式即時生成Three.js · Web Audio',
    go: '感謝遊玩　·　按任意鍵回到標題',
  },
  en: {
    title: 'The Lamplighter', sub: '守燈人',
    labels: ['Journey Time', 'Fireflies', 'Lanterns Lit', 'Lights Out'],
    line: 'Every sight and sound is generated live by codeThree.js · Web Audio',
    go: 'Thanks for playing · Press any key to return to the title',
  },
  ja: {
    title: '灯守り', sub: 'The Lamplighter',
    labels: ['旅の時間', '集めた蛍', '灯した石灯籠', '灯が消えた'],
    line: '映像と音はすべてプログラムがリアルタイムに生成Three.js · Web Audio',
    go: '遊んでくれてありがとう　·　何かキーを押すとタイトルへ',
  },
};
const endingState = (page) =>
  page.$$eval('.ending p', (ps) => ps.map((p) => ({ text: p.textContent, on: p.classList.contains('on') })));
const creditsState = (page) =>
  page.evaluate(() => {
    const el = document.querySelector('.credits');
    if (!el || el.classList.contains('hidden')) return null;
    const text = (s) => el.querySelector(s).textContent;
    return {
      title: text('.c-t'), sub: text('.c-s'),
      labels: [...el.querySelectorAll('.stats small')].map((s) => s.textContent),
      line: text('.c-line'), go: text('.c-go'),
    };
  });
// jumps the ending's own clock forward so the test need not sit through the whole sequence
const endingAt = (page, sec) => page.evaluate((s) => (window.__game.ending.t = s), sec);

for (const lang of ['zh-Hant', 'en', 'ja']) {
  const { ctx, page, logs } = await open({ query: '?skip=1', navLangs: NAV[lang] });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  await page.evaluate(() => {
    window.__game.placePlayer(891);
    window.__game.beginEnding();
  });
  await endingAt(page, 6.9);
  const all = await waitFor(async () => {
    const s = await endingState(page);
    return s.length && s.every((l) => l.on) ? s : null;
  }, 15000);
  const lines = (await endingState(page)).map((l) => l.text);
  check(`結尾三行（${lang}）`, !!all && JSON.stringify(lines) === JSON.stringify(ENDING[lang]), JSON.stringify(lines));
  if (lang === 'en') check('結尾（en）不使用全形空格', !lines.join('').includes('　'), JSON.stringify(lines));
  await sleep(2600); // the last line's fade-in
  await page.screenshot({ path: `shots/i18n_ending_${lang}.png` });
  await endingAt(page, 27.5);
  const cr = await waitFor(() => creditsState(page), 5000);
  check(`製作名單（${lang}）`, JSON.stringify(cr) === JSON.stringify(CREDITS[lang]), JSON.stringify(cr));
  if (lang === 'en') check('製作名單（en）不使用全形空格', !!cr && !JSON.stringify(cr).includes('　'), JSON.stringify(cr));
  await sleep(3200); // the credits fade-in
  await page.screenshot({ path: `shots/i18n_credits_${lang}.png` });
  check(`結尾與製作名單: 無頁面錯誤（${lang}）`, logs.length === 0, logs.join(' | '));
  await ctx.close();
}

// optional per-line seconds on ending lines; without one the fixed step applies
{
  const { ctx, page, logs } = await open({ query: '?skip=1', navLangs: NAV.ja });
  await page.waitForFunction('window.__ready === true', { timeout: 90000 });
  const secondOn = async (first) => {
    await page.evaluate((l) => window.__game.ui.endingText([l, 'ending.2'], 3.6), first);
    await sleep(1500);
    return (await endingState(page))[1]?.on;
  };
  check('結尾秒數預設: 1.5 秒時第二行尚未顯示', (await secondOn('ending.1')) === false);
  await sleep(3000);
  check('結尾秒數預設: 4.5 秒時第二行已顯示', (await endingState(page))[1]?.on === true);
  check('結尾秒數覆寫（數字）: 第二行提前顯示', (await secondOn({ key: 'ending.1', dur: 0.4 })) === true);
  check('結尾秒數覆寫（指定其他語言）: 沿用預設秒數', (await secondOn({ key: 'ending.1', dur: { en: 0.4 } })) === false);
  check('結尾秒數覆寫（指定目前語言）: 第二行提前顯示', (await secondOn({ key: 'ending.1', dur: { ja: 0.4 } })) === true);
  // a longer line pushes the fade-out and the credits back by the same amount
  await page.evaluate(() => {
    const ui = window.__game.ui, show = ui.endingText.bind(ui);
    ui.endingText = ([first, ...rest], gap) => show([{ key: first, dur: gap + 10 }, ...rest], gap);
    window.__game.beginEnding();
  });
  await endingAt(page, 6.9);
  await waitFor(async () => (await page.evaluate(() => window.__game.ending.stage)) === 3, 5000);
  await endingAt(page, 28);
  await sleep(500);
  check('結尾秒數覆寫: 淡出與製作名單順延', (await page.evaluate(() => window.__game.ending.stage)) === 3 && !(await creditsState(page)));
  await endingAt(page, 37.5);
  check('結尾秒數覆寫: 順延後仍進入製作名單', !!(await waitFor(() => creditsState(page), 5000)));
  check('結尾秒數: 無頁面錯誤', logs.length === 0, logs.join(' | '));
  await ctx.close();
}

await browser.close();
console.log(failed ? `\n${failed} 項失敗` : '\n全部通過');
process.exit(failed ? 1 : 0);
