// Bundles the game into a single self-contained dist/index.html (JS, CSS, data
// and fonts inlined). That one file runs on the web, itch.io, or in Electron/Steam.
// Usage: node scripts/build.mjs [--dev]
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const r = (...p) => path.join(root, ...p);
const dev = process.argv.includes('--dev');

const fonts = [
  ['Pixelify Sans', 400, '@fontsource/pixelify-sans/files/pixelify-sans-latin-400-normal.woff2'],
  ['Pixelify Sans', 500, '@fontsource/pixelify-sans/files/pixelify-sans-latin-500-normal.woff2'],
  ['Pixelify Sans', 600, '@fontsource/pixelify-sans/files/pixelify-sans-latin-600-normal.woff2'],
  ['Pixelify Sans', 700, '@fontsource/pixelify-sans/files/pixelify-sans-latin-700-normal.woff2'],
  ['Lilita One', 400, '@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2'],
  ['Nunito', 600, '@fontsource/nunito/files/nunito-latin-600-normal.woff2'],
  ['Nunito', 800, '@fontsource/nunito/files/nunito-latin-800-normal.woff2'],
  ['Nunito', 900, '@fontsource/nunito/files/nunito-latin-900-normal.woff2'],
];

async function fontCss() {
  const out = [];
  for (const [family, weight, file] of fonts) {
    try {
      const b64 = (await readFile(r('node_modules', file))).toString('base64');
      out.push(
        `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2');}`,
      );
    } catch {
      console.warn(`! font missing (${file}); falling back to system fonts`);
    }
  }
  return out.join('\n');
}

const js = await build({
  entryPoints: [r('src/main.js')],
  bundle: true,
  minify: !dev,
  sourcemap: dev ? 'inline' : false,
  format: 'iife',
  target: ['chrome100', 'firefox100', 'safari15'],
  write: false,
  legalComments: 'none',
  logLevel: 'warning',
});
const script = js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const css = (await fontCss()) + '\n' + (await readFile(r('styles.css'), 'utf8'));
let html = await readFile(r('index.html'), 'utf8');
html = html
  .replace(/\s*<link rel="preconnect"[^>]*>/g, '')
  .replace(/\s*<link href="https:\/\/fonts\.googleapis[^>]*>/, '')
  // Inline the stylesheet and the script (the tags may be written with or without a closing slash).
  .replace(/<link rel="stylesheet" href="styles\.css"\s*\/?>/, () => `<style>\n${css}\n</style>`)
  .replace(/<script type="module" src="src\/main\.js"><\/script>/, () => `<script>\n${script}\n</script>`);
if (html.includes('href="styles.css"') || html.includes('src="src/main.js"'))
  throw new Error('styles.css or main.js was not inlined');

await mkdir(r('dist'), { recursive: true });
await writeFile(r('dist/index.html'), html);
await writeFile(r('dist/.nojekyll'), '');
console.log(`Built dist/index.html (${(html.length / 1024 / 1024).toFixed(2)} MB)${dev ? ' [dev]' : ''}`);
