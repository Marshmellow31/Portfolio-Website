/* Gamepad input for the race. Reads the standard mapping: left stick or d-pad
   steers, right trigger or A drives, left trigger or B brakes, X or RB slides,
   LB looks back, Y changes camera, Start pauses. */
const DEAD = 0.12;
const TAPS = { 0: 'confirm', 3: 'camera', 9: 'pause', 12: 'drs' };

export function createPadReader() {
  const held = {};
  const out = { active: false, axis: 0, throttle: false, brake: false, handbrake: false, lookBack: false, gas: 0, stop: 0 };
  let pad = null;
  return {
    read(onTap) {
      pad = null;
      for (const p of navigator.getGamepads?.() || []) if (p?.connected) { pad = p; break; }
      out.active = !!pad;
      if (!pad) { out.axis = 0; out.throttle = out.brake = out.handbrake = out.lookBack = false; out.gas = out.stop = 0; return out; }
      const on = (i) => (pad.buttons[i]?.value || 0) > 0.15;
      const raw = pad.axes[0] || 0;
      const size = Math.max(0, (Math.abs(raw) - DEAD) / (1 - DEAD));
      /* Softer around the centre, full lock at the edge. */
      out.axis = on(14) ? -1 : on(15) ? 1 : Math.sign(raw) * size ** 1.5;
      out.throttle = on(7) || on(0);
      out.brake = on(6) || on(1);
      out.gas = Math.max(pad.buttons[7]?.value || 0, on(0) ? 1 : 0);
      out.stop = Math.max(pad.buttons[6]?.value || 0, on(1) ? 1 : 0);
      out.handbrake = on(2) || on(5);
      out.lookBack = on(4);
      for (const i in TAPS) {
        const now = on(i);
        if (now && !held[i]) onTap(TAPS[i]);
        held[i] = now;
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
