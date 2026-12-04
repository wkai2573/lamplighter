import { Engine } from './render/engine.js';
import { Game } from './game/game.js';
import { UI } from './ui/ui.js';
import { AudioCore } from './audio/core.js';
import { Sfx } from './audio/sfx.js';
import { Ambience } from './audio/ambience.js';
import { Music } from './audio/music.js';
import { t, lang, setLang, LANGS, LANG_NAMES } from './i18n/index.js';

const params = new URLSearchParams(location.search);
const $ = (s) => document.querySelector(s);

const ui = new UI($('#ui'));
const S = ui.settings;
const engine = new Engine($('#game'), params.get('q') || S.quality);

const core = new AudioCore();
const audio = { core, sfx: new Sfx(core), amb: new Ambience(core), music: new Music(core) };
core.vol = { master: S.master, music: S.music, sfx: S.sfx, amb: S.amb };
ui.onNav = (k) => audio.sfx.ui(k === 'ok' ? 'ok' : 'move');

let muted = false;
function unlockAudio() {
  if (core.ready) {
    core.unlock();
    return;
  }
  core.unlock();
  if (!core.ready) return;
  audio.amb.start();
  audio.music.start();
  if (game.state === 'title') audio.music.setMood('title');
}
addEventListener('keydown', unlockAudio);
addEventListener('mousedown', unlockAudio);
addEventListener('touchstart', unlockAudio);
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') {
    muted = !muted;
    core.setVolumes({ master: muted ? 0 : S.master });
    ui.toast(t(muted ? 'toast.muted' : 'toast.unmuted'));
  }
});

const game = new Game(engine, ui, audio, params);

// ------------------------------------------------------------------ menus
function titleMenu() {
  const save = Game.loadSave();
  const items = [];
  if (save) items.push({ label: () => t('title.continue'), action: () => begin(() => game.continueFrom(save)) });
  items.push({ label: () => t(save ? 'title.restart' : 'title.start'), action: () => begin(() => game.startNew()) });
  items.push({ label: () => t('title.settings'), action: () => settingsPanel(titleMenu) });
  items.push({ label: () => t('title.controls'), action: () => controlsPanel(titleMenu) });
  ui.hidePanel();
  ui.showTitle(items);
}

function begin(fn) {
  unlockAudio();
  ui.hideTitle();
  game.fade = 1;
  setTimeout(() => {
    fn();
    game.fade = 0;
    document.body.classList.add('playing');
  }, 900);
}

function pct(v) {
  return Math.round(v * 10) / 10;
}

// panel texts are passed as functions, so the open panel follows a language switch
const tr = (key) => () => t(key);
const backItem = (back) => ({ label: tr('panel.back'), action: back });

function settingsPanel(back) {
  const vol = (key) => ({
    label: tr(`settings.${key}`),
    value: () => S[key],
    adjust: (d) => {
      S[key] = Math.max(0, Math.min(1, pct(S[key] + d * 0.1)));
      core.setVolumes({ [key]: key === 'master' && muted ? 0 : S[key] });
      ui.saveSettings();
    },
  });
  const qOrder = ['low', 'medium', 'high'];
  ui.showPanel(tr('settings.title'), [
    vol('master'),
    vol('music'),
    vol('sfx'),
    vol('amb'),
    {
      label: tr('settings.quality'),
      value: () => t(`settings.quality.${S.quality}`),
      adjust: (d) => {
        const i = Math.max(0, Math.min(2, qOrder.indexOf(S.quality) + d));
        S.quality = qOrder[i];
        engine.setQuality(S.quality);
        ui.saveSettings();
      },
    },
    {
      label: tr('settings.shake'),
      value: () => t(S.shake ? 'settings.on' : 'settings.off'),
      adjust: () => {
        S.shake = !S.shake;
        ui.saveSettings();
      },
    },
    {
      // only a choice made here is stored; until then S.lang stays unset so detection keeps working
      label: tr('settings.language'),
      value: () => LANG_NAMES[lang()],
      adjust: (d) => {
        S.lang = LANGS[(LANGS.indexOf(lang()) + d + LANGS.length) % LANGS.length];
        ui.saveSettings();
        setLang(S.lang);
      },
    },
    backItem(back),
  ], { onBack: back, note: tr('settings.note') });
}

