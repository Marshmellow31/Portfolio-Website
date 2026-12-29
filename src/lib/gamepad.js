/* Gamepad input for the races. Standard mapping: left stick or d-pad steers,
   right trigger or A drives, left trigger or B brakes, X or RB is the extra
   button (slide or boost), LB looks back, Y changes camera, Start pauses.
   Pads and wheels without the standard mapping get a best-effort reading. */
const DEAD = 0.12;
const TAPS = { 0: 'confirm', 1: 'back', 3: 'camera', 8: 'recover', 9: 'pause', 12: 'drs' };
const MOVES = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const REPEAT = [380, 130];
const SONY = /054c|sony|dualshock|dualsense|playstation|ps[345]/i;

export const PAD_LABELS = {
  xbox: { gas: 'RT', stop: 'LT', extra: 'X', camera: 'Y', look: 'LB', pause: 'Menu', select: 'A', back: 'B', recover: 'View' },
  playstation: { gas: 'R2', stop: 'L2', extra: '□', camera: '△', look: 'L1', pause: 'Options', select: '✕', back: '○', recover: 'Create' },
};

export function createPadReader() {
  const held = {}, rest = {};
  const out = { active: false, kind: 'xbox', standard: true, axis: 0, raw: 0, throttle: false, brake: false, handbrake: false, lookBack: false, gas: 0, stop: 0 };
  let pad = null, chosen = -1, move = null, moveAt = 0;

  /* Use whichever pad was touched last, so an idle second one can't take over. */
  const pick = () => {
    const pads = [...(navigator.getGamepads?.() || [])].filter((p) => p?.connected);
    const busy = pads.find((p) => p.buttons.some((b) => b.value > 0.5));
    const next = pads.find((p) => p.index === chosen) || busy || pads[0] || null;
    return busy && busy.index !== chosen ? busy : next;
  };

  /* Pedals on wheels are axes that sit at one end until pressed. */
  const pedals = () => {
    const found = [];
    pad.axes.forEach((v, i) => { if (i === 0) return; if (rest[i] === undefined && Math.abs(v) > 0.9) rest[i] = v; if (rest[i] !== undefined) found.push(Math.min(1, Math.abs(v - rest[i]) / 2)); });
    return found.map((v) => (v < 0.04 ? 0 : v));
  };

  return {
    read(onTap, onMove) {
      pad = pick();
      out.active = !!pad;
      if (!pad) { chosen = -1; out.axis = out.raw = 0; out.throttle = out.brake = out.handbrake = out.lookBack = false; out.gas = out.stop = 0; for (const i in held) held[i] = false; move = null; return out; }
      if (pad.index !== chosen) { chosen = pad.index; for (const i in rest) delete rest[i]; }
      out.kind = SONY.test(pad.id) ? 'playstation' : 'xbox'; out.standard = pad.mapping === 'standard';
      const value = (i) => pad.buttons[i]?.value || 0, on = (i) => value(i) > 0.15;
      const raw = pad.axes[0] || 0;
      const size = Math.min(1, Math.max(0, (Math.abs(raw) - DEAD) / (1 - DEAD)));
      /* Softer around the centre, full lock at the edge. */
      out.raw = on(14) ? -1 : on(15) ? 1 : Math.sign(raw) * size;
      out.axis = Math.sign(out.raw) * Math.abs(out.raw) ** 1.5;
      const [gas = 0, stop = 0] = out.standard ? [] : pedals();
      out.gas = Math.max(value(7), gas, on(0) ? 1 : 0);
      out.stop = Math.max(value(6), stop, on(1) ? 1 : 0);
      out.throttle = out.gas > 0.15;
      out.brake = out.stop > 0.15;
      out.handbrake = on(2) || on(5);
      out.lookBack = on(4);
      for (const i in TAPS) {
        const now = on(i);
        if (now && !held[i]) onTap(TAPS[i]);
        held[i] = now;
      }
      if (onMove) {
        const x = pad.axes[0] || 0, y = out.standard ? pad.axes[1] || 0 : 0;
        let dir = null; for (const i in MOVES) if (on(i)) dir = MOVES[i];
        if (!dir && Math.max(Math.abs(x), Math.abs(y)) > 0.55) dir = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up';
        const now = performance.now();
        if (dir !== move) { move = dir; moveAt = now + REPEAT[0]; if (dir) onMove(dir); } else if (dir && now > moveAt) { moveAt = now + REPEAT[1]; onMove(dir); }
      }
      return out;
    },
    rumble(strong, weak, duration) {
      pad?.vibrationActuator?.playEffect?.('dual-rumble', {
        startDelay: 0, duration, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak),
      })?.catch?.(() => {});
    },
  };
}
