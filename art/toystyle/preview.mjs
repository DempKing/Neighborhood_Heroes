// Builds art/toystyle/preview.html: roster kids (and a few grown-ups) in the
// current style next to the proposed toy style. Screenshot it to review.
//   node art/toystyle/preview.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { ADULT_CAST, adultSpec } from '../charstyle/adults.js';
import { kidSpec, renderCharacter } from '../charstyle/figure.js';
import { renderToy } from './toy.js';

const kids = JSON.parse(readFileSync(new URL('../../data/kids.json', import.meta.url))).kids.filter((k) => k.grade_at_start === 3);
const want = process.argv[2] ? process.argv[2].split(',') : null;
// A spread of hair styles, skin tones, builds and outfits.
const picks = [];
const seen = new Set();
for (const k of kids) {
  if (want ? !want.includes(k.id) : seen.has(k.looks.hair_style)) continue;
  seen.add(k.looks.hair_style);
  picks.push(k);
}
const N = want ? picks.length : 16;
const sel = picks.slice(0, N);
const adults = ['Mrs. Bramblebee', 'Mr. Okonkwo', 'Ms. Valdez', 'Mr. Pemberton'].map((n) => ADULT_CAST.find((a) => a.name === n)).filter(Boolean);
const img = (svg) => `<img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">`;
const cell = (name, sub, oldSvg, newSvg) => `<div class="cell"><div class="pair"><div class="old">${img(oldSvg)}</div><div class="new">${img(newSvg)}</div></div><b>${name}</b><span>${sub}</span></div>`;
const kidCells = sel.map((k) => {
  const sp = kidSpec(k);
  return cell(`${k.first_name} ${k.last_name}`, `${k.looks.hair_style} · ${k.looks.skin_tone} · ${k.personality}`, renderCharacter(sp), renderToy(sp));
});
const adultCells = adults.map((a) => {
  const sp = adultSpec(a);
  return cell(a.name, a.role, renderCharacter(sp), renderToy(sp));
});
let html = `<!doctype html><meta charset="utf-8"><title>Toy style preview</title><style>
body{margin:0;padding:28px;font-family:system-ui,sans-serif;background:linear-gradient(#eef1f6,#d9dee8);color:#2a1e1a}
h1{margin:0 0 4px;font-size:28px} p{margin:0 0 18px;color:#5b5f6a}
h2{margin:26px 0 10px;font-size:20px}
.grid{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.cell{background:#fff;border-radius:18px;padding:10px 10px 12px;box-shadow:0 4px 14px rgba(30,30,60,.08);display:flex;flex-direction:column;align-items:center}
.pair{display:flex;align-items:flex-end;gap:4px;width:100%;justify-content:center}
.old img{height:150px;opacity:.9} .new img{height:260px}
.old{position:relative}.old:after{content:'now';position:absolute;top:0;left:0;font-size:11px;color:#999}
b{font-size:15px;margin-top:6px} span{font-size:12px;color:#777;text-align:center}
.hero{display:flex;gap:6px;justify-content:center;background:radial-gradient(ellipse at 50% 30%,#fff,#e4e8ef);border-radius:22px;padding:20px 10px 4px}
.hero img{height:330px}
</style><h1>Neighborhood Heroes: proposed character style</h1><p>Small figure = current art. Big figure = new toy style. Same kid data (hair, skin, eyes, build, favorite color, accessories) drives both.</p>
<div class="hero">${sel.slice(0, 6).map((k) => img(renderToy(kidSpec(k)))).join('')}</div>
<h2>3rd graders</h2><div class="grid">${kidCells.join('')}</div>
<h2>Grown-ups (same style, adult proportions)</h2><div class="grid">${adultCells.join('')}</div>`;
// Kids that already have an AI-made render (the other route to this look).
const R = JSON.parse(readFileSync(new URL('../renders/sources.json', import.meta.url)));
const rendered = Object.keys(R).filter((id) => !id.startsWith('_')).map((id) => {
  const k = kids.find((x) => x.id === id);
  const b64 = readFileSync(new URL(`../renders/${id}-front.webp`, import.meta.url)).toString('base64');
  return `<div class="cell"><div class="pair"><div class="new"><img src="data:image/webp;base64,${b64}"></div><div class="new">${img(renderToy(kidSpec(k)))}</div></div><b>${k.first_name} ${k.last_name}</b><span>AI render (left) · toy style (right)</span></div>`;
});
html += `<h2>Route B: AI renders (8 kids already have one) next to the toy style</h2><div class="grid">${rendered.join('')}</div>`;
writeFileSync(new URL('./preview.html', import.meta.url), html);
console.log(`preview.html: ${sel.length} kids, ${adults.length} adults`);
