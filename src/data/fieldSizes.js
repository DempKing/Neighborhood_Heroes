// How big every field is, and everything painted or standing on it that the rules
// care about. The field art and the match rules both read this file, so the lines
// you see are the lines that count. World units (a kid is about 1.3 tall); a field's
// length runs along x.

/** The size the match rules were first tuned at; a bigger field scales up from here. */
const TUNED = {
  soccer: { L: 26, W: 16 },
  basketball: { L: 18, W: 10 },
  baseball: { L: 26, W: 26 },
  football: { L: 30, W: 13 },
};
const TUNED_BASE_PATH = 6.4;

/** Full-size fields. A venue that can't fit one may use a smaller L and W: the rules follow. */
export const FIELD_SIZE = {
  soccer: { L: 40, W: 24 },
  basketball: { L: 26, W: 14 },
  baseball: { L: 37, W: 37 },
  football: { L: 46, W: 20 },
};

/** How much bigger than the tuning size a field is. */
export const fieldScale = (sport, L = FIELD_SIZE[sport].L) => L / TUNED[sport].L;

/**
 * Everything on a field of length L. Markings grow with the field; goals grow
 * less, and the hoop not at all, because the kids stay the same size.
 */
export function fieldSizes(sport, L = FIELD_SIZE[sport].L) {
  const k = fieldScale(sport, L);
  if (sport === 'soccer')
    return {
      k,
      goalHalf: 1.6 * k ** 0.25, // goal line center to each post
      bar: 1.4 * k ** 0.3, // crossbar height
      boxDepth: 4.2 * k, // penalty area
      boxWidth: 9.6 * k,
      goalAreaDepth: 1.4 * k,
      goalAreaWidth: 4.4 * k,
      spot: 2.9 * k, // penalty spot, from the goal line
      circle: 2.2 * k, // center circle radius
    };
  if (sport === 'basketball')
    return {
      k,
      rimIn: 1.15, // rim center, in from the baseline
      rimY: 2.35,
      threeR: 4.5 * k, // three-point arc, from the rim
      threeCorner: 4.15 * k, // the straight corner lines, from the middle
      laneLength: 3.6 * k,
      laneWidth: 3.1 * k,
      circle: 1.15 * k,
    };
  if (sport === 'football')
    return {
      k,
      endZone: 2.4 * k, // depth of each end zone (inside L)
      yard: (L - 4.8 * k) / 100,
    };
  return {
    k,
    basePath: TUNED_BASE_PATH * k,
    fenceR: 19 * k, // from home plate
    homeX: -11.5 * k, // home plate, from the middle of the field
    mound: TUNED_BASE_PATH * k * 0.707 * 0.95, // from home plate
  };
}

/** The scale of a field somebody already built, from its field info. */
export function scaleOf(f) {
  if (f.sport !== 'baseball') return fieldScale(f.sport, f.L);
  return Math.hypot(f.bases[0].x - f.home.x, f.bases[0].z - f.home.z) / TUNED_BASE_PATH;
}
