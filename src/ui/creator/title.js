// The title screen, save slots and loading a game.
import { SPORTS } from '../../data/world.js';
import { knowledgeOn, knowledgeSummary, setKnowledgeOn } from '../../game/knowledge.js';
import {
  deleteSlot,
  deserialize,
  freeSlot,
  listSlots,
  loadFromStorage,
  playerGrade,
  saveToStorage,
  yearOf,
} from '../../game/state.js';
import { dayInfo, formatTime } from '../../game/time.js';
import { buildVenue } from '../../world2d/scenes.js';
import { sfx } from '../audio.js';
import { $, btn, clear, h, modal } from '../dom.js';
import { buildLogo } from '../logo.js';

// The title screen is just the word art on a painted sunburst sky (CSS), so
// the game world isn't drawn behind it.
export function titleBackdrop(engine) {
  stopTitleBackdrop();
  engine.clearNPCs();
  engine.world = null; // nothing to render behind the title
}
export function stopTitleBackdrop() {}
/** Show a sport's backyard venue (debug / screenshots). */
export function showcaseArena(engine, sport = 'soccer') {
  const desc = buildVenue(
    sport,
    {
      goals: 1,
      lines: 1,
      flags: 1,
      benches: 1,
      seating: 0,
      scoreboard: 0,
      announcer: 0,
      concessions: 0,
      uniforms: 1,
      training: 0,
    },
    ['#e63946', '#ffffff'],
    'BACKYARD',
  );
  engine.loadWorld(desc, desc.spawn);
  if (engine.player) engine.player.root.visible = false;
  const f = desc.fieldInfo;
  engine.cinematic({ x: f.cx, z: f.cz }, Math.max(f.L, f.W) * 0.55, {});
  return desc;
}
/**
 * Title screen. Continue = the most recently played save; Load Game = pick any of the four
 * slots (or import a file); New Game = start fresh in a free slot (or replace one).
 * onNew(slot) starts the creator for that slot; onContinue(state) starts a loaded game.
 */
export function showTitle(engine, onNew, onContinue, current = null) {
  titleBackdrop(engine);
  const ov = $('#overlay');
  clear(ov);
  ov.classList.add('show');
  // The newest save on disk, or the game you just quit (if storage is blocked).
  const saved = loadFromStorage() || current;
  const go = (st) => {
    stopTitleBackdrop();
    onContinue(st);
  };
  const slots = listSlots();
  const any = slots.some((x) => x.state);
  const newGame = () => {
    const free = freeSlot();
    if (free >= 0) {
      stopTitleBackdrop();
      onNew(free);
      return;
    }
    slotPicker(
      'All four save slots are full',
      'Pick a save to replace with your new game.',
      'Replace',
      (i) => {
        stopTitleBackdrop();
        onNew(i);
      },
      () => showTitle(engine, onNew, onContinue, current),
    );
  };
  ov.appendChild(
    h(
      'div',
      { class: 'screen title-screen' },
      h(
        'div',
        { class: 'title-sky' },
        pixelCloud(1, 'c1'),
        pixelCloud(2, 'c2'),
        pixelCloud(3, 'c3'),
        titleTown(),
      ),
      h(
        'div',
        { class: 'title-wrap' },
        buildLogo(),
        h(
          'div',
          { class: 'title-buttons' },
          saved
            ? btn(
                h(
                  'span',
                  { class: 'cont' },
                  'Continue',
                  h(
                    'small',
                    {},
                    `${saved.player?.name || 'Rookie'} · ${saved.team.name} · Day ${saved.time.day}`,
                  ),
                ),
                () => go(saved),
                'big green',
              )
            : null,
          btn('New Game', newGame, saved ? 'big white' : 'big'),
          btn('Load Game', () => loadScreen(engine, onNew, onContinue, current), any ? 'big white' : 'white'),
        ),
      ),
    ),
  );
}
/**
 * A puffy pixel-art cloud: a few round lumps on a flat bottom, white on top,
 * a cool blue-gray underside and a soft blue outline. Drifts across in CSS.
 */
