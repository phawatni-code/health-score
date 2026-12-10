import { useEffect, useRef, useState, type ReactNode } from 'react';
import { shortDate } from '../lib/format';

export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    setW(el.clientWidth);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function Card({ title, right, children, id }: { title?: ReactNode; right?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="card" id={id}>
      {(title || right) && (
        <div className="card-head">
          <h3>{title}</h3>
          {right && <div className="card-right">{right}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

type RingProps = { value: number | null; max: number; color: string; label: string; display: string; unit?: string; size?: number; onClick?: () => void };

export function Ring({ value, max, color, label, display, unit, size = 104, onClick }: RingProps) {
  const sw = size * 0.085;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const frac = value == null ? 0 : Math.max(0, Math.min(1, value / max));
  return (
    <button className="ring" onClick={onClick} aria-label={`${label} ${display}${unit ?? ''}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={sw} />
        <circle
          className="ring-arc"
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={sw}
          strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
        <text x="50%" y="50%" dy="0.36em" textAnchor="middle" className="ring-num" style={{ fontSize: size * 0.27 }}>
          {display}
          {unit && <tspan className="ring-unit" style={{ fontSize: size * 0.12 }}>{unit}</tspan>}
        </text>
      </svg>
      <span className="ring-label">{label}</span>
    </button>
  );
}

export function Stat({ label, value, unit, base, better, note }: { label: string; value: string; unit?: string; base?: { value: number | null; text: string }; better?: 'higher' | 'lower'; note?: string }) {
  let cls = '';
  let arrow = '';
  const v = Number(value.replace(/,/g, ''));
  if (base && base.value != null && Number.isFinite(v)) {
    const diff = v - base.value;
    const rel = Math.abs(diff) / Math.max(1e-6, Math.abs(base.value));
    if (rel >= 0.03) {
      arrow = diff > 0 ? '↑' : '↓';
      const good = better === 'higher' ? diff > 0 : better === 'lower' ? diff < 0 : null;
      cls = good == null ? '' : good ? 'good' : 'bad';
    }
  }
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {value}
        {unit && <span className="stat-unit">{unit}</span>}
        {arrow && <span className={`stat-arrow ${cls}`}>{arrow}</span>}
      </div>
      {base && <div className="stat-base">{base.text}</div>}
      {note && <div className="stat-base">{note}</div>}
    </div>
  );
}

export type Series = { key: string; label: string; color: string; values: (number | null)[]; kind: 'bar' | 'line'; dash?: boolean };

type ChartProps = {
  dates: string[];
  series: Series[];
  barColors?: (string | null)[]; // per-bar override for single bar series
  yMin?: number;
  yMax?: number;
  height?: number;
  yFormat?: (v: number) => string;
  valueFormat?: (v: number | null, s: Series) => string;
  refs?: { y: number; label: string }[];
  ariaLabel: string;
};

/** Bars (stacked when several) + lines on one axis, with tap/hover read-out. */
export function Chart({ dates, series, barColors, yMin, yMax, height = 180, yFormat = (v) => String(Math.round(v)), valueFormat, refs = [], ariaLabel }: ChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const W = Math.max(260, width);
  const H = height;
  const bars = series.filter((s) => s.kind === 'bar');
  const lines = series.filter((s) => s.kind === 'line');
  const vals: number[] = [];
  dates.forEach((_, i) => {
    if (bars.length) vals.push(bars.reduce((s, b) => s + (b.values[i] ?? 0), 0));
    lines.forEach((l) => { const v = l.values[i]; if (v != null) vals.push(v); });
  });
  refs.forEach((r) => vals.push(r.y));
  let lo = yMin ?? (vals.length ? Math.min(...vals) : 0);
  let hi = yMax ?? (vals.length ? Math.max(...vals) : 1);
  if (yMin == null) lo -= (hi - lo) * 0.15 || 1;
  if (yMax == null) hi += (hi - lo) * 0.1 || 1;
  if (hi <= lo) hi = lo + 1;
  const step = niceStep((hi - lo) / 4);
  if (yMin == null) lo = Math.floor(lo / step) * step;
  if (yMax == null) hi = Math.ceil(hi / step) * step;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi + 1e-9; t += step) ticks.push(Math.round(t * 1000) / 1000);
  const labelW = Math.max(...ticks.map((t) => yFormat(t).length)) * 6.5 + 8;
  const m = { t: 8, r: 4, b: 20, l: labelW };
  const iw = W - m.l - m.r;
  const ih = H - m.t - m.b;
  const n = Math.max(1, dates.length);
  const bandW = iw / n;
  const bw = Math.max(1, bandW * (bars.length ? 0.68 : 0));
  const y = (v: number) => m.t + ih - ((v - lo) / (hi - lo)) * ih;
  const cx = (i: number) => m.l + bandW * i + bandW / 2;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 58))));

  const pick = (clientX: number, el: SVGSVGElement) => {
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left - m.l;
    const i = Math.floor(x / bandW);
    setHover(i >= 0 && i < n ? i : null);
  };

  const fmtV = valueFormat ?? ((v: number | null) => (v == null ? '—' : yFormat(v)));

  return (
    <div className="chart" ref={ref} style={{ minHeight: H }}>
      {width > 0 && (
        <svg
          width={W}
          height={H}
          role="img"
          aria-label={ariaLabel}
          onPointerDown={(e) => pick(e.clientX, e.currentTarget)}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line x1={m.l} x2={W - m.r} y1={y(t)} y2={y(t)} className="grid" />
              <text x={m.l - 6} y={y(t)} dy="0.32em" textAnchor="end" className="tick">{yFormat(t)}</text>
            </g>
          ))}
          {dates.map((d, i) =>
            (n - 1 - i) % every === 0 ? (
              <text key={d} x={cx(i)} y={H - 4} textAnchor={i === n - 1 ? 'end' : i === 0 ? 'start' : 'middle'} className="tick">
                {shortDate(d)}
              </text>
            ) : null,
          )}
          {bars.length > 0 &&
            dates.map((d, i) => {
              let acc = 0;
              return bars.map((b, bi) => {
                const v = b.values[i];
                if (v == null || v <= 0) return null;
                const y0 = y(Math.max(lo, acc));
                const y1 = y(acc + v);
                acc += v;
                const color = bars.length === 1 && barColors?.[i] ? barColors[i]! : b.color;
                return <rect key={`${d}-${bi}`} x={cx(i) - bw / 2} width={bw} y={y1} height={Math.max(0, y0 - y1 - (bars.length > 1 ? 1 : 0))} rx={Math.min(3, bw / 3)} fill={color} opacity={hover == null || hover === i ? 1 : 0.55} />;
              });
            })}
          {refs.map((r) => (
            <g key={r.label}>
              <line x1={m.l} x2={W - m.r} y1={y(r.y)} y2={y(r.y)} className="ref" />
              <text x={W - m.r} y={y(r.y) - 4} textAnchor="end" className="tick">{r.label}</text>
            </g>
          ))}
          {lines.map((l) => {
            let dpath = '';
            let pen = false;
            l.values.forEach((v, i) => {
              if (v == null) { pen = false; return; }
              dpath += `${pen ? 'L' : 'M'}${cx(i).toFixed(1)},${y(v).toFixed(1)}`;
              pen = true;
            });
            return <path key={l.key} d={dpath} fill="none" stroke={l.color} strokeWidth={2} strokeDasharray={l.dash ? '4 3' : undefined} strokeLinejoin="round" />;
          })}
          {hover != null && <line x1={cx(hover)} x2={cx(hover)} y1={m.t} y2={m.t + ih} className="cross" />}
        </svg>
      )}
      {hover != null && (
        <div className="tip" style={{ left: Math.min(Math.max(0, cx(hover) - 70), W - 150) }}>
          <b>{shortDate(dates[hover])}</b>
          {series.map((s) => (
            <div key={s.key}>
              <span className="sw" style={{ background: s.color }} />
              <span className="tip-k">{s.label}</span> {fmtV(s.values[hover], s)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-9))));
  const f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}

export function Legend({ items }: { items: { label: string; color: string; dash?: boolean }[] }) {
  return (
    <ul className="legend">
      {items.map((it) => (
        <li key={it.label}>
          <span className={`sw ${it.dash ? 'sw-dash' : ''}`} style={it.dash ? { borderColor: it.color } : { background: it.color }} />
          {it.label}
        </li>
      ))}
    </ul>
  );
}
