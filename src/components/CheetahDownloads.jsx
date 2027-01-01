import { useEffect, useRef, useState } from 'react';
import { loadCheetahDownloads } from '../lib/site-stats';

/* Total downloads of the Cheetah app against the date. GitHub keeps no history,
   so the line starts with totals noted by hand, then the readings in supabase/.
   Readings are hourly, but the graph shows dates only: one point per day, its last total. */
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const INDIA = 5.5 * HOUR;
const H = 280;
const PAD = { top: 16, right: 20, bottom: 34, left: 46 };
const format = (options) => {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', ...options });
  return (t) => f.format(t);
};
const date = format({ day: 'numeric', month: 'short' });
const fullDate = format({ day: 'numeric', month: 'short', year: 'numeric' });
const count = (n) => n.toLocaleString('en-US');
const total = (p) => `${p.approximate ? 'About ' : ''}${count(p.total)}`;
const startOfDay = (t) => Math.floor((t + INDIA) / DAY) * DAY - INDIA;
const byDay = (list) => [...new Map(list.map((p) => [startOfDay(p.at), { ...p, at: startOfDay(p.at) }])).values()];

/* Whole-number ticks that enclose the data. The axis need not start at zero:
   a line shows change, and the labels say where it sits. */
function scaleY(points) {
  const min = Math.min(...points.map((p) => p.total));
  const max = Math.max(...points.map((p) => p.total));
  const rough = Math.max(max - min, 8) / 4;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((n) => n * unit).find((n) => n >= rough));
  const low = Math.max(0, Math.floor((min - 1) / step) * step);
  const high = Math.ceil((max + 1) / step) * step;
  return Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => low + i * step);
}

function scaleX(points, width) {
  const from = points[0].at;
  const to = Math.max(points.at(-1).at, from + DAY);
  const days = Math.round((to - from) / DAY);
  const every = Math.ceil(days / Math.max(2, Math.floor(width / 90)));
  return { from, to, ticks: Array.from({ length: Math.floor(days / every) + 1 }, (_, i) => ({ at: from + i * every * DAY, label: date(from + i * every * DAY) })) };
}

function Chart({ points }) {
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  const plot = Math.max(0, width - PAD.left - PAD.right);
  const ticksY = scaleY(points);
  const { from, to, ticks } = scaleX(points, plot);
  const x = (t) => PAD.left + ((t - from) / (to - from)) * plot;
  const y = (n) => PAD.top + (1 - (n - ticksY[0]) / (ticksY.at(-1) - ticksY[0])) * (H - PAD.top - PAD.bottom);
  const shown = points[active] ?? points.at(-1);

  const onMove = (event) => {
    const at = event.clientX - box.current.getBoundingClientRect().left;
    let best = 0;
    points.forEach((p, i) => { if (Math.abs(x(p.at) - at) < Math.abs(x(points[best].at) - at)) best = i; });
    setActive(best);
  };

  return (
    <div ref={box} aria-hidden="true" className="relative touch-pan-y" style={{ height: H }} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={H} className="block text-[12px]">
          {ticksY.map((n, i) => (
            <g key={n}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(n)} y2={y(n)} stroke={`rgba(255,255,255,${i ? 0.08 : 0.25})`} />
              <text x={PAD.left - 12} y={y(n)} dy="0.35em" textAnchor="end" className="fill-text-dim tabular-nums">{count(n)}</text>
            </g>
          ))}
          {ticks.map((t) => <text key={t.at} x={x(t.at)} y={H - 8} textAnchor="middle" className="fill-text-dim">{t.label}</text>)}
          {active !== null && <line x1={x(shown.at)} x2={x(shown.at)} y1={PAD.top} y2={H - PAD.bottom} stroke="rgba(255,255,255,0.3)" />}
          <polyline points={points.map((p) => `${x(p.at)},${y(p.total)}`).join(' ')} fill="none" stroke="#9CCFEE" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
          {/* While readings are few, mark them: the line between two is not a measurement. */}
          {points.length <= 40 && points.map((p) => <circle key={p.at} cx={x(p.at)} cy={y(p.total)} r="2.5" fill="#9CCFEE" />)}
          <circle cx={x(shown.at)} cy={y(shown.total)} r="5" fill="#9CCFEE" stroke="#000" strokeWidth="2" />
        </svg>
      )}
      {active !== null && (
        <div
          className="pointer-events-none absolute z-10 w-max rounded-lg border border-border-strong bg-surface px-3 py-2"
          style={{ top: PAD.top, ...(x(shown.at) > width / 2 ? { right: width - x(shown.at) + 12 } : { left: x(shown.at) + 12 }) }}
        >
          <div className="text-[14px] font-semibold text-text-bright">{total(shown)} downloads</div>
          <div className="mt-0.5 text-[12px] text-text-muted">{fullDate(shown.at)}</div>
        </div>
      )}
    </div>
  );
}

export default function CheetahDownloads() {
  const [points, setPoints] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const stop = new AbortController();
    loadCheetahDownloads(stop.signal)
      .then((list) => (list.length ? setPoints(byDay(list)) : setFailed(true)))
      .catch(() => { if (!stop.signal.aborted) setFailed(true); });
    return () => stop.abort();
  }, []);

  if (failed) {
    return <p className="m-0 text-[14px] text-text-muted">The download count could not be loaded. It is also on the <a href="https://github.com/Marshmellow31/Cheetah/releases" target="_blank" rel="noreferrer" className="text-text underline underline-offset-2">GitHub releases page</a>.</p>;
  }

  const last = points?.at(-1);

  return (
    <div className="min-h-[440px] max-w-[1000px]" aria-busy={!points}>
      {points && (
        <>
          <div className="font-bold leading-none text-text-bright" style={{ fontSize: 'clamp(44px,5vw,68px)', letterSpacing: '-0.04em' }}>{count(last.total)}</div>
          <p className="mt-3 mb-8 text-[14px] leading-relaxed text-text-muted">downloads as of {fullDate(last.at)}</p>
          <Chart points={points} />
          <p className="mt-4 mb-0 text-[13px] leading-relaxed text-text-muted">
            The last total of each day. Counted by GitHub across all versions, so it includes repeat downloads.
          </p>
          <details className="mt-3 text-[13px] text-text-muted">
            <summary className="w-fit cursor-pointer py-1 hover:text-text">Show as a table</summary>
            <table className="mt-3 w-full max-w-[420px] border-collapse text-left tabular-nums">
              <thead><tr className="border-b border-border-strong text-text"><th scope="col" className="py-2 font-medium">Date</th><th scope="col" className="py-2 text-right font-medium">Total downloads</th></tr></thead>
              <tbody>{[...points].reverse().map((p) => <tr key={p.at} className="border-b border-border"><td className="py-2">{fullDate(p.at)}</td><td className="py-2 text-right">{total(p)}</td></tr>)}</tbody>
            </table>
          </details>
        </>
      )}
    </div>
  );
}
