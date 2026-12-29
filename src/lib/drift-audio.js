/* Race audio. A recorded V10 carries the engine; everything else is
   synthesised: exhaust pops, tyres, kerbs, wind, gravel, impacts, start tones
   and lap chimes. Nearby rivals reuse the same recording with their own pitch,
   distance and side of the road, so a pass can be heard coming.

   Continuous voices are created once and steered with smoothed parameters at
   30 Hz. One-shot voices disconnect themselves when they end. */
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

/* Speed becomes engine revs. Within a gear the note climbs; a confirmed
   upshift drops it quickly, like a real sequential box. A gear has to hold for
   60 ms before it counts, so speed hovering on a boundary cannot chirp. */
export function createEnginePitchController() {
  let rev = null, gear = null, pendingGear = null, pendingSince = 0, lastTime = null, dropUntil = -1;
  return (state, now) => {
    const rpm = clamp(state.rpm, 0, 1);
    let target = state.speed > 8 ? 0.5 + rpm * 0.5 : Math.max(rpm * 0.75, (state.speed || 0) / 8 * 0.5);
    let shifted = false, up = false;
    if (gear === null || state.phase !== 'racing') {
      gear = state.gear; pendingGear = null;
    } else if (state.gear !== gear) {
      if (pendingGear !== state.gear) { pendingGear = state.gear; pendingSince = now; }
      if (now - pendingSince >= 0.06) {
        up = state.gear > gear;
        gear = state.gear; pendingGear = null; shifted = true;
        dropUntil = now + 0.16;
      } else if (rev !== null) target = rev;
    } else pendingGear = null;
    const dt = lastTime === null ? 0 : clamp(now - lastTime, 0, 0.1);
    if (rev === null) rev = target;
    else {
      const quick = now < dropUntil;
      rev += clamp(target - rev, -dt * (quick ? 4.5 : 1.3), dt * (quick ? 3 : 1.1));
    }
    lastTime = now;
    const [base, span] = state.mode === 'drift' ? [0.42, 0.46] : [0.54, 0.5];
    return { rev, shifted, up, rate: base + rev * span };
  };
}

let decodedEngine = null;
export function loadRaceEngineBuffers(context) {
  if (!decodedEngine) {
    decodedEngine = Promise.all(['idle', 'running'].map(async (name) => {
      const response = await fetch(`/audio/race/v10-${name}.wav`);
      if (!response.ok) throw new Error(`Engine sample HTTP ${response.status}`);
      return context.decodeAudioData(await response.arrayBuffer());
    })).catch((error) => { decodedEngine = null; throw error; });
  }
  return decodedEngine;
}

/* Gentle saturation. Loud under load, close to clean off throttle. */
function saturationCurve() {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6);
  }
  return curve;
}

const RIVAL_VOICES = 2;
const LEVEL = 0.62;

