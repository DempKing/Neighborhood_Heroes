// Shared test helpers.
import { finishTalk, TALKS } from '../src/game/talks.js';

/** Wins every team talk (shirts, field, league) with the right answers. */
export function winTalks(state) {
  for (const id of Object.keys(TALKS))
    finishTalk(
      state,
      id,
      TALKS[id].rounds.map((r) => r.options.findIndex((o) => o.good)),
    );
}
export const opts = (sport = 'soccer') => ({
  name: 'Tess',
  sport,
  teamName: 'Test Tigers',
  seed: 1234,
  look: { skin: 'tan', hair: 'spiky', hairColor: 'brown', shirt: 'red' },
});
