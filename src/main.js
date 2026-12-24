// Boot: 3D engine, title screen, creator, then the game.
import { applyKnowledge, knowledgeOn } from './game/knowledge.js';
import { ensureSeason } from './game/league.js';
import { HILLTOP_TEAM } from './game/rivalry.js';
import { loadSlot, newGame, saveToStorage } from './game/state.js';
import { setVolume, startMusic } from './ui/audio.js';
import { showcaseArena, showCreator, showTitle, stopTitleBackdrop } from './ui/creator.js';
import { $, clear, closeAllModals, modal } from './ui/dom.js';
import { Game } from './ui/game.js';
import { setupInput } from './ui/input.js';
import { playMatch } from './ui/match.js';
import { openTalk } from './ui/talk.js';
import { Engine } from './world3d/engine.js';
import { buildVenue } from './world3d/scenes.js';

let engine;
try {
  engine = new Engine($('#view3d'));
} catch (err) {
  document.body.innerHTML =
    '<div class="loading">Neighborhood Heroes needs WebGL (3D graphics). Try another browser or update your graphics drivers.</div>';
  throw err;
}

let game = null;
setupInput(engine, () => game);
// Background music starts with the first click, tap or key press (browsers block audio before that).
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => startMusic(), { once: true });
// Handy for debugging in the console (and for screenshot tests).
window.__bl = {
  closeAllModals,
  engine,
  stopTitle: () => stopTitleBackdrop(),
  arena: (sport) => showcaseArena(engine, sport),
  /** Open a conversation with a kid by id (needs a game in progress). */
  talk: (id) => openTalk(window.__game, id),
  /** Play a match of any sport right now (needs a game in progress). `home` puts it on your own field. */
  match(sport, home = false, slot = null) {
    const s = game.state;
    if (slot != null) s.team.lineupLocks = { [slot]: 'PLAYER' }; // your lineup spot
    s.team.sport = sport;
    if (s.team.roster.length < 9) s.team.roster = ['PLAYER', ...game.debugEligibleFreeAgents(11)];
    const names = home ? [s.team.name, HILLTOP_TEAM] : [HILLTOP_TEAM, s.team.name];
    const g = { home: names[0], away: names[1], crestCup: true, playoff: 'Crest Cup', result: null };
    playMatch(game, g, HILLTOP_TEAM, 4);
  },
  /** Show a sport's field at an upgrade tier (0-4) from above. */
  venue(sport, tier = 2) {
    const ups = Object.fromEntries(
      [
        'goals',
        'lines',
        'flags',
        'benches',
        'seating',
        'scoreboard',
        'announcer',
        'concessions',
        'uniforms',
        'training',
      ].map((k) => [k, tier]),
    );
    const desc = buildVenue(sport, ups, ['#e63946', '#ffffff'], 'Debug Field');
    engine.loadWorld(desc, { x: 0, z: 60, rot: 0 });
    if (engine.player) engine.player.root.visible = false;
    engine.clearNPCs();
    return desc;
  },
};

/** Loads the saved settings. */
function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem('bl-settings')) || {};
  } catch {
    return {};
  }
}

/** Shows the title screen. */
function title() {
  const current = game ? game.state : null;
  if (game) {
    saveToStorage(game.state);
    game.destroy();
    game = null;
  }
  clear($('#panel'));
  clear($('#hud'));
  $('#prompt').classList.remove('show');
  showTitle(
    engine,
    (slot) =>
      showCreator(
        engine,
        (cfg) => {
          // Knowledge from a past run: the new game takes over that run's save slot.
          const legacy = knowledgeOn() && cfg.legacySlot != null ? loadSlot(cfg.legacySlot) : null;
          const state = newGame({
            ...cfg,
            slot: legacy ? cfg.legacySlot : slot,
            seed: Math.floor(Math.random() * 2 ** 31),
          });
          if (legacy) state.rememberedKids = applyKnowledge(state, legacy);
          ensureSeason(state);
          saveToStorage(state);
          start(state);
        },
        slot,
      ),
    (state) => start(state),
    current,
  );
}

/** Starts playing a save. */
function start(state) {
  const settings = loadSettings();
  if (settings.volume != null) setVolume(settings.volume);
  game = new Game(engine, state, { settings, onQuit: title });
  window.__game = game; // handy for debugging in the console
  game.start();
}

// Save whenever the page goes away: phones rarely fire beforeunload.
const saveNow = () => {
  if (game) saveToStorage(game.state);
};
window.addEventListener('beforeunload', saveNow);
window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveNow();
});
window.addEventListener('error', (e) => {
  console.error(e.error || e.message);
  if (game && !document.querySelector('.modal-card.crash')) {
    const m = modal({
      title: 'Whoops!',
      body: `Something went wrong: ${e.message}\nYour game was auto-saved this morning. You can keep playing or reload.`,
    });
    m.el.classList.add('crash');
  }
});
if (window.backyardNative && window.backyardNative.isDesktop) document.body.classList.add('desktop');

// Signs and shirt numbers are drawn with the game's fonts, so load those first.
const fonts = ['600 20px Fredoka', '20px "Lilita One"', '800 20px Nunito'].map((f) => document.fonts.load(f));
Promise.race([Promise.allSettled(fonts), new Promise((r) => setTimeout(r, 1500))]).then(title);
