// The match camera: low and close over the near sideline, like a sports game on
// TV. It follows the ball, leans toward the kid you control and looks ahead
// toward where the play is going, and it never loses the kid you control.
import { Vector3 } from 'three';

/** Per sport: meters across the screen, how steeply it looks down, how far ahead it leads. */
const SHOT = {
  soccer: { across: 15, tilt: 0.3, lead: 2.6, eye: 1.5 },
  football: { across: 15.5, tilt: 0.31, lead: 3, eye: 1.5 },
  basketball: { across: 12.5, tilt: 0.27, lead: 1.4, eye: 1.7 },
  baseball: { across: 15, tilt: 0.3, lead: 0, eye: 1.6 },
};

/** How far from the middle of the picture your kid may get (share of its width), so you never lose them. */
const KEEP = 0.36;
const WIDER = 1.3; // the most the view opens up when the ball is far from you

const clamp = (v, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));

/**
 * Starts the camera on a field. Call update(dt, ball, kid) every frame, where
 * ball and kid (optional) are { x, z } and ball may carry a vx speed. hold keeps a
 * baseball shot on the batter and pitcher.
 */
export function playCamera(engine, f, sport) {
  const shot = SHOT[sport] || SHOT.soccer;
  const radius = shot.across / 2.1;
  const start = sport === 'baseball' ? { x: f.home.x + 5.2, z: f.home.z } : { x: f.cx, z: f.cz };
  engine.cinematic(start, radius, { height: Math.tan(shot.tilt) * radius, spin: 0 });
  const at = new Vector3(start.x, 0, start.z);
  let lead = 0;
  let wide = 1;
  let last = null;
  const place = () => {
    engine.cine.center.copy(at);
    engine.cine.look.set(at.x, shot.eye, at.z);
  };
  place();
  /** Slides a spot just far enough that your kid stays in the picture. */
  const keepSeen = (v, own, room) => clamp(v, own - room, own + room);
  return (dt, ball, kid = null, hold = false) => {
    if (!engine.cine) return;
    const vx = ball.vx ?? (last == null || dt <= 0 ? 0 : (ball.x - last) / dt);
    last = ball.x;
    lead += (clamp(vx * 0.45, -shot.lead, shot.lead) - lead) * Math.min(1, dt * 1.6);
    let x = ball.x;
    let z = ball.z;
    let speed = 4;
    let want = 1;
    if (sport === 'baseball') {
      // hold on the batter and pitcher until the ball is hit out of the infield
      const out = Math.hypot(ball.x - f.home.x, ball.z - f.home.z);
      if (hold || (out < 9.5 && Math.abs(ball.z - f.home.z) < 2.5)) {
        x = start.x;
        z = start.z;
        speed = 2.5;
      } else if (kid) {
        want = clamp(Math.abs(kid.x - x) / (shot.across * 0.6), 1, WIDER);
        x = keepSeen(x, kid.x, shot.across * want * KEEP);
        z = keepSeen(z, kid.z, 5 * want);
      }
    } else {
      if (kid) {
        want = clamp(Math.abs(kid.x - x) / (shot.across * 0.6), 1, WIDER);
        x = x * 0.7 + kid.x * 0.3;
        z = z * 0.65 + kid.z * 0.35;
      }
      x += lead;
      if (kid) {
        x = keepSeen(x, kid.x, shot.across * want * KEEP);
        z = keepSeen(z, kid.z, 5 * want);
      }
      // the goals stay in view near the ends, with little empty grass past them
      const halfX = (shot.across * wide) / 2;
      x = clamp(x, f.cx - f.L / 2 + halfX - 2.6, f.cx + f.L / 2 - halfX + 2.6);
      z = clamp(z, f.cz - f.W / 2 + 3, f.cz + f.W / 2 - 3);
    }
    // the view opens up a little when the ball is far from you
    wide += (want - wide) * (1 - Math.exp(-dt * 1.5));
    engine.cine.radius = radius * wide;
    engine.cine.height = Math.tan(shot.tilt) * radius * wide;
    const k = 1 - Math.exp(-dt * speed);
    at.x += (x - at.x) * k;
    at.z += (z - at.z) * k * 0.85;
    place();
  };
}
