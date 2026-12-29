import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowLeft, FiArrowRight, FiVideo, FiVolume2, FiVolumeX, FiPause, FiMaximize, FiMinimize } from 'react-icons/fi';
import useSEO from '../utils/useSEO';
import { f1Description } from '../data/seo';
import useFullscreen from '../utils/useFullscreen';
import { detectQuality } from '../lib/quality';
import { createRaceAudio } from '../lib/drift-audio';
import { createPadReader, PAD_LABELS } from '../lib/gamepad';
import { moveFocus, pressFocus } from '../lib/pad-focus';
import { StartLights, Key } from '../components/race/RaceHud';
import { createGame, CAMERA_NAMES, fmt } from '../f1/game';
import { WEATHER_OPTIONS } from '../f1/weather';

const ACCENT = '#ff6a13';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const LEVELS = [['rookie', 'Rookie', 'Braking help and racing line on'], ['pro', 'Pro', 'A fair fight'], ['ace', 'Ace', 'They barely miss an apex']];
const num = { fontVariantNumeric: 'tabular-nums', letterSpacing: '-.03em' };
const chip = 'pointer-events-auto inline-flex h-10 items-center justify-center gap-2 rounded-full border border-white/15 bg-black/50 px-4 text-[13px] font-medium text-white/90 no-underline backdrop-blur-md transition-colors hover:bg-black/75 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const icon = `${chip} w-10 !px-0 text-[17px]`;
const primary = 'pointer-events-auto inline-flex h-12 items-center justify-center rounded-full border-none px-8 text-[15px] font-semibold text-black cursor-pointer transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const card = 'pointer-events-auto rounded-3xl border border-white/12 bg-[#0b0c0e]/88 text-white shadow-2xl backdrop-blur-xl';
const panel = 'rounded-2xl border border-white/10 bg-black/55 text-white backdrop-blur-md';
const TONE = { good: '#38d67a', bad: '#ff6b5e', purple: '#c58bff' };

function Choice({ options, value, onChange, label }) {
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="mb-2 p-0 text-[13px] text-white/60">{label}</legend>
      <div className="flex rounded-full bg-white/8 p-1">
        {options.map(([id, text]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
            className={`h-9 flex-1 cursor-pointer rounded-full border-none px-2 text-[14px] font-medium transition-colors ${value === id ? 'bg-white text-black' : 'bg-transparent text-white/75 hover:text-white'}`}>{text}</button>
        ))}
      </div>
    </fieldset>
  );
}

function Toggle({ checked, onChange, children }) {
  return <label className="flex cursor-pointer items-center gap-3 text-[14px] text-white/85"><input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 cursor-pointer" style={{ accentColor: ACCENT }} />{children}</label>;
}

function Controls({ pad }) {
  const n = PAD_LABELS[pad];
  const rows = n ? [[n.gas, 'Throttle'], [n.stop, 'Brake'], ['Stick', 'Steer'], ['▲', 'DRS'], [n.extra, 'Battery boost'], [n.camera, 'Camera'], [n.look, 'Look back'], [n.recover, 'Back on track'], [n.pause, 'Pause']]
    : [['W', 'Throttle'], ['S', 'Brake, reverse'], ['A D', 'Steer'], ['E', 'DRS'], ['Shift', 'Battery boost'], ['C', 'Camera'], ['Q', 'Look back'], ['R', 'Back on track'], ['L', 'Racing line'], ['Esc', 'Pause']];
  return <dl className="m-0 grid grid-cols-2 gap-x-5 gap-y-2 text-[13px]">{rows.map(([k, t]) => <div key={t} className="flex items-center gap-2.5"><dt className="flex min-w-[50px] gap-1">{k.split(' ').map((x) => <Key key={x}>{x}</Key>)}</dt><dd className="m-0 text-white/75">{t}</dd></div>)}</dl>;
}

/* Shown only while a controller is plugged in. */
function PadOptions({ opt, change }) {
  return (
    <div className="grid gap-2">
      <label className="flex items-center gap-4 text-[14px] text-white/85">Steering sensitivity<input type="range" min="0" max="1" step=".05" value={opt.sens} onChange={(e) => change({ sens: Number(e.target.value) })} className="h-8 min-w-0 flex-1 cursor-pointer" style={{ accentColor: ACCENT }} /></label>
      <Toggle checked={opt.rumble} onChange={(rumble) => change({ rumble })}>Vibration</Toggle>
    </div>
  );
}