export function createRaceAudio({ contextFactory } = {}) {
  let ctx, master, engineGain, engineDrive, engineTone, shiftGain;
  let engineLoading = null, latestState = null;
  let tyre, squealLow, squealHigh, wind, rain, gravel, kerb, intake, noiseBuffer;
  let engineVoices = [], rivals = [];
  let muted = false, paused = false, volume = 1;
  let pitchControl = createEnginePitchController();
  let previousPhase = '', previousLights = 0, previousCue = 0, wasOnThrottle = false;
  let lastImpact = -Infinity, popUntil = -1, nextPop = 0;
  const sources = [], nodes = [];
  const track = (node) => { nodes.push(node); return node; };
  const smooth = (param, value, time = 0.06) => param.setTargetAtTime(value, ctx.currentTime, time);
  const level = () => (muted || paused ? 0 : LEVEL * volume);

  const gainNode = (value = 0) => { const g = track(ctx.createGain()); g.gain.value = value; return g; };
  const filterNode = (type, frequency, q = 0.7, gain = 0) => {
    const f = track(ctx.createBiquadFilter());
    f.type = type; f.frequency.value = frequency; f.Q.value = q; f.gain.value = gain;
    return f;
  };
  const chain = (...list) => { list.reduce((a, b) => { a.connect(b); return b; }); return list[list.length - 1]; };
  const noiseVoice = (type, frequency, q) => {
    const source = track(ctx.createBufferSource());
    source.buffer = noiseBuffer; source.loop = true;
    const filter = filterNode(type, frequency, q), gain = gainNode();
    chain(source, filter, gain, master);
    /* Different start points, so stacked noise voices don't phase. */
    sources.push(source); source.start(0, (sources.length * 0.37) % 2);
    return { gain, filter };
  };

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!contextFactory && !AC) return false;
    ctx = contextFactory ? contextFactory() : new AC({ latencyHint: 'interactive' });
    master = gainNode(level());
    const limiter = track(ctx.createDynamicsCompressor());
    limiter.threshold.value = -14; limiter.knee.value = 8; limiter.ratio.value = 5;
    limiter.attack.value = 0.003; limiter.release.value = 0.18;
    chain(master, limiter, ctx.destination);

    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    /* Player engine: samples → drive → saturation → tone → shift cut. */
    engineGain = gainNode();
    engineDrive = gainNode(0.7);
    const shaper = track(ctx.createWaveShaper());
    shaper.curve = saturationCurve();
    engineTone = filterNode('lowpass', 3200, 0.5);
    const body = filterNode('peaking', 190, 0.8, 4);
    const harsh = filterNode('peaking', 3300, 0.65, -5);
    const air = filterNode('highshelf', 3000, 0.7, -6);
    shiftGain = gainNode(1);
    chain(engineGain, engineDrive, shaper, engineTone, body, harsh, air, shiftGain, master);

    /* Two short reflections, as if off a pit wall and a barrier. The dry engine
       stays centred and dominant. */
    if (ctx.createStereoPanner) {
      for (const [time, pan] of [[0.031, -0.7], [0.047, 0.7]]) {
        const delay = track(ctx.createDelay(0.1)), panner = track(ctx.createStereoPanner());
        delay.delayTime.value = time; panner.pan.value = pan;
        chain(shiftGain, delay, filterNode('lowpass', 2400), gainNode(0.08), panner, master);
      }
    }

    intake = noiseVoice('bandpass', 900, 1.4);
    tyre = noiseVoice('bandpass', 950, 0.7);
    squealLow = noiseVoice('bandpass', 1080, 16);
    squealHigh = noiseVoice('bandpass', 1610, 18);
    wind = noiseVoice('lowpass', 400, 0.5);
    rain = noiseVoice('highpass', 2600, 0.4);
    gravel = noiseVoice('bandpass', 350, 0.7);

    /* Kerbs: low noise chopped at the rate the wheels cross the blocks. */
    kerb = noiseVoice('lowpass', 240, 0.8);
    kerb.rate = track(ctx.createOscillator());
    kerb.rate.type = 'square'; kerb.rate.frequency.value = 20;
    kerb.depth = gainNode();
    chain(kerb.rate, kerb.depth); kerb.depth.connect(kerb.gain.gain);
    sources.push(kerb.rate); kerb.rate.start();
    return true;
  }

  /* ── One-shots ── */
  function tone(frequency, { at = 0, duration = 0.2, gain: peak = 0.12, type = 'sine', to = frequency } = {}) {
    const t = ctx.currentTime + at;
    const source = ctx.createOscillator(), gain = ctx.createGain();
    source.type = type; source.frequency.setValueAtTime(frequency, t);
    source.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(gain); gain.connect(master);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(t); source.stop(t + duration + 0.02);
  }

  function noiseHit(frequency, { duration = 0.06, gain: peak = 0.15, type = 'bandpass', q = 0.9, to = frequency } = {}) {
    const t = ctx.currentTime;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    source.buffer = noiseBuffer;
    filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, t);
    filter.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    source.connect(filter); filter.connect(gain); gain.connect(master);
    source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
    source.start(t, Math.random() * 1.5); source.stop(t + duration + 0.02);
  }

  /* Unburnt fuel going off in the exhaust. */
  function pop(strength) {
    noiseHit(700 + Math.random() * 900, { duration: 0.035 + Math.random() * 0.04, gain: 0.1 + strength * 0.16, to: 260 });
    tone(120 + Math.random() * 40, { duration: 0.06, gain: 0.08 + strength * 0.1, to: 48 });
  }

  const cues = {
    lap: () => [659, 880].forEach((f, i) => tone(f, { at: i * 0.09, duration: 0.28, gain: 0.09, type: 'triangle' })),
    best: () => [659, 880, 1319].forEach((f, i) => tone(f, { at: i * 0.09, duration: 0.36, gain: 0.1, type: 'triangle' })),
    finish: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { at: i * 0.12, duration: 0.55, gain: 0.1, type: 'triangle' })),
    clip: () => tone(1175, { duration: 0.14, gain: 0.07, type: 'triangle' }),
    bank: () => [784, 1175].forEach((f, i) => tone(f, { at: i * 0.07, duration: 0.24, gain: 0.08, type: 'triangle' })),
    up: () => tone(740, { duration: 0.16, gain: 0.07, type: 'triangle', to: 988 }),
    down: () => tone(494, { duration: 0.18, gain: 0.07, type: 'triangle', to: 370 }),
  };

  function updateRivals(list, live) {
    for (let i = 0; i < rivals.length; i++) {
      const voice = rivals[i], r = live && list ? list[i] : null;
      if (!r) { smooth(voice.gain.gain, 0, 0.12); continue; }
      const near = clamp(1 - r.distance / 60, 0, 1);
      const rev = 0.5 + clamp(r.rpm, 0, 1) * 0.5;
      /* Closing cars sound sharper, leaving cars flatter. */
      const doppler = 1 + clamp(r.closing / 240, -0.12, 0.12);
      smooth(voice.source.playbackRate, (0.5 + rev * 0.5) * voice.detune * doppler, 0.09);
      smooth(voice.gain.gain, near * near * 0.3, 0.09);
      smooth(voice.filter.frequency, 700 + near * 3200, 0.1);
      if (voice.pan) smooth(voice.pan.pan, clamp(r.pan, -0.9, 0.9), 0.08);
    }
  }

  const api = {
    start() {
      if (!ctx && !build()) return Promise.resolve();
      if (!paused && ctx.state === 'suspended' && !contextFactory) ctx.resume().catch(() => {});
      if (!engineLoading) {
        const activeContext = ctx;
        engineLoading = loadRaceEngineBuffers(ctx).then((buffers) => {
          if (ctx !== activeContext || ctx.state === 'closed') return;
          engineVoices = buffers.map((buffer) => {
            const source = track(ctx.createBufferSource()), gain = gainNode();
            source.buffer = buffer; source.loop = true;
            chain(source, gain, engineGain);
            sources.push(source); source.start();
            return { source, gain };
          });
          rivals = Array.from({ length: RIVAL_VOICES }, (_, i) => {
            const source = track(ctx.createBufferSource()), gain = gainNode();
            source.buffer = buffers[1]; source.loop = true;
            const filter = filterNode('lowpass', 1200, 0.5);
            const pan = ctx.createStereoPanner ? track(ctx.createStereoPanner()) : null;
            chain(source, filter, gain, ...(pan ? [pan] : []), master);
            /* Start partway in, so rivals never sit in phase with the player. */
            sources.push(source); source.start(0, (buffers[1].duration * (i + 1)) / (RIVAL_VOICES + 1.3));
            return { source, gain, filter, pan, detune: [0.97, 1.03][i] };
          });
          if (latestState) api.update(latestState);
        }).catch((error) => {
          engineLoading = null;
          console.warn('Unable to load recorded racing engine:', error);
        });
      }
      return engineLoading;
    },
    setMuted(value) {
      muted = value;
      if (ctx) smooth(master.gain, level(), 0.025);
    },
    setVolume(value) {
      volume = clamp(value, 0, 1);
      if (ctx) smooth(master.gain, level(), 0.025);
    },
    setPaused(value) {
      paused = value;
      if (!ctx) return;
      smooth(master.gain, level(), 0.025);
      if (paused && ctx.state === 'running') ctx.suspend().catch(() => {});
      else if (!paused && ctx.state === 'suspended' && !contextFactory) ctx.resume().catch(() => {});
    },
    update(state) {
      latestState = state;
      if (!ctx || paused || ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const speed = clamp(state.speed, 0, 110);
      const slip = clamp(Math.abs(state.slip || 0), 0, 1.5);
      const drift = state.mode === 'drift', racing = state.phase === 'racing';
      const pitch = pitchControl(state, now);
      const { rev } = pitch;

      /* Engine. One running recording at a time avoids two unrelated pitches
         beating; idle only fades in near a standstill. */
      const running = clamp(speed / 9 + rev * 0.45, 0, 1);
      engineVoices.forEach((voice, i) => {
        smooth(voice.gain.gain, Math.sqrt(i === 0 ? 1 - running : running), 0.1);
        smooth(voice.source.playbackRate, i === 0 ? 0.9 + rev * 0.3 : pitch.rate, 0.045);
      });
      const load = state.throttle ? 1 : 0;
      smooth(engineGain.gain, 0.42 + rev * 0.16 + load * 0.2, 0.05);
      smooth(engineDrive.gain, 0.6 + load * (0.45 + rev * 0.25), 0.06);
      smooth(engineTone.frequency, (load ? 3000 : 1500) + rev * (drift ? 1500 : 2300), load ? 0.05 : 0.11);
      smooth(intake.gain.gain, load * rev * 0.022, 0.06);
      smooth(intake.filter.frequency, 500 + rev * 1300, 0.08);

      /* Upshift: a short ignition cut, then the exhaust cracks. */
      if (pitch.shifted && speed > 5 && racing) {
        shiftGain.gain.cancelScheduledValues(now);
        shiftGain.gain.setTargetAtTime(pitch.up ? 0.3 : 0.7, now, 0.006);
        shiftGain.gain.setTargetAtTime(1, now + 0.045, 0.014);
        if (pitch.up && load) pop(0.35 + rev * 0.3);
        else if (!pitch.up) { popUntil = now + 0.12; nextPop = now; }
      }
      /* Lifting off at high revs burbles for a moment. */
      if (wasOnThrottle && !load && rev > 0.68 && racing) { popUntil = now + 0.55; nextPop = now + 0.05; }
      if (load) popUntil = Math.min(popUntil, now + 0.05);
      if (now < popUntil && now >= nextPop) {
        pop(Math.random() * 0.45);
        nextPop = now + 0.05 + Math.random() * 0.11;
      }
      wasOnThrottle = !!load;

      /* Tyres: a wide scrub, plus narrow bands that sing as the slide grows. */
      const grip = Math.min(1, speed / 14);
      const sliding = state.onRoad && (state.drifting || state.braking);
      smooth(tyre.gain.gain, sliding ? Math.min(0.11, slip * 0.18 + (state.braking ? 0.018 : 0)) * grip : 0, 0.07);
      smooth(tyre.filter.frequency, 800 + Math.min(1, slip) * 420, 0.1);
      const sing = state.onRoad && speed > 6 ? clamp((slip - 0.1) * 1.5, 0, 1) * grip : 0;
      smooth(squealLow.gain.gain, sing * 0.34, 0.08);
      smooth(squealHigh.gain.gain, sing * sing * 0.24, 0.08);
      smooth(squealLow.filter.frequency, 940 + sing * 190 + speed * 1.6, 0.09);
      smooth(squealHigh.filter.frequency, 1440 + sing * 260 + speed * 2.2, 0.09);

      /* A tow is quieter: the car ahead is taking the wind. */
      smooth(wind.gain.gain, Math.min(0.13, (speed / 92) ** 2 * 0.13) * (state.tow ? 0.45 : 1), 0.15);
      smooth(wind.filter.frequency, 250 + speed * 11, 0.15);
      /* Rain on the visor, and water thrown up by the tyres. */
      smooth(rain.gain.gain, (state.rain || 0) * (0.018 + Math.min(1, speed / 80) * 0.05), 0.3);
      smooth(gravel.gain.gain, state.onRoad ? 0 : Math.min(0.17, speed / 92 * 0.26), 0.08);
      const bump = state.kerb ? Math.min(0.3, 0.1 + speed / 92 * 0.24) : 0;
      smooth(kerb.gain.gain, bump * 0.5, 0.03);
      smooth(kerb.depth.gain, bump * 0.5, 0.03);
      smooth(kerb.rate.frequency, clamp(speed * 0.8, 8, 64), 0.05);

      updateRivals(state.rivals, racing);

      const lights = state.lights || 0;
      if (state.phase === 'countdown' && lights > previousLights) tone(587, { duration: 0.16, gain: 0.13 });
      if (previousPhase === 'countdown' && racing) {
        tone(1175, { duration: 0.42, gain: 0.15 });
        tone(587, { duration: 0.42, gain: 0.07 });
      }
      previousLights = state.phase === 'countdown' ? lights : 0;
      previousPhase = state.phase;
      if (state.cue && state.cue.id > previousCue) { previousCue = state.cue.id; cues[state.cue.kind]?.(); }
    },
    impact(strength) {
      if (!ctx || muted || paused || ctx.currentTime - lastImpact < 0.08) return;
      lastImpact = ctx.currentTime;
      const amount = clamp(strength, 0, 1), duration = 0.12 + amount * 0.18;
      noiseHit(600 + amount * 1800, { type: 'lowpass', duration, gain: 0.14 + amount * 0.26, to: 180 });
      tone(80 + amount * 45, { duration: duration * 0.8, gain: 0.13 + amount * 0.22, to: 32 });
      if (amount > 0.35) noiseHit(2600, { duration: 0.05, gain: amount * 0.08, q: 6 });
    },
    dispose() {
      if (!ctx) return;
      for (const source of sources) { try { source.stop(); } catch { /* already stopped */ } }
      nodes.forEach((node) => node.disconnect());
      sources.length = 0; nodes.length = 0; engineVoices = []; rivals = [];
      engineLoading = null; latestState = null;
      pitchControl = createEnginePitchController();
      ctx.close?.().catch(() => {}); ctx = null;
    },
  };
  return api;
}