function pixelCloud(seed, cls) {
  const scale = Math.max(2, Math.round(window.innerWidth / 420));
  const W = 64;
  const H = 26;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  cv.className = `title-cloud-px ${cls}`;
  cv.style.width = `${W * scale}px`;
  cv.style.height = `${H * scale}px`;
  const c = cv.getContext('2d');
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  // lumps: [center x, center y, radius]
  const lumps = [
    [14, 17, 7],
    [26, 12, 9 + Math.floor(rnd() * 2)],
    [39, 11, 8 + Math.floor(rnd() * 3)],
    [50, 16, 7],
  ];
  const inside = (x, y) =>
    y <= 22 && lumps.some(([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r);
  const shadeAt = (x, y) => {
    // lower part of each lump (and the flat bottom) is the shadow side
    if (y >= 20) return '#c9def0';
    const below = lumps.some(
      ([cx, cy, r]) => (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r && y + 0.5 - cy > r * 0.35,
    );
    return below ? '#e3eef8' : '#ffffff';
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (inside(x, y)) {
        c.fillStyle = shadeAt(x, y);
        c.fillRect(x, y, 1, 1);
      } else if (inside(x + 1, y) || inside(x - 1, y) || inside(x, y + 1) || inside(x, y - 1)) {
        c.fillStyle = '#8fb8dc';
        c.fillRect(x, y, 1, 1);
      }
    }
  return cv;
}
/**
 * A strip of pixel art along the bottom of the title screen: a one-sided street
 * of colorful houses and shops, a promenade with lamps, and the sea. It's drawn
 * once at a tiny size and scaled up with hard pixel edges.
 */
function titleTown() {
  const scale = Math.max(2, Math.round(window.innerWidth / 420));
  const W = Math.ceil(window.innerWidth / scale) + 1;
  const H = 96;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  cv.className = 'title-town';
  cv.style.width = `${W * scale}px`;
  cv.style.height = `${H * scale}px`;
  const c = cv.getContext('2d');
  const ink = '#2b1d16';
  const rect = (x, y, w, hh, col) => {
    c.fillStyle = col;
    c.fillRect(x, y, w, hh);
  };
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  // ground line, promenade, railing and sea
  rect(0, 56, W, 4, '#7bab4f');
  rect(0, 60, W, 10, '#dcc3a1');
  for (let x = 0; x < W; x += 6) rect(x + (Math.floor(x / 6) % 2 ? 3 : 0), 64, 1, 1, '#c3a681');
  rect(0, 70, W, 2, ink);
  for (let x = 2; x < W; x += 8) rect(x, 66, 1, 4, '#f4ead5');
  rect(0, 66, W, 1, '#f4ead5');
  rect(0, 72, W, H - 72, '#4f9fd4');
  rect(0, 72, W, 3, '#6cb6e2');
  for (let i = 0; i < 40; i++)
    rect(Math.floor(rnd() * W), 76 + Math.floor(rnd() * 18), 4 + Math.floor(rnd() * 4), 1, '#b9e1f5');
  // houses and shops along the far side of the street
  const walls = ['#f2d6a2', '#e8b78e', '#ffd6e0', '#cfe0c3', '#bde0fe', '#f6e2b3', '#e9a87c', '#d8c3f0'];
  const roofs = ['#c0503a', '#7a3b2e', '#e07a4f', '#4a5f8a', '#8c4a3a'];
  let x = -6;
  let i = 0;
  while (x < W) {
    const w = 26 + Math.floor(rnd() * 14);
    const hh = 20 + Math.floor(rnd() * 14);
    const top = 56 - hh;
    const wall = walls[i % walls.length];
    const roof = roofs[Math.floor(rnd() * roofs.length)];
    rect(x - 1, top - 1, w + 2, hh + 2, ink);
    rect(x, top, w, hh, wall);
    rect(x, top + hh - 2, w, 2, 'rgba(0,0,0,0.12)');
    // roof: a stepped pitched roof
    const rh = 8 + Math.floor(rnd() * 4);
    for (let r = 0; r < rh; r++) {
      const inset = Math.round((r * (w / 2 + 2)) / rh);
      rect(x - 2 + inset, top - 1 - r, w + 4 - inset * 2, 1, r === rh - 1 ? ink : roof);
      rect(x - 3 + inset, top - 1 - r, 1, 1, ink);
      rect(x + w + 2 - inset, top - 1 - r, 1, 1, ink);
    }
    rect(x - 3, top - 1, w + 6, 1, ink);
    // windows, door, and a striped awning on every third building (a shop)
    const shop = i % 3 === 1;
    for (let wx = x + 4; wx < x + w - 6; wx += 9) {
      rect(wx - 1, top + 3, 7, 7, ink);
      rect(wx, top + 4, 5, 5, '#9fd3ee');
      rect(wx, top + 4, 2, 2, '#e6f6ff');
    }
    const dx = x + Math.floor(w / 2) - 3;
    rect(dx - 1, 56 - 11, 8, 11, ink);
    rect(dx, 56 - 10, 6, 10, shop ? '#5a7a3a' : '#9a5a36');
    if (shop) {
      for (let k = 0; k < w; k += 4) rect(x + k, top + hh - 16, 2, 4, '#e0503f');
      for (let k = 2; k < w; k += 4) rect(x + k, top + hh - 16, 2, 4, '#fff4e0');
      rect(x, top + hh - 12, w, 1, ink);
    }
    // a tree between some buildings
    if (rnd() < 0.45) {
      const tx = x + w + 1;
      rect(tx + 1, 46, 2, 10, '#6e4a2c');
      rect(tx - 3, 37, 10, 10, ink);
      rect(tx - 2, 38, 8, 8, '#5fae45');
      rect(tx - 1, 39, 3, 2, '#8fd06a');
    }
    x += w + 4;
    i++;
  }
  // street lamps on the promenade
  for (let lx = 14; lx < W; lx += 46) {
    rect(lx, 46, 1, 18, ink);
    rect(lx - 2, 44, 5, 3, ink);
    rect(lx - 1, 45, 3, 1, '#ffe9a8');
  }
  return cv;
}
/** One line describing a save slot. */
function slotSummary(st) {
  const info = dayInfo(st.time.day);
  const sp = SPORTS[st.team.sport];
  const ago = st.savedAt ? timeAgo(st.savedAt) : 'a while ago';
  return [
    h('b', {}, `${st.player?.name || 'Rookie'} · ${sp ? sp.icon : ''} ${st.team.name}`),
    h(
      'div',
      { class: 'muted' },
      `Year ${yearOf(st)} · ${info.dateLabel} ${formatTime(st.time.minute)} · Grade ${playerGrade(st)}`,
    ),
    h(
      'div',
      { class: 'muted' },
      `$${(+st.money).toFixed(2)} · ${st.team.roster.length} on the team · last played ${ago}`,
    ),
  ];
}
/** "5 minutes ago" style text for a time. */
function timeAgo(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const hr = Math.round(m / 60);
  if (hr < 24) return `${hr} hr ago`;
  return new Date(t).toLocaleDateString();
}
/** Load Game: every slot, with Load / Delete, plus importing a save file. */
function loadScreen(engine, onNew, onContinue, current) {
  const ov = $('#overlay');
  clear(ov);
  const back = () => showTitle(engine, onNew, onContinue, current);
  const fileInput = h('input', {
    type: 'file',
    accept: '.json,application/json',
    style: { display: 'none' },
  });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0];
    if (!f) return;
    let st;
    try {
      st = deserialize(await f.text());
    } catch (e) {
      modal({ title: 'Oops', body: `That file isn't a Neighborhood Heroes save. (${e.message})` });
      return;
    }
    slotPicker(
      'Import save file',
      `Put ${st.player?.name || 'this save'}'s game (${st.team.name}) in which slot?`,
      'Put it here',
      (i) => {
        st.slot = i;
        saveToStorage(st);
        stopTitleBackdrop();
        onContinue(st);
      },
      () => loadScreen(engine, onNew, onContinue, current),
    );
  });
  const list = h('div', { class: 'slot-list' });
  for (const { slot, state } of listSlots()) {
    list.appendChild(
      h(
        'div',
        { class: `slot-card ${state ? '' : 'empty'}` },
        h('div', { class: 'slot-num' }, `${slot + 1}`),
        h(
          'div',
          { class: 'slot-info' },
          ...(state
            ? slotSummary(state)
            : [h('b', {}, 'Empty slot'), h('div', { class: 'muted' }, 'Start a new game here.')]),
        ),
        h(
          'div',
          { class: 'btn-row' },
          state
            ? btn(
                'Load',
                () => {
                  stopTitleBackdrop();
                  onContinue(state);
                },
                'green',
              )
            : btn(
                'New game here',
                () => {
                  stopTitleBackdrop();
                  onNew(slot);
                },
                'white',
              ),
          state
            ? btn(
                '🗑',
                () =>
                  modal({
                    title: `Delete slot ${slot + 1}?`,
                    body: `${state.player?.name || 'This'}'s game with the ${state.team.name} will be gone for good.`,
                    buttons: [
                      {
                        label: 'Delete it',
                        cls: 'red',
                        onClick: () => {
                          deleteSlot(slot);
                          loadScreen(engine, onNew, onContinue, current);
                        },
                      },
                      { label: 'Keep it', cls: 'white' },
                    ],
                  }),
                'white',
                { title: 'Delete this save' },
              )
            : null,
        ),
      ),
    );
  }
  ov.appendChild(
    h(
      'div',
      { class: 'screen title-screen slot-screen' },
      h(
        'div',
        { class: 'card slot-panel' },
        h('h2', {}, '📂 Load Game'),
        list,
        h(
          'div',
          { class: 'btn-row' },
          btn('⬆️ Import save file…', () => fileInput.click(), 'white'),
          btn('← Back', back, 'white'),
          fileInput,
        ),
      ),
    ),
  );
}
/** Choose a slot for something (new game when full, or an imported file). Filled slots ask first. */
function slotPicker(title, text, verb, onPick, onBack) {
  const ov = $('#overlay');
  clear(ov);
  const list = h('div', { class: 'slot-list' });
  for (const { slot, state } of listSlots()) {
    const pickIt = () =>
      state
        ? modal({
            title: `Replace slot ${slot + 1}?`,
            body: `${state.player?.name || 'That'}'s game with the ${state.team.name} will be overwritten.`,
            buttons: [
              { label: 'Replace it', cls: 'red', onClick: () => onPick(slot) },
              { label: 'Cancel', cls: 'white' },
            ],
          })
        : onPick(slot);
    list.appendChild(
      h(
        'div',
        { class: `slot-card ${state ? '' : 'empty'}` },
        h('div', { class: 'slot-num' }, `${slot + 1}`),
        h('div', { class: 'slot-info' }, ...(state ? slotSummary(state) : [h('b', {}, 'Empty slot')])),
        h('div', { class: 'btn-row' }, btn(state ? verb : 'Use this slot', pickIt, state ? 'red' : 'green')),
      ),
    );
  }
  ov.appendChild(
    h(
      'div',
      { class: 'screen title-screen slot-screen' },
      h(
        'div',
        { class: 'card slot-panel' },
        h('h2', {}, title),
        h('p', { class: 'muted' }, text),
        list,
        h('div', { class: 'btn-row' }, btn('← Back', onBack, 'white')),
      ),
    ),
  );
}
/**
 * New game: carry what you knew about the kids from one of your saved runs?
 * The new run takes over (overwrites) that save. Sets cfg.legacySlot.
 */