function controlsTable() {
  const kbd = (name) => `<kbd>${name}</kbd>`;
  const space = kbd(t('key.space'));
  const rows = [
    [`${kbd('A')}${kbd('D')} / ${kbd('←')}${kbd('→')}`, 'controls.move'],
    [`${space} / ${kbd('W')}`, 'controls.jump'],
    [`${kbd('S')} + ${space}`, 'controls.drop'],
    [`${kbd('Shift')} / ${kbd(t('key.mouseRight'))}`, 'controls.raise'],
    [`${kbd('F')} / ${kbd(t('key.mouseLeft'))}`, 'controls.flare'],
    [kbd('E'), 'controls.light'],
    [kbd('Esc'), 'controls.pause'],
    [kbd('M'), 'controls.mute'],
  ];
  return `<table class="keys">${rows.map(([keys, desc]) => `<tr><td>${keys}</td><td>${t(desc)}</td></tr>`).join('')}</table><div class="note">${t('controls.note')}</div>`;
}

function controlsPanel(back) {
  ui.showPanel(tr('controls.title'), [backItem(back)], { onBack: back, html: controlsTable });
}

let paused = false;
function pauseMenu() {
  ui.showPanel(tr('pause.title'), [
    { label: tr('pause.resume'), action: resume },
    { label: tr('settings.title'), action: () => settingsPanel(pauseMenu) },
    { label: tr('controls.title'), action: () => controlsPanel(pauseMenu) },
    { label: tr('pause.toTitle'), action: () => { resume(); game.fade = 1; setTimeout(() => { game.toTitle(); titleMenu(); }, 800); document.body.classList.remove('playing'); } },
  ], { onBack: resume });
}
function pause() {
  if (paused || game.state !== 'play' || game.ending) return;
  paused = true;
  core.setMuffle(900, 0.2);
  document.body.classList.remove('playing');
  pauseMenu();
}
function resume() {
  paused = false;
  ui.hidePanel();
  core.setMuffle(game.player.dead ? 500 : 20000, 0.3);
  document.body.classList.add('playing');
}
addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && !paused && game.state === 'play') {
    e.preventDefault();
    setTimeout(pause, 0);
  }
});
addEventListener('blur', () => {
  if (game.state === 'play' && !params.has('skip')) pause();
});
game.onCreditsDone = () => {
  game.toTitle();
  document.body.classList.remove('playing');
  titleMenu();
};

// ------------------------------------------------------------------ boot
(async () => {
  const bar = $('#loading .lbar i'), msg = $('#loading .lmsg');
  await game.build((k, m) => {
    bar.style.width = Math.round(k * 100) + '%';
    if (m) msg.textContent = m;
  });
  if (params.has('skip')) {
    game.startNew();
    game.state = 'play';
    game.player.ctrl = true;
    game.player.lanternOut = false;
    if (params.has('x')) game.placePlayer(parseFloat(params.get('x')));
    if (params.has('oil')) game.player.oil = parseFloat(params.get('oil'));
    if (params.has('lit')) for (let i = 0; i < +params.get('lit'); i++) game.setBeaconLit(game.beacons[i], true, true);
    ui.showHud(true);
    game.fade = 0;
    engine.post.u.fade.value = 0;
    if (params.has('auto')) game.input.held.right = 1;
    if (params.has('raise')) game.input.held.raise = 1;
  } else {
    game.toTitle();
    game.fade = 0;
    titleMenu();
  }
  $('#loading').classList.add('hide');

  let last = performance.now();
  let fpsT = 0, frames = 0, slow = 0;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ui.pollPad();
    if (!paused) {
      game.input.pollGamepad();
      if (game.input.pressed.pause && game.state === 'play') pause();
      game.update(dt);
    } else game.input.endFrame();
    game.render();
    // adaptive quality: step down if the frame rate stays low
    fpsT += dt;
    frames++;
    if (fpsT > 2) {
      const fps = frames / fpsT;
      window.__fps = fps;
      slow = fps < 38 && game.state === 'play' && !document.hidden ? slow + 1 : 0;
      if (slow >= 3 && S.quality !== 'low' && !params.has('q')) {
        S.quality = S.quality === 'high' ? 'medium' : 'low';
        engine.setQuality(S.quality);
        ui.toast(t('toast.quality'), t(`settings.quality.${S.quality}`));
        slow = 0;
      }
      fpsT = 0;
      frames = 0;
    }
  };
  requestAnimationFrame(loop);
  window.__ready = true;
  window.__game = game;
  window.__info = () => ({
    x: +game.player.x.toFixed(2), y: +game.player.y.toFixed(2), state: game.state, oil: +game.player.oil.toFixed(2),
    dead: game.player.dead, fps: window.__fps && +window.__fps.toFixed(1), cp: game.checkpoint,
  });
})().catch((e) => {
  console.error(e);
  $('#loading .lmsg').textContent = t('load.failed', { error: e.message });
});
