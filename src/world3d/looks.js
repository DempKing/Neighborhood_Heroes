// Look records for characters (kids, grown-ups) and the creator's outfit
// lists. kidModel.js turns a look into a 3D character.
import { EYES as BIBLE_EYES, SKIN as BIBLE_SKIN, CLOTH as C } from '../../art/charstyle/palette.js';
import { hashString, mulberry32 } from '../game/rng.js';
import { Builder } from './build.js';

/** Shirt styles. */
export const TOPS = [
  'tee',
  'graphic tee',
  'polo',
  'raglan',
  'hoodie',
  'sweater',
  'flannel',
  'jacket',
  'jersey',
  'tank',
  'overalls',
];
export const BOTTOMS = ['shorts', 'cargo shorts', 'jeans', 'joggers', 'khakis', 'leggings', 'skirt'];
export const SHOE_TYPES = ['sneakers', 'high-tops', 'slip-ons', 'cleats', 'boots', 'rain boots', 'sandals'];
/** Shoe colors. */
export const SHOE_COLORS = {
  white: C.white[0],
  black: C.charcoal[0],
  red: C.red[0],
  blue: C.blue[0],
  yellow: C.yellow[0],
  purple: C.purple[0],
  green: C.green[0],
  brown: C.brownc[0],
  pink: C.pink[0],
  gray: C.gray[0],
};
/** Pants colors. */
export const PANTS_COLORS = {
  denim: C.denim[0],
  'dark denim': C.navy[0],
  'light denim': C.sky[0],
  khaki: C.khaki[0],
  black: C.charcoal[0],
  gray: C.gray[0],
  navy: C.navy[1],
  olive: C.olive[0],
  maroon: C.red[1],
  purple: C.purple[1],
  pink: C.pink[0],
  white: C.white[0],
  red: C.red[0],
};
/** Hair styles. */
export const HAIR_STYLES = [
  'buzz cut',
  'crew cut',
  'fade',
  'side part',
  'spiky',
  'faux hawk',
  'mohawk',
  'cowlick',
  'messy mop',
  'curtains',
  'bowl cut',
  'shaggy',
  'pixie',
  'curly top',
  'curly afro',
  'high puff',
  'twists',
  'locs',
  'cornrows',
  'box braids',
  'braids',
  'french braid',
  'pigtails',
  'ponytail',
  'headband + ponytail',
  'space buns',
  'top bun',
  'bob',
  'long straight',
  'long wavy',
  'bald',
];

/** Facial expressions. */
const MOODS = {
  'Class Clown': 'grin',
  Troublemaker: 'smirk',
  "Teacher's Pet": 'smile',
  Shy: 'shy',
  Jock: 'grin',
  Bookworm: 'smile',
  Gamer: 'smirk',
  Artist: 'smile',
  'Drama Kid': 'grin',
  'Know-It-All': 'smirk',
  Sweetheart: 'grin',
  Hothead: 'grump',
  Daydreamer: 'shy',
  'Social Butterfly': 'grin',
  'Rule Follower': 'smile',
  Prankster: 'grin',
  Collector: 'smile',
  Entrepreneur: 'smirk',
  'Animal Lover': 'grin',
  'Conspiracy Kid': 'shy',
  You: 'grin',
};

/** Normalize a roster kid (at a grade) into a look. */
export function lookFromKid(kid, grade, heightIn) {
  const L = kid.looks;
  const acc = [...(L.accessories || [])];
  const i = acc.indexOf('backwards cap');
  if (i >= 0 && hashString(kid.id + 'cap') % 2) acc[i] = 'baseball cap';
  return {
    id: kid.id,
    skin: L.skin_tone,
    hairStyle: L.hair_style,
    hairColor: L.hair_color,
    eyeColor: L.eye_color,
    build: L.build,
    heightIn: heightIn ?? L.height_in,
    accessories: acc,
    shirt: L.favorite_color,
    grade,
    mood: MOODS[kid.personality] || 'smile',
    personality: kid.personality,
    top: L.top,
    bottom: L.bottom,
    pants: L.pants,
  };
}

/** A grown-up (named cast members use their character sheets). */
export function adultLook(name, opts = {}) {
  const r = mulberry32(hashString(name));
  const pick = (a) => a[Math.floor(r() * a.length)];
  return {
    id: name,
    name,
    adult: true,
    skin: pick(Object.keys(BIBLE_SKIN)),
    hairStyle:
      opts.hair ||
      pick([
        'side part',
        'bob',
        'buzz cut',
        'long straight',
        'curly afro',
        'ponytail',
        'fade',
        'bald',
        'locs',
      ]),
    hairColor: opts.gray ? 'platinum blonde' : pick(['black', 'dark brown', 'brown', 'blonde', 'auburn']),
    eyeColor: pick(Object.keys(BIBLE_EYES).filter((c) => c !== 'teal')), // teal is Zion's own
    build: pick(['average', 'sturdy', 'round', 'lanky']),
    heightIn: 64 + r() * 10,
    accessories: opts.accessories || (r() < 0.4 ? ['glasses'] : []),
    shirt: opts.shirt || pick(['navy', 'gray', 'teal', 'purple', 'white', 'green', 'red']),
    grade: 99,
    mood: 'smile',
  };
}

/** The game ball for a sport. */
export function ball(sport) {
  const b = new Builder();
  const r = { basketball: 0.15, football: 0.13, baseball: 0.075 }[sport] || 0.145;
  const mark = (c, test) => ({ mat: 'plastic', shade: (x, y, z) => (test(x, y, z) ? c : null) });
  if (sport === 'basketball')
    b.sphere(
      r,
      '#f07f2e',
      0,
      0,
      0,
      [1, 1, 1],
      mark(
        '#4a2618',
        (x, y, z) => Math.abs(x) < 0.05 || Math.abs(y) < 0.05 || Math.abs(Math.hypot(x, y) - 0.72) < 0.05,
      ),
    );
  else if (sport === 'football') {
    b.sphere(
      r,
      '#9c5128',
      0,
      0,
      0,
      [1.55, 0.92, 0.92],
      mark('#ffffff', (x) => Math.abs(Math.abs(x) - 0.72) < 0.06),
    );
    b.rbox(r * 0.8, 0.012, 0.02, '#ffffff', 0, r * 0.88, 0, { mat: 'plastic' });
    for (const x of [-0.6, -0.2, 0.2, 0.6])
      b.rbox(0.012, 0.014, 0.05, '#ffffff', x * r * 0.62, r * 0.9, 0, { mat: 'plastic' });
  } else if (sport === 'baseball')
    b.sphere(
      r,
      '#ffffff',
      0,
      0,
      0,
      [1, 1, 1],
      mark('#e63946', (x, y, z) => Math.abs(Math.abs(x) - 0.55 - z * z * 0.2) < 0.07),
    );
  else {
    b.sphere(r, '#ffffff', 0, 0, 0, [1, 1, 1], { mat: 'plastic' });
    // dark patches where an icosahedron's corners are, like a classic soccer ball
    const g = (1 + Math.sqrt(5)) / 2;
    const l = Math.hypot(1, g);
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        for (const [x, y, z] of [
          [0, s, t * g],
          [s, t * g, 0],
          [t * g, 0, s],
        ])
          b.sphere(r * 0.36, '#2b3150', (x / l) * r * 0.7, (y / l) * r * 0.7, (z / l) * r * 0.7, [1, 1, 1], {
            mat: 'plastic',
          });
  }
  const m = b.mesh();
  m.userData.r = r;
  return m;
}
