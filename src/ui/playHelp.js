// The words for match controls: prompts that name the right button for whatever
// you're holding (keyboard, touch or controller), and the how-to-play card per sport.
import { h } from './dom.js';

const KEYS = {
  keyboard: { move: 'WASD / arrows', pass: 'E', shoot: 'Space', sprint: 'Shift', throw: '1-6' },
  pad: { move: 'Left stick', pass: 'A', shoot: 'X', sprint: 'RT', throw: '' },
  touch: { move: 'Left thumb', pass: 'PASS', shoot: 'SHOOT', sprint: 'SPRINT', throw: 'Tap a number:' },
};

/**
 * Fills in {move}, {pass}, {shoot}, {sprint} and {throw}. On touch, the two action
 * buttons go by what's written on them right now.
 */
export function fillKeys(text, mode, labels = {}) {
  const keys = { ...KEYS[mode] };
  if (mode === 'touch') {
    if (labels.pass) keys.pass = labels.pass;
    if (labels.shoot) keys.shoot = labels.shoot;
  }
  let t = text;
  if (!keys.throw) t = t.replace(/\{throw\}[^·]*· /, ''); // controllers aim with the stick instead
  if (mode === 'touch') t = t.replace(/ · \{sprint\} sprint/, ''); // that button says it all
  t = t.replace(/\{(\w+)\}/g, (all, k) => keys[k] ?? all);
  // "PASS pass to 🎯" -> "PASS to 🎯"
  if (mode === 'touch') for (const w of [keys.pass, keys.shoot]) t = t.replace(`${w} ${w.toLowerCase()}`, w);
  return t;
}

/** One row per action: [what you want to do, how]. */
const MOVES = {
  soccer: [
    ['Pass', '{pass}. It goes to the 🎯 kid: aim with the stick'],
    ['Shoot', 'Hold {shoot} for power, let go to shoot. Up / down picks the corner'],
    ['Get the ball', 'Run into space and press {pass} to call for it'],
    ['Tackle', '{shoot} close to the ball'],
    ['In goal', 'You mind the goal by yourself until you move. {shoot} to dive'],
  ],
  basketball: [
    ['Pass', '{pass}. It goes to the 🎯 kid: aim with the stick'],
    ['Shoot', 'Hold {shoot}, let go in the green'],
    ['Steal', '{shoot} right next to the dribbler'],
    ['Block / rebound', '{shoot} to jump'],
    ['Get the ball', 'Get open and press {pass} to call for it'],
  ],
  football: [
    ['Quarterback', '{shoot} to snap, then again to hand off'],
    ['Throw', null],
    ['Receiver', 'You run your route until you steer. Press {pass} to call for the ball'],
    ['Juke', '{shoot} while you run'],
    ['Defense', 'Stay with the 👀 kid. {shoot} close to the runner pulls the flag'],
  ],
  baseball: [
    ['Swing', '{shoot} when the bar hits the green. Hold up = fly ball, down = grounder'],
    ['Run the bases', '{pass} go for one more, {shoot} hold up'],
    ['Waiting to bat', 'Hold {shoot} to speed up'],
    ['Pitcher', 'Aim with up / down. Hold {shoot}, let go in the green'],
    ['Field', 'Run to the ball. Hold toward a base and press {shoot} to throw there'],
  ],
};
const THROW = {
  keyboard: '1-6 for the kid with that number, or E for the 🎯 kid',
  touch: "Tap a kid's number, or THROW for the 🎯 kid",
  pad: 'Aim with the stick, A throws to the 🎯 kid',
};
const SPRINT = {
  keyboard: 'Hold Shift',
  touch: 'Push the stick well past its ring, or hold SPRINT',
  pad: 'Hold RT',
};
// On touch the buttons change name with the situation, so say which color to press.
const TOUCH_BUTTONS = { pass: 'the blue button', shoot: 'the red button' };

/** The controls for a sport, written for the device in use. You only ever play your own character. */
export function howToPlay(sport, mode) {
  const names = { ...KEYS[mode], ...(mode === 'touch' ? TOUCH_BUTTONS : {}) };
  const fill = (t) => {
    const s = t.replace(/\{(\w+)\}/g, (all, k) => names[k] ?? all);
    return s[0].toUpperCase() + s.slice(1);
  };
  const rows = [
    ['Move', mode === 'touch' ? 'Drag your left thumb' : names.move],
    ...(sport === 'baseball' ? [] : [['Sprint', SPRINT[mode]]]),
    ...MOVES[sport].map(([what, how]) => [what, how ? fill(how) : THROW[mode]]),
  ];
  rows.unshift(['You', 'You play your own character. Your teammates play by themselves']);
  return h(
    'div',
    { class: 'play-howto' },
    ...rows.flatMap(([what, how]) => [h('b', {}, what), h('span', {}, how)]),
  );
}

/** Has this sport's card been shown on this device? (Asking marks it as shown.) */
export function seenHowTo(sport) {
  try {
    const seen = (localStorage.getItem('bl-howto') || '').split(',');
    if (seen.includes(sport)) return true;
    localStorage.setItem('bl-howto', [...seen, sport].filter(Boolean).join(','));
    return false;
  } catch {
    return true; // no storage: the card is still in the pause menu
  }
}
