import * as esbuild from 'esbuild';
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { keyDiff } from './i18n-keys.mjs';

// a language missing or adding a key fails the build, so an untranslated string never ships
const problems = keyDiff();
if (problems.length) {
  console.error(`三語字串表的 key 不一致（建置中止）：\n  ${problems.join('\n  ')}`);
  process.exit(1);
}

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist', { recursive: true });

await esbuild.build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  outfile: 'dist/app.js',
  format: 'iife',
  target: 'es2020',
  legalComments: 'eof',
  define: { __DEV__: 'false' },
  logLevel: 'info',
});

// strip the dev-only live-reload snippet from the page
const html = readFileSync('www/index.html', 'utf8').replace(/<!--DEV-->[\s\S]*?<!--\/DEV-->/, '');
writeFileSync('dist/index.html', html);
copyFileSync('www/style.css', 'dist/style.css');
copyFileSync('www/thumb.webp', 'dist/thumb.webp');
console.log('built → dist/');
