import { memo } from 'react';

const DISPLAY = { fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.03em' };

/* Five red pairs, then darkness. Same start procedure as the real thing. */
export const StartLights = memo(function StartLights({ lit, out }) {
  return (
    <div className="absolute inset-x-0 top-[16%] z-20 flex justify-center pointer-events-none" role="status" aria-label={out ? 'Go' : `${lit} of 5 lights`}>
      <div className={`flex gap-2 rounded-2xl border border-white/10 bg-black/80 p-3 transition-opacity duration-500 md:gap-3 md:p-4 ${out ? 'opacity-0' : ''}`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="grid gap-2 rounded-xl bg-[#111214] p-2 md:p-2.5">
            {[0, 1].map((row) => (
              <span
                key={row}
                className="block h-7 w-7 rounded-full md:h-10 md:w-10"
                style={!out && n <= lit
                  ? { background: 'radial-gradient(circle at 40% 35%, #ff8a7a, #ff1e12 45%, #a80700)', boxShadow: '0 0 26px rgba(255,40,20,.75)' }
                  : { background: '#25272b' }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
});

/* Gear in the middle, speed beside it, shift lights on top. */
export function Dash({ speed, gear, rpm, accent }) {
  const lit = Math.round(rpm * 12);
  const shift = rpm > 0.93;
  return (
    <div className="rounded-2xl border border-white/10 bg-black/45 px-4 py-3 text-white shadow-lg backdrop-blur-xl">
      <div className="mb-2 flex gap-[3px]" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <span
            key={i}
            className="h-[7px] w-[11px] rounded-[2px] md:w-[13px]"
            style={{ background: i >= lit ? 'rgba(255,255,255,.12)' : shift ? '#4d8dff' : i < 5 ? '#38d67a' : i < 9 ? '#ffb224' : '#ff3b30' }}
          />
        ))}
      </div>
      <div className="flex items-end justify-between gap-5">
        <span className="text-[52px] font-bold leading-[.85]" style={{ ...DISPLAY, color: shift ? '#8db7ff' : accent }}>{gear}</span>
        <span className="text-right leading-none">
          <span className="block text-[34px] font-bold leading-[.9]" style={DISPLAY}>{speed}</span>
          <span className="mt-1 block text-[11px] text-white/60">km/h</span>
        </span>
      </div>
    </div>
  );
}

const gapText = (gap) => (Math.abs(gap) > 60 ? 'lap' : `${gap > 0 ? '+' : '−'}${Math.abs(gap).toFixed(1)}`);

export function Standings({ rows }) {
  return (
    <ol className="m-0 hidden list-none rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-[12px] leading-[1.75] shadow-lg backdrop-blur-xl [@media(min-width:768px)_and_(min-height:560px)]:block">
      {rows.map((r) => (
        <li key={r.id} className={`flex items-center gap-2 ${r.player ? 'font-semibold text-white' : 'text-white/70'}`}>
          <span className="w-4 text-right tabular-nums text-white/50">{r.pos}</span>
          <span className="h-3 w-[3px] rounded-full" style={{ background: r.color }} />
          <span className="w-10">{r.name}</span>
          <span className="w-11 text-right tabular-nums text-white/60">{r.player ? '' : gapText(r.gap)}</span>
        </li>
      ))}
    </ol>
  );
}

export const Key = ({ children }) => (
  <kbd className="inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-white/20 bg-white/10 px-1.5 font-mono text-[11px] text-white">{children}</kbd>
);

export function ControlList({ touch, pad }) {
  if (touch) return <p className="m-0 text-[14px] text-white/75">Steer with the arrows. The throttle is automatic.</p>;
  const rows = pad
    ? [['RT', 'Throttle'], ['LT', 'Brake'], ['X', 'Slide'], ['Y', 'Camera'], ['LB', 'Look back'], ['Start', 'Pause']]
    : [['W', 'Throttle'], ['S', 'Brake, reverse'], ['A D', 'Steer'], ['Space', 'Slide'], ['C', 'Camera'], ['Q', 'Look back'], ['Esc', 'Pause'], ['R', 'Restart']];
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-6 gap-y-2 text-left text-[13px]">
      {rows.map(([keys, text]) => (
        <div key={text} className="flex items-center gap-2.5">
          <dt className="flex min-w-[52px] gap-1">{keys.split(' ').map((k) => <Key key={k}>{k}</Key>)}</dt>
          <dd className="m-0 text-white/75">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
