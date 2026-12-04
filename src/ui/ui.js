// DOM overlay: title, HUD, narration, chapter cards, menus, death & ending screens.
import { t, lang, onLangChange } from '../i18n/index.js';

const h = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
};

const LANTERN_SVG = `<svg viewBox="0 0 30 44"><defs><radialGradient id="lg" cx="50%" cy="58%" r="50%"><stop offset="0" stop-color="#fff2d0"/><stop offset=".45" stop-color="#ffb46b"/><stop offset="1" stop-color="#ffb46b" stop-opacity="0"/></radialGradient></defs>
<path d="M11 6 Q15 0 19 6" fill="none" stroke="#8a7a66" stroke-width="1.4"/>
<path d="M8 12 L15 6 L22 12 Z" fill="#3a3028" stroke="#6d5d4a" stroke-width=".8"/>
<rect x="9" y="12" width="12" height="20" rx="1" fill="rgba(255,190,120,.08)" stroke="#6d5d4a" stroke-width=".9"/>
<circle class="lf" cx="15" cy="22" r="9" fill="url(#lg)"/>
<path class="fl" d="M15 17 Q18 22 15 26 Q12 22 15 17Z" fill="#fff0c8"/>
<rect x="7.5" y="32" width="15" height="3" fill="#3a3028" stroke="#6d5d4a" stroke-width=".8"/></svg>`;

// A timed line is a string-table key, or { key, dur } where the optional `dur` (seconds, or { [lang]: sec })
// overrides the fixed per-line step when a translation needs more time to read.
function timedLine(line, step) {
  const spec = typeof line === 'string' ? { key: line } : line;
  const dur = typeof spec.dur === 'number' ? spec.dur : spec.dur?.[lang()];
  return { text: t(spec.key), dur: dur ?? step };
}

export class UI {
  constructor(root) {
    this.root = root;
    this.menuStack = [];
    this.navCb = null;
    this.padPrev = {};
    // no default for `lang`: it exists only once the player picks one, otherwise the first save would freeze detection
    this.settings = { master: 0.85, music: 0.7, sfx: 0.9, amb: 0.9, quality: 'high', shake: true };
    try {
      const s = JSON.parse(localStorage.getItem('lamplighter.settings') || 'null');
      if (s) Object.assign(this.settings, s);
    } catch {}
    this.build();
    addEventListener('keydown', (e) => this.onKey(e));
    onLangChange(() => this.applyLang());
  }

  // Redraw the text that stays on screen; one-off text (narration, toasts…) picks the language up next time.
  applyLang() {
    this.title.querySelector('.t-main').textContent = t('title.main');
    this.title.querySelector('.t-sub').textContent = t('title.sub');
    this.title.querySelector('.t-foot').innerHTML = t('title.foot');
    // the title menu stays visible behind a panel opened from it, so redraw it too
    if (this.titleMenu && this.titleMenu !== this.menu) this.renderMenu(this.titleMenu);
    this.renderMenu();
    this.renderPanelText();
    this.oilLabel.textContent = t('hud.oil');
    this.deathEl.textContent = t('death.text');
    this.renderHint();
    this.renderPrompt();
  }

  saveSettings() {
    try {
      localStorage.setItem('lamplighter.settings', JSON.stringify(this.settings));
    } catch {}
  }

  build() {
    const r = this.root;
    // HUD
    this.hud = h('div', 'layer', '');
    this.hud.id = 'hud';
    this.oil = h('div', 'oil', `${LANTERN_SVG}<div class="gauge"><u></u><i></i><b style="left:25%"></b></div><div class="lbl"></div>`);
    this.oilLabel = this.oil.querySelector('.lbl');
    this.oilBar = this.oil.querySelector('.gauge i');
    this.oilGhost = this.oil.querySelector('.gauge u');
    this.oilFlame = this.oil.querySelector('.fl');
    this.oilGlow = this.oil.querySelector('.lf');
    this.hud.appendChild(this.oil);
    this.promptEl = h('div', 'prompt hidden', '');
    this.hud.appendChild(this.promptEl);
    this.hintEl = h('div', 'hint hidden', '');
    this.hud.appendChild(this.hintEl);
    this.toastEl = h('div', 'toast hidden', '');
    this.hud.appendChild(this.toastEl);
    r.appendChild(this.hud);
    this.hud.classList.add('hidden');

    this.narrEl = h('div', 'narr', '');
    r.appendChild(this.narrEl);
    this.chapEl = h('div', 'chapter', '');
    r.appendChild(this.chapEl);
    this.deathEl = h('div', 'death hidden', '');
    r.appendChild(this.deathEl);
    this.endingEl = h('div', 'ending hidden', '');
    r.appendChild(this.endingEl);

    // title
    this.title = h('div', 'layer fade', `
      <div class="t-main"></div>
      <div class="t-sub"></div>
      <div class="t-rule"></div>
      <div class="menu"></div>
      <div class="t-foot"></div>`);
    this.title.id = 'title';
    this.title.classList.add('hidden');
    r.appendChild(this.title);
    this.applyLang();

    this.panel = h('div', 'panel hidden', '<div class="box"></div>');
    r.appendChild(this.panel);
    this.credits = h('div', 'credits hidden', '');
    r.appendChild(this.credits);
  }