function Map({ T, hud }) {
  const { d, at, start } = useMemo(() => {
    let a = Infinity, b = -Infinity, c = Infinity, e = -Infinity; for (let i = 0; i < T.N; i++) { a = Math.min(a, T.x[i]); b = Math.max(b, T.x[i]); c = Math.min(c, T.z[i]); e = Math.max(e, T.z[i]); }
    // seen from above with +x to the right, so left and right match the road
    const k = 132 / (b - a), f = (x, z) => [9 + (x - a) * k, 9 + (z - c) * k]; let s = ''; for (let i = 0; i < T.N; i += 8) s += `${i ? 'L' : 'M'}${f(T.x[i], T.z[i]).map((v) => v.toFixed(1))}`;
    const p = T.sample(T.startS); return { d: `${s}Z`, at: f, start: f(p.x, p.z) };
  }, [T]);
  const [x, y] = at(hud.x, hud.z);
  return (
    <svg viewBox="0 0 150 90" className="block w-[124px] md:w-[172px]" aria-hidden="true">
      <path d={d} fill="none" stroke="rgba(255,255,255,.28)" strokeWidth="5" strokeLinejoin="round" /><path d={d} fill="none" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
      <path d={`M${start[0]},${start[1] - 5}v10`} stroke={ACCENT} strokeWidth="2" />
      {hud.dots.map(([a, b, c], i) => { const [u, v] = at(a, b); return <circle key={i} cx={u} cy={v} r="2.5" fill={c} stroke="#fff" strokeWidth=".6" />; })}
      <circle cx={x} cy={y} r="3.8" fill={ACCENT} stroke="#fff" strokeWidth="1.2" />
    </svg>
  );
}

const gap = (g) => (Math.abs(g) > 65 ? 'lap' : `${g > 0 ? '+' : '−'}${Math.abs(g).toFixed(1)}`);

