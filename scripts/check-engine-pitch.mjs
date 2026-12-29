import assert from 'node:assert/strict';
import { createEnginePitchController } from '../src/lib/drift-audio.js';

const control = createEnginePitchController();
let lastRate = null, shifts = 0, lowest = Infinity, highest = -Infinity;
for (let frame = 0; frame < 150; frame++) {
  const jitter = frame >= 30 && frame < 60;
  const shifted = frame >= 60;
  const gear = jitter ? (frame % 2 ? 4 : 3) : shifted ? 4 : 3;
  const result = control({ mode: 'race', phase: 'racing', gear, speed: 40,
    rpm: gear === 3 ? 1 : 0, throttle: true }, frame / 30);
  assert.ok(result.rate <= 1.041, 'high-rev playback exceeds its pitch ceiling');
  if (lastRate !== null) {
    if (jitter) assert.ok(Math.abs(result.rate - lastRate) < 0.004, 'pitch chirps while speed hovers on a gear boundary');
    else assert.ok(result.rate <= lastRate + 0.001, 'an upshift must fall, not bounce');
  }
  if (result.shifted) { shifts++; assert.ok(result.up, 'upshift not reported'); }
  lastRate = result.rate;
  lowest = Math.min(lowest, result.rate); highest = Math.max(highest, result.rate);
}
assert.equal(shifts, 1, 'gear threshold jitter must not trigger repeated shifts');
assert.ok(highest - lowest > 0.2, 'an upshift should be clearly audible');
const held = control({ mode: 'race', phase: 'racing', gear: 4, speed: 92, rpm: 1 }, 6);
assert.ok(held.rate <= 1.041);
console.log('Verified one clean pitch drop per shift, no boundary chirps, and the high-RPM ceiling.');
