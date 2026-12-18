// Team talks: the conversations that get your team into the league.
// Joining costs no money. Instead you talk Mom into making team shirts, Dad
// into building the field, and Commissioner Gertrude into signing you up.
// Every answer has to be the right one; a slip means trying again tomorrow.
import { SPORTS, UPGRADES } from '../data/world.js';
import { addLog } from './state.js';

/** The conversations, in the order you usually have them. */
export const TALKS = {
  shirts: {
    who: 'Mom',
    title: 'Team shirts',
    label: 'Talk Mom into making team shirts (at home)',
    open: '"Team shirts? Sit down, Coach. Let\'s hear it."',
    rounds: [
      {
        q: '"Shirts for who, exactly?"',
        options: [
          { text: 'For my team! The league says everybody needs a matching shirt.', good: true },
          { text: 'For me. I just really like shirts.', good: false },
          { text: "Doesn't matter. Just get them.", good: false },
        ],
      },
      {
        q: '"Store-bought team shirts add up fast, you know."',
        options: [
          { text: "So? You have a credit card. I've seen it.", good: false },
          { text: "Could we make them? Plain shirts and fabric paint. I'll help.", good: true },
          { text: "I'll borrow some from the lost and found.", good: false },
        ],
      },
      {
        q: '"And who\'s washing a pile of sweaty shirts every week?"',
        options: [
          { text: 'Not it!', good: false },
          { text: "The other kids can wear them dirty. It's tradition.", good: false },
          { text: "Me. I'll wash them after every game. Promise.", good: true },
        ],
      },
    ],
    yes: '"Okay, Coach. Fabric paint it is. Everyone who joins the {team} gets a shirt."',
    no: '"Hmm. Think it over and ask me again tomorrow, sweetie."',
  },
  setup: {
    who: 'Dad',
    title: 'The field',
    label: 'Ask Dad to help build the field: {gear} (at home)',
    open: '"You want to do WHAT to the backyard?"',
    rounds: [
      {
        q: '"Okay. What\'s the backyard for?"',
        options: [
          { text: 'Practices and home games for my {sport} team!', good: true },
          { text: "A giant hole. Don't worry about it.", good: false },
          { text: 'A party. Every weekend. Forever.', good: false },
        ],
      },
      {
        q: '"We\'d need some equipment. Where\'s that coming from?"',
        options: [
          { text: "Can't you just buy the real stuff?", good: false },
          { text: "I'll borrow it from the Hilltop kids. Permanently.", good: false },
          { text: "There's old wood in the garage. We could build it together this weekend.", good: true },
        ],
      },
      {
        q: '"And what about Mom\'s flower bed?"',
        options: [
          { text: "We'll keep the field away from it, and I'll rope it off.", good: true },
          { text: 'Flowers are just weeds that got lucky.', good: false },
          { text: 'Can we... move it?', good: false },
        ],
      },
    ],
    yes: '"Alright, grab the toolbox! One {gear}, coming right up."',
    no: '"I don\'t know, kiddo. Come back with a better plan tomorrow."',
  },
  league: {
    who: 'Commissioner Gertrude',
    title: 'League sign-up',
    label: "Answer Commissioner Gertrude's questions at the Library league desk",
    open: '"A new team? Hm. I have some questions first."',
    rounds: [
      {
        q: '"Team name and sport, please."',
        options: [
          { text: 'Uh... Team... Something? We play... balls?', good: false },
          { text: 'The {team}, playing {sport}!', good: true },
          { text: 'Why do you need to know? Are you a spy?', good: false },
        ],
      },
      {
        q: '"Who is the responsible adult for this team?"',
        options: [
          { text: "Me! I'm very mature for my age.", good: false },
          { text: "Nobody. That's the beauty of it.", good: false },
          { text: "My mom and dad. They said yes and they're helping out.", good: true },
        ],
      },
      {
        q: '"Do you agree to the league rules and good sportsmanship?"',
        options: [
          { text: 'Yes. Play fair and shake hands after every game.', good: true },
          { text: 'Depends. Are the rules fair?', good: false },
          { text: 'Sure, sure. *crosses fingers behind back*', good: false },
        ],
      },
    ],
    yes: '"Everything is in order. Welcome to the league, {team}!"',
    no: '"That will not do. Come back tomorrow with real answers."',
  },
};

function talks(state) {
  if (!state.team.talks) state.team.talks = {};
  return state.team.talks;
}

/** Fills {team}, {sport} and {gear} into a talk's text. */
export function talkText(state, text) {
  const sp = SPORTS[state.team.sport];
  const gear = UPGRADES.goals.names[state.team.sport][0].split(' (')[0].toLowerCase();
  return text
    .replaceAll('{team}', state.team.name)
    .replaceAll('{sport}', sp.name.toLowerCase())
    .replaceAll('{gear}', gear);
}

/** Has this conversation been won? (Older saves that already paid count as done.) */
export function talkDone(state, id) {
  if (talks(state)[id]?.done) return true;
  const t = state.team;
  if (id === 'setup') return !!t.setup;
  if (id === 'shirts') return t.shirts >= Math.max(SPORTS[t.sport].minRoster, t.roster.length);
  if (id === 'league') return !!t.registeredSeason || t.history.length > 0;
  return false;
}

/** Day you can try this conversation again (after a bad answer). */
export function talkRetryDay(state, id) {
  return talks(state)[id]?.retryDay || 0;
}

/** Can you have this conversation right now? */
export function talkReady(state, id) {
  return !talkDone(state, id) && state.time.day >= talkRetryDay(state, id);
}

/**
 * Ends a conversation. `picks` holds the option index chosen for each round;
 * every one has to be right. A miss means waiting until tomorrow.
 */
export function finishTalk(state, id, picks) {
  const T = TALKS[id];
  if (!T) return { ok: false, text: 'Nobody to talk to.' };
  if (talkDone(state, id)) return { ok: true, already: true, text: talkText(state, T.yes) };
  if (!talkReady(state, id)) return { ok: false, text: talkText(state, T.no), cooldown: true };
  const ok = T.rounds.every((r, i) => r.options[picks[i]]?.good);
  const rec = talks(state);
  if (!ok) {
    rec[id] = { done: false, retryDay: state.time.day + 1 };
    return { ok: false, text: talkText(state, T.no) };
  }
  rec[id] = { done: true };
  if (id === 'setup') state.team.setup = true;
  if (id === 'shirts') addLog(state, `Mom agreed to make shirts for the ${state.team.name}.`);
  if (id === 'setup') addLog(state, 'Dad helped build the backyard field.');
  return { ok: true, text: talkText(state, T.yes) };
}