export default function F1() {
  useSEO({ title: 'F1 Grand Prix', description: f1Description, path: '/f1' });
  const root = useRef(null), host = useRef(null), game = useRef(null), audio = useRef(null);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [hud, setHud] = useState(null), [padOn, setPadOn] = useState('');
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches);
  const [opt, setOpt] = useState(() => ({ mode: 'race', level: 'pro', laps: 3, weather: 'sunny', line: true, assist: touch, gfx: 'best', sens: 0.5, rumble: true, volume: 0.8, sound: true, ...load('hp-f1-options', {}) }));
  const optRef = useRef(opt); optRef.current = opt;
  const [note, setNote] = useState(null), [camNote, setCamNote] = useState(''), [padNote, setPadNote] = useState('');
  const { isFullscreen, supported, toggle, enter, lockLandscape } = useFullscreen(root);
  const change = useCallback((o) => setOpt((v) => { const n = { ...v, ...o }; save('hp-f1-options', n); const g = game.current; if (g) { g.st.line = n.line; g.st.assist = n.assist; if (o.gfx) g.detail(n.gfx); g.preview(n); } audio.current?.setVolume(n.volume); audio.current?.setMuted(!n.sound); return n; }), []);

  useEffect(() => {
    let g, id, sid; const slots = [null, null];
    // let the loading text paint before the heavy build
    const boot = setTimeout(() => {
      try { const q = detectQuality(); g = createGame(host.current, { quality: q.software ? 'low' : matchMedia('(pointer: coarse)').matches ? 'medium' : 'high', touch: matchMedia('(pointer: coarse)').matches }); } catch (e) { console.error(e); setFailed(true); return; }
      game.current = g; g.st.line = optRef.current.line; g.st.assist = optRef.current.assist; if (optRef.current.gfx === 'fast') g.detail('fast'); if (import.meta.env.DEV) window.__f1 = g; g.preview(optRef.current); setHud(g.snapshot()); setReady(true);
      let seen = 0; id = setInterval(() => { const s = g.snapshot(); setHud(s); if (s.note.id > seen) { seen = s.note.id; setNote(s.note); } }, 66);
      let hit = 0; sid = setInterval(() => { const a = audio.current; if (!a || document.hidden || g.st.paused) return; a.update(g.sound(slots)); if (g.st.impact.id > hit) { hit = g.st.impact.id; a.impact(g.st.impact.strength); } }, 33);
    }, 60);
    return () => { clearTimeout(boot); clearInterval(id); clearInterval(sid); g?.dispose(); game.current = null; audio.current?.dispose(); audio.current = null; };
  }, []);
  useEffect(() => { if (!note) return undefined; const id = setTimeout(() => setNote(null), 2200); return () => clearTimeout(id); }, [note]);
  useEffect(() => { if (!camNote) return undefined; const id = setTimeout(() => setCamNote(''), 1100); return () => clearTimeout(id); }, [camNote]);

  useEffect(() => { if (!padNote) return undefined; const id = setTimeout(() => setPadNote(''), 2600); return () => clearTimeout(id); }, [padNote]);

  const wake = useCallback(() => { if (!audio.current) { audio.current = createRaceAudio(); audio.current.setVolume(optRef.current.volume); audio.current.setMuted(!optRef.current.sound); } audio.current.start(); audio.current.setPaused(false); }, []);
  const pause = useCallback((v) => { const g = game.current; if (!g || g.st.phase === 'menu' || (v && g.st.phase === 'finish')) return; g.pause(v); audio.current?.setPaused(v); setHud(g.snapshot()); }, []);
  const go = useCallback(() => { const g = game.current; if (!g) return; const { mode, level, laps, line, assist, weather } = optRef.current; wake(); g.start({ mode, level, laps, line, assist, weather }); setHud(g.snapshot()); if (touch && supported) enter().then(lockLandscape); }, [wake, touch, supported, enter, lockLandscape]);
  const nextCam = useCallback(() => { const g = game.current; if (g && g.st.phase !== 'menu') setCamNote(CAMERA_NAMES[g.camera()]); }, []);
  const toMenu = useCallback(() => { const g = game.current; if (!g) return; g.menu(); g.preview(optRef.current); audio.current?.setPaused(true); setHud(g.snapshot()); }, []);

  useEffect(() => {
    const map = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ShiftLeft: 'ers', ShiftRight: 'ers', KeyQ: 'look' };
    const down = (e) => {
      const g = game.current; if (!g || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof Element && e.target.closest('input') && !['Escape'].includes(e.code)) return;
      if (map[e.code]) { if (g.st.phase === 'menu' || g.st.paused) return; e.preventDefault(); g.keys[map[e.code]] = 1; return; }
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') pause(!g.st.paused); else if (g.st.paused) return;
      else if (e.code === 'KeyC') nextCam(); else if (e.code === 'KeyE') g.drs(); else if (e.code === 'KeyR') g.recover();
      else if (e.code === 'KeyL') change({ line: !optRef.current.line }); else if (e.code === 'KeyM') change({ sound: !optRef.current.sound });
    };
    const upKey = (e) => { if (map[e.code] && game.current) game.current.keys[map[e.code]] = 0; };
    const blur = () => { const g = game.current; if (g) for (const k in g.keys) g.keys[k] = 0; };
    const hide = () => { if (document.hidden) { pause(true); audio.current?.setPaused(true); } else if (game.current && !game.current.st.paused && game.current.st.phase !== 'menu') audio.current?.setPaused(false); };
    const reader = createPadReader(); let raf, was = '', buzzAt = 0;
    const panelNow = () => { const all = root.current?.querySelectorAll('[data-panel]'); return all?.length ? all[all.length - 1] : null; };
    const poll = () => {
      raf = requestAnimationFrame(poll); const g = game.current; if (!g || document.hidden) return;
      const box = panelNow(), mark = () => { root.current.dataset.nav = ''; };
      const p = reader.read((a) => {
        if (a === 'pause') { if (g.st.phase === 'menu') go(); else pause(!g.st.paused); return; }
        if (box) { if (a === 'confirm') { mark(); if (!pressFocus(box)) box.querySelector('[data-first]')?.click(); } if (a === 'back') { if (g.st.paused) pause(false); else if (g.st.phase === 'finish') toMenu(); } return; }
        if (a === 'camera') nextCam(); if (a === 'drs') g.drs(); if (a === 'recover') g.recover();
      }, box ? (dir) => { mark(); moveFocus(box, dir); } : null);
      const o = optRef.current, curve = Math.sign(p.raw) * Math.abs(p.raw) ** (2.3 - o.sens * 1.4), idle = !!box;
      Object.assign(g.pad, { active: p.active, steer: idle ? 0 : -curve, gas: idle ? 0 : p.gas, stop: idle ? 0 : p.stop, ers: !idle && p.handbrake, look: !idle && p.lookBack });
      const kind = p.active ? p.kind : '';
      if (kind !== was) { setPadOn(kind); if (kind && !was) setPadNote('Controller connected'); if (!kind && was) { setPadNote('Controller disconnected'); pause(true); } was = kind; }
      const now = performance.now(); if (p.active && o.rumble && now > buzzAt) { const [heavy, light] = g.feel(); if (heavy > 0.02 || light > 0.02) { reader.rumble(heavy, light, 120); buzzAt = now + 90; } }
    };
    const mouse = () => { if (root.current) delete root.current.dataset.nav; };
    window.addEventListener('pointermove', mouse);
    poll(); window.addEventListener('keydown', down); window.addEventListener('keyup', upKey); window.addEventListener('blur', blur); document.addEventListener('visibilitychange', hide);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('pointermove', mouse); window.removeEventListener('keydown', down); window.removeEventListener('keyup', upKey); window.removeEventListener('blur', blur); document.removeEventListener('visibilitychange', hide); };
  }, [pause, nextCam, change, go, toMenu]);

  const hold = (key) => { const set = (v) => (e) => { e.preventDefault(); if (game.current) game.current.keys[key] = v; }; return { onPointerDown: set(1), onPointerUp: set(0), onPointerCancel: set(0), onPointerLeave: set(0) }; };
  const pedal = 'pointer-events-auto select-none touch-none flex h-[74px] w-[74px] items-center justify-center rounded-full border border-white/25 bg-black/45 text-[26px] text-white backdrop-blur-md active:bg-white/30';
  const driving = hud && (hud.phase === 'racing' || hud.phase === 'grid'), menu = hud?.phase === 'menu', lit = hud ? Math.round(hud.revs * 14) : 0, mine = hud?.results?.find((r) => r.player);

  return (
    <div ref={root} className="fixed inset-0 select-none overflow-hidden bg-[#8fa3b3] font-sans text-white [&[data-nav]_:focus]:outline-3 [&[data-nav]_:focus]:outline-offset-2 [&[data-nav]_:focus]:outline-white" style={{ WebkitTouchCallout: 'none' }} onContextMenu={(e) => e.preventDefault()}>
      <div ref={host} className="absolute inset-0" />
      {!ready && <div className="absolute inset-0 flex items-center justify-center bg-[#0b0c0e] text-[17px] text-white/80" role="status">{failed ? <span>This browser can’t run 3D graphics. <Link to="/" className="text-white">Back to the site</Link></span> : 'Building the circuit…'}</div>}

      {hud && <>
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-[clamp(12px,2.2vw,26px)]">
          <div className={`flex items-start gap-3 ${menu || hud.phase === 'finish' ? 'md:justify-end' : 'justify-between'}`}>
            <div className="flex flex-col items-start gap-2">
              <div className="flex flex-wrap gap-2">
                <Link to="/" className={chip}><FiArrowLeft aria-hidden="true" />Site</Link>
                {driving && <button onClick={nextCam} className={icon} title="Camera (C)" aria-label="Change camera"><FiVideo aria-hidden="true" /></button>}
                <button onClick={() => change({ sound: !opt.sound })} className={icon} title="Sound (M)" aria-label={opt.sound ? 'Mute sound' : 'Turn sound on'}>{opt.sound ? <FiVolume2 aria-hidden="true" /> : <FiVolumeX aria-hidden="true" />}</button>
                {supported && <button onClick={() => toggle().then(() => !isFullscreen && lockLandscape())} className={icon} aria-label={isFullscreen ? 'Leave full screen' : 'Full screen'}>{isFullscreen ? <FiMinimize aria-hidden="true" /> : <FiMaximize aria-hidden="true" />}</button>}
                {driving && <button onClick={() => pause(true)} className={icon} title="Pause (Esc)" aria-label="Pause"><FiPause aria-hidden="true" /></button>}
              </div>
              {driving && hud.mode === 'race' && (
                <ol className={`${panel} m-0 hidden list-none overflow-hidden p-0 text-[13px] [@media(min-width:768px)_and_(min-height:600px)]:block`}>
                  {hud.rows.map((r) => <li key={r.id} className={`flex h-[25px] items-center gap-2 pl-2 pr-3 ${r.player ? 'bg-white font-semibold text-black' : ''}`}><span className="w-5 text-right tabular-nums opacity-70">{r.pos}</span><span className="h-3.5 w-1 rounded-sm" style={{ background: r.color }} /><span className="w-9">{r.name}</span><span className="w-11 text-right tabular-nums opacity-75">{r.player ? '' : gap(r.gap)}</span></li>)}
                </ol>
              )}
            </div>
            {driving && (
              <div className="flex flex-col items-end gap-2">
                <div className={`${panel} min-w-[176px] px-4 py-3 text-right`}>
                  <div className="flex items-baseline justify-between gap-4"><span className="text-[28px] font-bold leading-none" style={{ ...num, color: ACCENT }}>{hud.mode === 'race' ? `P${hud.pos}` : 'Trial'}</span><span className="text-[13px] text-white/75">{hud.mode === 'race' ? `Lap ${Math.min(hud.lap + 1, hud.laps)} of ${hud.laps}` : `Lap ${hud.lap + 1}`}</span></div>
                  <div className={`mt-2 text-[27px] font-bold leading-none ${hud.valid ? '' : 'text-[#ff8a7e]'}`} style={num}>{hud.lapTime ? fmt(hud.lapTime) : '0:00.000'}</div>
                  {hud.delta !== null && <div className="mt-1 text-[16px] font-semibold" style={{ ...num, color: hud.delta < 0 ? '#38d67a' : '#ff8a7e' }}>{hud.delta < 0 ? '−' : '+'}{Math.abs(hud.delta).toFixed(2)}</div>}
                  <div className="mt-2 text-[12px] tabular-nums text-white/70">Last {fmt(hud.last)}<br />Best {fmt(hud.best || hud.record)}</div>
                  {touch && <div className="mt-1 text-[17px] font-bold" style={num}>{hud.gear} · {hud.speed} km/h</div>}
                </div>
                <div className={`${panel} p-1.5 [@media(max-height:480px)]:hidden`}><Map T={game.current.T} hud={hud} /></div>
              </div>
            )}
          </div>

          {driving && (touch ? (
            <div className="flex w-full items-end justify-between pb-1">
              <div className="flex gap-3"><button aria-label="Steer left" className={pedal} {...hold('left')}><FiArrowLeft /></button><button aria-label="Steer right" className={pedal} {...hold('right')}><FiArrowRight /></button></div>
              <div className="flex gap-3"><button className={`${pedal} !text-[14px] font-semibold`} style={{ background: `linear-gradient(to top, rgba(34,184,255,.75) ${hud.battery * 100}%, rgba(0,0,0,.45) 0)` }} {...hold('ers')}>Boost</button><button className={`${pedal} !w-[88px] !bg-red-600/70 !text-[14px] font-semibold`} {...hold('down')}>Brake</button></div>
            </div>
          ) : (
            <div className="flex items-end justify-center">
              <div className={`${panel} px-5 py-3`}>
                <div className="mb-2 flex justify-center gap-1" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <span key={i} className="h-2 w-4 rounded-sm" style={{ background: i >= lit ? 'rgba(255,255,255,.14)' : i < 5 ? '#38d67a' : i < 10 ? '#ff3b30' : '#4d8dff' }} />)}</div>
                <div className="flex items-center gap-5">
                  <div className="w-[88px] text-right"><div className="text-[38px] font-bold leading-none" style={num}>{hud.speed}</div><div className="mt-1 text-[12px] text-white/65">km/h</div></div>
                  <div className="w-[44px] text-center text-[62px] font-bold leading-[.85]" style={{ ...num, color: ACCENT }}>{hud.gear}</div>
                  <div className="w-[104px]">
                    <div className="flex h-7 items-center justify-center rounded-lg text-[14px] font-bold" style={hud.drs ? { background: '#22d36b', color: '#04240f' } : hud.drsReady ? { background: '#ffd21f', color: '#201a00' } : { background: 'rgba(255,255,255,.1)', color: 'rgba(255,255,255,.5)' }}>{hud.drs ? 'DRS open' : hud.drsReady ? (padOn ? 'DRS: press ▲' : 'DRS: press E') : 'DRS'}</div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-white/12" role="img" aria-label={`Battery ${Math.round(hud.battery * 100)}%`}><div className="h-full rounded-full" style={{ width: `${hud.battery * 100}%`, background: hud.ers ? '#ffd21f' : '#22b8ff' }} /></div>
                    <div className="mt-1 flex gap-1" aria-hidden="true"><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12"><i className="block h-full bg-[#ff3b30]" style={{ width: `${hud.brake * 100}%` }} /></span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/12"><i className="block h-full bg-[#38d67a]" style={{ width: `${hud.throttle * 100}%` }} /></span></div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {(hud.phase === 'grid' || (hud.phase === 'racing' && hud.mode === 'race' && hud.time < 1)) && <StartLights lit={hud.lights} out={hud.phase === 'racing'} />}
        {driving && (hud.wrong || note || camNote) && <div className="pointer-events-none absolute inset-x-0 top-[24%] z-20 flex justify-center px-4" role="status"><div className="text-center text-[clamp(24px,4vw,44px)] font-bold leading-tight tracking-[-.03em] drop-shadow-[0_2px_14px_rgba(0,0,0,.65)]" style={{ color: hud.wrong ? TONE.bad : note ? TONE[note.tone] || '#fff' : '#fff' }}>{hud.wrong ? 'Wrong way' : note ? note.text : `${camNote} camera`}</div></div>}

        {driving && hud.stuck && <div className="pointer-events-none absolute inset-x-0 top-[42%] z-20 flex justify-center"><button onClick={() => game.current?.recover()} className={primary} style={{ background: ACCENT }}>Back on track{touch ? '' : padOn ? ` (${PAD_LABELS[padOn].recover})` : ' (R)'}</button></div>}

        {padNote && <div className="pointer-events-none absolute inset-x-0 top-5 z-40 flex justify-center" role="status"><span className="rounded-full bg-black/75 px-5 py-2.5 text-[14px] font-medium text-white backdrop-blur-md">{padNote}</span></div>}

        {menu && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-end justify-center p-4 md:items-center md:justify-start md:pl-[clamp(26px,5vw,80px)]">
            <div data-panel className={`${card} max-h-[calc(100dvh-84px)] w-full max-w-[430px] overflow-y-auto p-6 md:max-h-[calc(100dvh-32px)] md:p-7`}>
              <h1 className="m-0 text-[clamp(34px,4.4vw,52px)] font-bold leading-[.95] tracking-[-.045em] text-white">Grand Prix</h1>
              <p className="m-0 mt-3 text-[15px] leading-relaxed text-white/75">{opt.mode === 'race' ? `${opt.laps} laps of ${(game.current.T.len / 1000).toFixed(1)} km, twelve cars, and you start eighth.` : `${(game.current.T.len / 1000).toFixed(1)} km, one car, and only the clock to beat.`}{hud.record ? ` Your record is ${fmt(hud.record)}.` : ''}</p>
              <div className="mt-5 grid gap-3.5">
                <Choice label="Mode" value={opt.mode} onChange={(mode) => change({ mode })} options={[['race', 'Race'], ['trial', 'Time trial']]} />
                {opt.mode === 'race' && <><Choice label={`Rivals: ${LEVELS.find((l) => l[0] === opt.level)[2]}`} value={opt.level} onChange={(level) => change({ level, ...(level === 'rookie' ? { assist: true, line: true } : {}) })} options={LEVELS} /><Choice label="Laps" value={opt.laps} onChange={(laps) => change({ laps })} options={[[2, '2'], [3, '3'], [5, '5'], [10, '10']]} /></>}
                <Choice label={opt.weather === 'mixed' ? 'Weather: a dry start, then a shower' : 'Weather'} value={opt.weather} onChange={(weather) => change({ weather })} options={WEATHER_OPTIONS} />
                {!touch && <Choice label="Graphics" value={opt.gfx} onChange={(gfx) => change({ gfx })} options={[['best', 'Best'], ['fast', 'Faster']]} />}
                <div className="flex flex-wrap gap-x-6 gap-y-2"><Toggle checked={opt.line} onChange={(line) => change({ line })}>Racing line</Toggle><Toggle checked={opt.assist} onChange={(assist) => change({ assist })}>Braking help</Toggle></div>
                {padOn && <PadOptions opt={opt} change={change} />}
              </div>
              <button data-first onClick={go} className={`${primary} mt-6 w-full`} style={{ background: ACCENT }}>{opt.mode === 'race' ? 'Start race' : 'Start time trial'}</button>
              <div className="mt-5 border-t border-white/10 pt-4">{touch ? <p className="m-0 text-[14px] text-white/75">Steer with the arrows. The throttle and DRS are automatic. Turn your phone sideways for the best view.</p> : <Controls pad={padOn} />}</div>
              <Link to="/drift" className="mr-5 mt-5 inline-block text-[12px] text-white/55 hover:text-white">Older race and drift game</Link>
              <a href="/audio/race/CREDITS.txt" target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-[12px] text-white/55 hover:text-white">Engine recording credits</a>
            </div>
          </div>
        )}

        {hud.paused && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4" role="dialog" aria-modal="true" aria-label="Paused">
            <div data-panel className={`${card} max-h-full w-full max-w-[440px] overflow-y-auto p-6 md:p-8`}>
              <h2 className="m-0 text-[36px] font-bold leading-none tracking-[-.04em] text-white">Paused</h2>
              <label className="mt-6 flex items-center gap-4 text-[14px] text-white/85">Volume<input type="range" min="0" max="1" step=".05" value={opt.volume} onChange={(e) => change({ volume: Number(e.target.value) })} className="h-8 flex-1 cursor-pointer" style={{ accentColor: ACCENT }} /></label>
              <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2"><Toggle checked={opt.line} onChange={(line) => change({ line })}>Racing line</Toggle><Toggle checked={opt.assist} onChange={(assist) => change({ assist })}>Braking help</Toggle></div>
              {padOn && <div className="mt-3"><PadOptions opt={opt} change={change} /></div>}
              {!touch && <div className="mt-5 border-t border-white/10 pt-5"><Controls pad={padOn} /></div>}
              <button autoFocus data-first onClick={() => pause(false)} className={`${primary} mt-6 w-full`} style={{ background: ACCENT }}>Resume</button>
              <div className="mt-3 grid grid-cols-2 gap-3"><button onClick={go} className={chip}>Restart</button><button onClick={toMenu} className={chip}>Main menu</button></div>
            </div>
          </div>
        )}

        {hud.phase === 'finish' && hud.results && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4 md:justify-start md:pl-[clamp(26px,5vw,80px)]">
            <div data-panel className={`${card} max-h-full w-full max-w-[390px] overflow-y-auto p-6 md:p-7`}>
              <h2 className="m-0 text-[clamp(40px,5vw,62px)] font-bold leading-none tracking-[-.05em]" style={{ color: ACCENT }}>{mine.pos === 1 ? 'You won' : `You finished P${mine.pos}`}</h2>
              <p className="m-0 mt-3 text-[14px] leading-relaxed tabular-nums text-white/75">Best lap {fmt(hud.best)}. Top speed {Math.round(hud.topSpeed * 3.6)} km/h.</p>
              <ol className="m-0 mt-4 list-none p-0 text-[14px]">{hud.results.map((r) => <li key={r.id} className={`flex h-7 items-center gap-3 rounded-md px-2 ${r.player ? 'bg-white font-semibold text-black' : ''}`}><span className="w-5 text-right tabular-nums opacity-70">{r.pos}</span><span className="h-3.5 w-1 rounded-sm" style={{ background: r.color }} /><span className="flex-1">{r.name}</span><span className="tabular-nums opacity-75">{r.pos === 1 ? fmt(r.time) : `+${r.gap.toFixed(1)}`}</span></li>)}</ol>
              <div className="mt-5 flex gap-2"><button data-first onClick={go} className={`${primary} flex-1`} style={{ background: ACCENT }}>Race again</button><button onClick={toMenu} className={`${chip} !h-12`}>Menu</button></div>
            </div>
          </div>
        )}
      </>}
    </div>
  );
}
