// The single source of player-visible text.
// Language detection happens in the inline script of index.html before this bundle loads; it leaves the
// result in <html lang> and exposes window.__pageLang(code), which also owns the tab title and the
// loading-screen text. This module only reads that result and calls back into it on a switch.
import { BASE_LANG, TABLES } from './tables.js';

export const LANGS = Object.keys(TABLES);
// Option names in the settings panel: each language written in itself, never translated.
export const LANG_NAMES = { 'zh-Hant': '繁體中文', en: 'English', ja: '日本語' };

let current = LANGS.includes(document.documentElement.lang) ? document.documentElement.lang : BASE_LANG;
const listeners = new Set();

export function lang() {
  return current;
}

// t('key') or t('key', { name: '…' }) — {name} placeholders are filled from params.
// A key missing from the current language falls back to the base language, then to the key itself.
export function t(key, params) {
  let s = TABLES[current][key] ?? TABLES[BASE_LANG][key] ?? key;
  if (params) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in params ? params[k] : m));
  return s;
}

export function setLang(code) {
  if (!LANGS.includes(code) || code === current) return;
  current = code;
  if (window.__pageLang) window.__pageLang(code);
  else document.documentElement.lang = code;
  listeners.forEach((fn) => fn(code));
}

// Returns an unsubscribe function.
export function onLangChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
