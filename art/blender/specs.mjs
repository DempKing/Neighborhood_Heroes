// Dumps character specs (the same data the 2D art uses) as JSON for the Blender builder.
//   node art/blender/specs.mjs [KID-001,KID-002|all] > specs.json
import { readFileSync } from 'node:fs';
import { ADULT_CAST, adultSpec } from '../charstyle/adults.js';
import { kidSpec } from '../charstyle/figure.js';

const kids = JSON.parse(readFileSync(new URL('../../data/kids.json', import.meta.url))).kids;
const arg = process.argv[2] || 'all';
const want = arg === 'all' ? null : new Set(arg.split(','));
const out = [];
for (const k of kids) if (!want || want.has(k.id)) out.push({ ...kidSpec(k), likes: k.likes });
for (const a of ADULT_CAST) {
  const sp = adultSpec(a);
  if (!want || want.has(sp.id) || (arg === 'all')) out.push(sp);
}
process.stdout.write(JSON.stringify(out));
