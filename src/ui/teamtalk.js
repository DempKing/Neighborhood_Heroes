// Plays a team talk (talks.js): one question per screen, then the verdict.
import { finishTalk, talkReady, talkRetryDay, talkText, TALKS } from '../game/talks.js';
import { sfx } from './audio.js';
import { modal } from './dom.js';

/** Runs the conversation `id`; calls `onWin` if every answer was right. */
export function runTalk(game, id, onWin = null) {
  const s = game.state;
  const T = TALKS[id];
  if (!talkReady(s, id)) {
    modal({
      title: T.who,
      body: `${talkText(s, T.no)}\n\n(Try again on day ${talkRetryDay(s, id)}.)`,
    });
    return;
  }
  const picks = [];
  const round = (i) => {
    if (i >= T.rounds.length) {
      const r = finishTalk(s, id, picks);
      sfx(r.ok ? 'good' : 'bad');
      modal({
        title: r.ok ? `${T.title}: done! ✓` : `${T.who} isn't convinced`,
        body: r.ok ? r.text : `${r.text}\n\n(You can try again tomorrow.)`,
        onClose: () => {
          game.hud.render();
          if (r.ok && onWin) onWin();
        },
      });
      return;
    }
    const R = T.rounds[i];
    modal({
      title: `${T.who} (${i + 1}/${T.rounds.length})`,
      body: talkText(s, i === 0 ? `${T.open}\n\n${R.q}` : R.q),
      dismissable: false,
      buttons: R.options.map((o, k) => ({
        label: talkText(s, o.text),
        cls: 'white',
        onClick: () => {
          picks.push(k);
          round(i + 1);
        },
      })),
    });
  };
  round(0);
}
