// The three string tables, keyed by language code. Kept free of DOM access so the build can import it.
import zhHant from './zh-Hant.js';
import en from './en.js';
import ja from './ja.js';

export const BASE_LANG = 'zh-Hant';
export const TABLES = { 'zh-Hant': zhHant, en, ja };
