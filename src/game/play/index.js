// Playable matches for every sport.
import { baseballRules } from './baseball.js';
import { basketballRules } from './basketball.js';
import { footballRules } from './football.js';
import { soccerRules } from './soccer.js';

export const RULES = {
  soccer: soccerRules,
  basketball: basketballRules,
  football: footballRules,
  baseball: baseballRules,
};
export * from './core.js';