export function knowledgeRow(cfg) {
  const saves = listSlots()
    .filter((x) => x.state)
    .map((x) => ({ ...x, sum: knowledgeSummary(x.state) }))
    .sort((a, b) => (b.state.savedAt || 0) - (a.state.savedAt || 0));
  const box = h('div', {});
  const draw = () => {
    clear(box);
    const on = knowledgeOn();
    if (!on || !saves.length) cfg.legacySlot = null;
    else if (cfg.legacySlot == null || !saves.some((x) => x.slot === cfg.legacySlot))
      cfg.legacySlot = (saves.find((x) => x.sum.kids) || saves[0]).slot;
    box.append(
      h(
        'label',
        { class: 'switch-row' },
        h('input', {
          type: 'checkbox',
          checked: on,
          onchange: (e) => {
            setKnowledgeOn(e.target.checked);
            sfx('click');
            draw();
          },
        }),
        h('span', { class: 'switch' }),
        h('b', {}, '🧠 Remember the kids from a past run'),
      ),
    );
    if (!on) {
      box.append(h('div', { class: 'muted' }, "Starting fresh: you won't know anybody."));
      return;
    }
    if (!saves.length) {
      box.append(
        h(
          'div',
          { class: 'muted' },
          'No saved runs yet. Next time, you can carry over everything you learned about the kids.',
        ),
      );
      return;
    }
    box.append(
      h(
        'div',
        { class: 'muted' },
        "Pick the run to remember. Your new game REPLACES that save. You'll know every kid you knew there (names, stats, routines, likes), but they won't remember you.",
      ),
      h(
        'div',
        { class: 'legacy-list' },
        ...saves.map(({ slot, state, sum }) =>
          h(
            'div',
            {
              class: `legacy-card ${cfg.legacySlot === slot ? 'sel' : ''}`,
              onclick: () => {
                cfg.legacySlot = slot;
                sfx('click');
                draw();
              },
            },
            h('b', {}, `Slot ${slot + 1}: ${state.player?.name || 'Rookie'} · ${state.team.name}`),
            h('div', { class: 'muted' }, `Grade ${playerGrade(state)}, day ${state.time.day}`),
            h(
              'div',
              {},
              sum.kids
                ? `🧠 ${sum.named} names · ${sum.stats} stats (${sum.exact} exact) · ${sum.routines} routine spots`
                : 'Knew nobody yet',
            ),
            cfg.legacySlot === slot
              ? h('div', { class: 'legacy-warn' }, '⚠️ This save will be overwritten')
              : null,
          ),
        ),
      ),
    );
  };
  draw();
  return h('div', { class: 'field-row' }, h('label', {}, 'Past runs'), box);
}