  // ---------------------------------------------------------------- menus
  // items: [{label, action, disabled, value(), adjust(dir)}]
  // label may be a function, so a language switch can redraw the open menu in place.
  openMenu(container, items, { onBack, rowClass = 'mi' } = {}) {
    container.innerHTML = '';
    const els = items.map((it, i) => {
      const e = h(rowClass === 'mi' ? 'button' : 'div', rowClass, '');
      if (it.disabled) e.setAttribute('disabled', '');
      e.addEventListener('mouseenter', () => !it.disabled && this.select(i));
      e.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (it.disabled) return;
        this.select(i);
        if (it.adjust) {
          const rect = e.getBoundingClientRect();
          it.adjust(ev.clientX > rect.left + rect.width * 0.6 ? 1 : -1);
          this.renderMenu();
        } else it.action?.();
      });
      container.appendChild(e);
      return e;
    });
    this.menu = { container, items, els, sel: items.findIndex((it) => !it.disabled), onBack };
    this.renderMenu();
  }

  renderMenu(m = this.menu) {
    if (!m) return;
    m.items.forEach((it, i) => {
      const e = m.els[i];
      const label = typeof it.label === 'function' ? it.label() : it.label;
      if (it.value) {
        const v = it.value();
        const inner = typeof v === 'number' ? `<span class="bar"><i style="width:${Math.round(v * 100)}%"></i></span><span>${Math.round(v * 100)}</span>` : `<span>${v}</span>`;
        e.innerHTML = `<span>${label}</span><span class="val">${inner}</span>`;
      } else e.textContent = label;
      e.classList.toggle('sel', i === m.sel);
    });
  }

  select(i) {
    if (!this.menu || this.menu.sel === i) return;
    this.menu.sel = i;
    this.onNav?.('move');
    this.renderMenu();
  }

  nav(dir) {
    const m = this.menu;
    if (!m) return;
    if (dir === 'up' || dir === 'down') {
      const n = m.items.length;
      let i = m.sel;
      for (let k = 0; k < n; k++) {
        i = (i + (dir === 'down' ? 1 : -1) + n) % n;
        if (!m.items[i].disabled) break;
      }
      this.select(i);
    } else if (dir === 'left' || dir === 'right') {
      const it = m.items[m.sel];
      if (it?.adjust) {
        it.adjust(dir === 'right' ? 1 : -1);
        this.onNav?.('move');
        this.renderMenu();
      }
    } else if (dir === 'ok') {
      const it = m.items[m.sel];
      if (it && !it.disabled) {
        if (it.adjust && !it.action) it.adjust(1), this.renderMenu();
        else {
          this.onNav?.('ok');
          it.action?.();
        }
      }
    } else if (dir === 'back') m.onBack?.();
  }

  onKey(e) {
    if (!this.menu || this.menuHidden()) return;
    const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', Space: 'ok', KeyE: 'ok', Escape: 'back' };
    const d = map[e.code];
    if (d) {
      e.preventDefault();
      if (!e.repeat || d === 'left' || d === 'right' || d === 'up' || d === 'down') this.nav(d);
    }
  }

  menuHidden() {
    const c = this.menu?.container;
    if (!c) return true;
    const host = c.closest('.layer, .panel');
    return host?.classList.contains('hidden');
  }

  pollPad() {
    if (!this.menu || this.menuHidden()) return;
    const gp = [...(navigator.getGamepads?.() || [])].find((p) => p && p.connected);
    if (!gp) return;
    const b = (i) => !!gp.buttons[i]?.pressed;
    const ay = gp.axes[1] || 0, ax = gp.axes[0] || 0;
    const st = { up: ay < -0.5 || b(12), down: ay > 0.5 || b(13), left: ax < -0.5 || b(14), right: ax > 0.5 || b(15), ok: b(0), back: b(1) || b(9) };
    for (const k in st) {
      if (st[k] && !this.padPrev[k]) this.nav(k);
    }
    this.padPrev = st;
  }

  // ---------------------------------------------------------------- screens
  showTitle(items) {
    this.title.classList.remove('hidden');
    this.openMenu(this.title.querySelector('.menu'), items);
    this.titleMenu = this.menu;
  }

  hideTitle() {
    this.title.classList.add('hidden');
    this.menu = null;
  }

  // title, html and note are functions, so a language switch can redraw the open panel in place.
  showPanel(title, items, { onBack, note, html } = {}) {
    const box = this.panel.querySelector('.box');
    box.innerHTML = '';
    this.panelTexts = [];
    const add = (tag, cls, text) => {
      const e = box.appendChild(h(tag, cls));
      if (text) this.panelTexts.push([e, text]);
      return e;
    };
    add('h2', '', title);
    if (html) add('div', '', html);
    const rows = add('div', 'rows');
    if (note) add('div', 'note', note);
    this.renderPanelText();
    this.panel.classList.remove('hidden');
    this.openMenu(rows, items, { onBack, rowClass: 'row' });
  }

  renderPanelText() {
    this.panelTexts?.forEach(([e, text]) => (e.innerHTML = text()));
  }

  hidePanel() {
    this.panel.classList.add('hidden');
    this.menu = null;
  }

  // ---------------------------------------------------------------- HUD
  showHud(v) {
    this.hud.classList.toggle('hidden', !v);
  }

  setOil(oil, t) {
    const pct = Math.max(0, Math.min(1, oil)) * 100;
    this.oilBar.style.width = pct + '%';
    this.oilGhost.style.width = pct + '%';
    const low = oil < 0.25;
    this.oil.classList.toggle('low', low);
    const f = 0.4 + Math.sqrt(Math.max(0, oil)) * 0.6;
    this.oilFlame.setAttribute('transform', `translate(15 26) scale(${f * (0.9 + Math.sin(t * 13) * 0.05)}) translate(-15 -26)`);
    this.oilGlow.style.opacity = (0.3 + f * 0.7).toFixed(2);
  }

  setHudVisibility(k) {
    this.oil.style.opacity = k.toFixed(2);
  }

  // spec = { action, text } with `action` a keyLabel action and `text` a string-table key whose {key} slot
  // takes the key icons; the spec and device are kept so a language switch can redraw what is on screen.
  prompt(spec, x, y, holdK = -1, device = 'kb') {
    if (!spec) {
      this._promptSpec = null;
      this.promptEl.classList.add('hidden');
      return;
    }
    this._promptSpec = spec;
    this._promptDevice = device;
    this._promptHold = holdK;
    this.renderPrompt();
    this.promptEl.style.left = x + 'px';
    this.promptEl.style.top = y + 'px';
    this.promptEl.classList.remove('hidden');
  }

  renderPrompt() {
    const spec = this._promptSpec;
    if (!spec) return;
    const holdK = this._promptHold;
    const html = `${t(spec.text, { key: keyLabel(spec.action, this._promptDevice) })}${holdK >= 0 ? `<span class="hold"><i style="width:${Math.round(holdK * 100)}%"></i></span>` : ''}`;
    if (this._prompt !== html) this.promptEl.innerHTML = this._prompt = html;
  }

  // spec = { action, text }: key icons from keyLabel(action), then the string-table text.
  hint(spec, device = 'kb') {
    if (!spec) {
      this._hintSpec = null;
      this._hint = null;
      this.hintEl.classList.add('hidden');
      return;
    }
    this._hintSpec = spec;
    this._hintDevice = device;
    this.oilLabel.textContent = t('hud.oil');
    this.deathEl.textContent = t('death.text');
    this.renderHint();
    this.hintEl.classList.remove('hidden');
  }

  renderHint() {
    const spec = this._hintSpec;
    if (!spec) return;
    const html = `${keyLabel(spec.action, this._hintDevice)}<span>${t(spec.text)}</span>`;
    if (this._hint !== html) this.hintEl.innerHTML = this._hint = html;
  }

  toast(text, sub = '', dur = 4) {
    this.toastEl.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ''}`;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => this.toastEl.classList.add('hidden'), dur * 1000);
  }

  // lines: timed lines (see timedLine), 1.9s apart unless a line overrides it.
  narrate(lines) {
    this._clearNarrTimers();
    this.narrEl.innerHTML = '';
    const entries = lines.map((l) => {
      const { text, dur } = timedLine(l, 1.9);
      const p = h('p', '', text);
      this.narrEl.appendChild(p);
      return { p, dur };
    });
    let delay = 300;
    this._narrTs = entries.map(({ p, dur }) => {
      const id = setTimeout(() => p.classList.add('on'), delay);
      delay += dur * 1000;
      return id;
    });
    this._narrTs.push(setTimeout(() => entries.forEach(({ p }) => p.classList.remove('on')), delay + 3800));
  }

  _clearNarrTimers() {
    this._narrTs?.forEach((id) => clearTimeout(id));
    this._narrTs = null;
  }

  clearNarration() {
    this._clearNarrTimers();
    this.narrEl.querySelectorAll('p').forEach((p) => p.classList.remove('on'));
  }

  chapter(c) {
    const sub = lang() === 'en' ? '' : `<div class="c-sub" style="margin-top:14px">${c.sub}</div>`;
    this.chapEl.innerHTML = `<div class="c-num">${t(c.num)}</div><div class="c-name">${t(c.name)}</div><div class="c-rule"></div>${sub}`;
    this.chapEl.classList.remove('on');
    void this.chapEl.offsetWidth;
    this.chapEl.classList.add('on');
  }

  death(show) {
    this.deathEl.classList.toggle('hidden', !show);
  }

  // lines: timed lines (see timedLine), `gap` seconds apart unless a line overrides it.
  // Returns how many seconds the overrides add to the whole sequence.
  endingText(lines, gap) {
    this.endingEl.innerHTML = '';
    this.endingEl.classList.remove('hidden');
    let delay = 500, extra = 0;
    for (const l of lines) {
      const { text, dur } = timedLine(l, gap);
      const p = h('p', '', text);
      this.endingEl.appendChild(p);
      setTimeout(() => p.classList.add('on'), delay);
      delay += dur * 1000;
      extra += dur - gap;
    }
    return extra;
  }

  hideEndingText() {
    this.endingEl.querySelectorAll('p').forEach((p) => p.classList.remove('on'));
  }

  showCredits(stats, onDone) {
    const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    this.credits.innerHTML = `
      <div class="c-t">${t('title.main')}</div><div class="c-s">${t('title.sub')}</div>
      <div class="stats">
        <div>${fmt(stats.time)}<small>${t('credits.time')}</small></div>
        <div>${stats.fireflies}<small>${t('credits.fireflies')}</small></div>
        <div>${stats.beacons} / ${stats.beaconTotal}<small>${t('credits.beacons')}</small></div>
        <div>${stats.deaths}<small>${t('credits.deaths')}</small></div>
      </div>
      <div class="c-line">${t('credits.generated')}<br>Three.js · Web Audio</div>
      <div class="c-go">${t('credits.thanks')}</div>`;
    this.credits.classList.remove('hidden');
    setTimeout(() => {
      const done = () => {
        removeEventListener('keydown', done);
        removeEventListener('mousedown', done);
        clearInterval(this._padT);
        onDone();
      };
      addEventListener('keydown', done);
      addEventListener('mousedown', done);
      this._padT = setInterval(() => {
        const gp = [...(navigator.getGamepads?.() || [])].find((p) => p && p.connected);
        if (gp && gp.buttons.some((b) => b.pressed)) done();
      }, 100);
    }, 2500);
  }

  hideCredits() {
    this.credits.classList.add('hidden');
  }
}

// Key icons for an action. Which keys belong to an action is game logic and stays language-independent;
// only the names of non-letter keys (Space, mouse buttons) and the "or" between alternatives come from the tables.
export function keyLabel(action, device) {
  const kbd = (name) => `<kbd>${name}</kbd>`;
  const or = `<span class="or">${t('key.or')}</span>`;
  if (device === 'pad') {
    const pad = { move: kbd('←') + kbd('→'), interact: kbd('B'), flare: kbd('X'), raise: kbd('RT'), jump: kbd('A') };
    return pad[action];
  }
  const kb = {
    move: kbd('A') + kbd('D'),
    interact: kbd('E'),
    flare: `${kbd('F')}${or}${kbd(t('key.mouseLeft'))}`,
    raise: `${kbd('Shift')}${or}${kbd(t('key.mouseRight'))}`,
    jump: kbd(t('key.space')),
  };
  return kb[action];
}
