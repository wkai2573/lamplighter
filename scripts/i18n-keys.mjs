// Compares the key sets of the three string tables against the base language.
// Run alone (bun scripts/i18n-keys.mjs) or through the build, which fails on any difference.
import { BASE_LANG, TABLES } from '../src/i18n/tables.js';

export function keyDiff() {
  const base = new Set(Object.keys(TABLES[BASE_LANG]));
  const problems = [];
  for (const [code, table] of Object.entries(TABLES)) {
    if (code === BASE_LANG) continue;
    const keys = new Set(Object.keys(table));
    const missing = [...base].filter((k) => !keys.has(k));
    const extra = [...keys].filter((k) => !base.has(k));
    if (missing.length) problems.push(`${code} 缺少：${missing.join(', ')}`);
    if (extra.length) problems.push(`${code} 多出：${extra.join(', ')}`);
  }
  return problems;
}

if (import.meta.main ?? process.argv[1]?.endsWith('i18n-keys.mjs')) {
  const problems = keyDiff();
  if (problems.length) {
    console.error(`三語字串表的 key 不一致（以 ${BASE_LANG} 為準）：\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('三語字串表的 key 一致');
}
