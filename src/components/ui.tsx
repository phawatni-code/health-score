import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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

export type DayNav = { date: string; dates: string[]; isLatest: boolean; prev: boolean; next: boolean; onPrev: () => void; onNext: () => void; onPick: (date: string) => void };

const TH_WD = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const TH_MO = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
export const dayLabel = (s: string) => {
  const d = new Date(`${s.slice(0, 10)}T00:00:00Z`);
  return `${TH_WD[d.getUTCDay()]} ${d.getUTCDate()} ${TH_MO[d.getUTCMonth()]}`;
};

/** Day switcher: arrows plus a pill that opens the native date picker. */
export function DayBar({ nav }: { nav: DayNav }) {
  const arrow = (dir: 'l' | 'r') => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>
  );
  return (
    <header className="daybar">
      <button className="day-arrow" onClick={nav.onPrev} disabled={!nav.prev} aria-label="วันก่อนหน้า">{arrow('l')}</button>
      <label className="day-pill">
        {nav.isLatest ? 'วันนี้' : dayLabel(nav.date)}
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><path d="M6 9l6 6 6-6" /></svg>
        <input type="date" aria-label="เลือกวันที่" value={nav.date} min={nav.dates[0]} max={nav.dates[nav.dates.length - 1]} onChange={(e) => e.target.value && nav.onPick(e.target.value)} />
      </label>
      <button className="day-arrow" onClick={nav.onNext} disabled={!nav.next} aria-label="วันถัดไป">{arrow('r')}</button>
    </header>
  );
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

const cleanId = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, '');

type RingProps = { value: number | null; max: number; color: string; size?: number; width?: number; glow?: boolean; solid?: boolean; label: string; children?: ReactNode; onClick?: () => void };

/** Progress ring with gradient stroke, optional soft glow and HTML content in the centre. */
export function Ring({ value, max, color, size = 104, width, glow = false, solid = false, label, children, onClick }: RingProps) {
  const id = cleanId(useId());
  const sw = width ?? size * 0.085;
  const pad = glow ? sw * 0.9 : 0;
  const r = (size - sw) / 2 - pad;
  const c = 2 * Math.PI * r;
  const frac = value == null ? 0 : Math.max(0, Math.min(1, value / max));
  const arc = (extra: object) => (
    <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${c * frac} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} className="ring-arc" {...extra} />
  );
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className="ring" style={{ width: size, height: size }} onClick={onClick} aria-label={label} role={onClick ? undefined : 'img'}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0.55 }} />
            <stop offset="1" style={{ stopColor: color }} />
          </linearGradient>
          {glow && (
            <filter id={`${id}f`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation={sw * 0.55} />
            </filter>
          )}
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={sw} />
        {glow && frac > 0 && arc({ stroke: color, filter: `url(#${id}f)`, opacity: 0.55 })}
        {frac > 0 && arc({ stroke: solid ? color : `url(#${id}g)` })}
      </svg>
      <div className="ring-center">{children}</div>
    </Tag>
  );
}

const polar = (cx: number, cy: number, r: number, a: number) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
const arcD = (cx: number, cy: number, r: number, a0: number, a1: number) => {
  const [x0, y0] = polar(cx, cy, r, a0);
  const [x1, y1] = polar(cx, cy, r, a1);
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
};

/** 240° gauge for 0–max with an optional highlighted target band. */
export function Gauge({ value, max, color, band, size = 200, label, ticks = [], children }: { value: number | null; max: number; color: string; band?: [number, number] | null; size?: number; label: string; ticks?: number[]; children?: ReactNode }) {
  const id = cleanId(useId());
  const sw = size * 0.075;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - sw - 10;
  const A = (Math.PI * 2) / 3; // ±120°
  const ang = (v: number) => -A + (Math.max(0, Math.min(max, v)) / max) * 2 * A;
  const h = size * 0.86;
  return (
    <div className="gauge" style={{ width: size, height: h }} role="img" aria-label={label}>
      <svg width={size} height={h} viewBox={`0 0 ${size} ${h}`} aria-hidden>
        <defs>
          <linearGradient id={`${id}g`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" style={{ stopColor: color, stopOpacity: 0.45 }} />
            <stop offset="1" style={{ stopColor: color }} />
          </linearGradient>
          <filter id={`${id}f`} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation={sw * 0.5} /></filter>
        </defs>
        <path d={arcD(cx, cy, r, -A, A)} stroke="var(--track)" strokeWidth={sw} fill="none" strokeLinecap="round" />
        {band && <path d={arcD(cx, cy, r + sw * 0.95, ang(band[0]), ang(band[1]))} stroke={color} strokeOpacity={0.5} strokeWidth={sw * 0.28} fill="none" strokeLinecap="round" />}
        {value != null && value > 0 && (
          <>
            <path d={arcD(cx, cy, r, -A, ang(value))} stroke={color} strokeWidth={sw} fill="none" strokeLinecap="round" filter={`url(#${id}f)`} opacity={0.5} />
            <path d={arcD(cx, cy, r, -A, ang(value))} stroke={`url(#${id}g)`} strokeWidth={sw} fill="none" strokeLinecap="round" />
          </>
        )}
        {ticks.map((t) => {
          const [x, y] = polar(cx, cy, r, ang(t));
          return <text key={t} x={x} y={y + sw * 1.5} dy="0.35em" textAnchor="middle" className="gauge-tick">{t}</text>;
        })}
      </svg>
      <div className="gauge-center">{children}</div>
    </div>
  );
}

/** Small trend line with soft area fill; dashed baseline when given. */
export function Spark({ values, color, base, height = 38 }: { values: (number | null)[]; color: string; base?: number | null; height?: number }) {
  const id = cleanId(useId());
  const [ref, width] = useWidth<HTMLDivElement>();
  const pts = values.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] != null);
  const W = Math.max(40, width);
  let lo = Math.min(...pts.map((p) => p[1]), base ?? Infinity);
  let hi = Math.max(...pts.map((p) => p[1]), base ?? -Infinity);
  if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
  const pad = (hi - lo) * 0.15;
  lo -= pad; hi += pad;
  const x = (i: number) => 3 + (i / Math.max(1, values.length - 1)) * (W - 6);
  const y = (v: number) => 3 + (1 - (v - lo) / (hi - lo)) * (height - 6);
  const xy = pts.map(([i, v]) => [x(i), y(v)] as [number, number]);
  const line = smoothPath(xy);
  const last = xy[xy.length - 1];
  return (
    <div className="spark" ref={ref} style={{ height }}>
      {width > 0 && pts.length > 1 && (
        <svg width={W} height={height} aria-hidden>
          <defs>
            <linearGradient id={`${id}a`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: color, stopOpacity: 0.35 }} />
              <stop offset="1" style={{ stopColor: color, stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          {base != null && <line x1={0} x2={W} y1={y(base)} y2={y(base)} stroke="var(--muted)" strokeOpacity={0.6} strokeDasharray="3 3" />}
          <path d={`${line}L${last[0]},${height}L${xy[0][0]},${height}Z`} fill={`url(#${id}a)`} />
          <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" />
          <circle cx={last[0]} cy={last[1]} r={3.5} fill={color} stroke="var(--card)" strokeWidth={1.5} />
        </svg>
      )}
    </div>
  );
}

/** Monotone cubic path through points (no overshoot). */
export function smoothPath(p: [number, number][]): string {
  if (p.length === 0) return '';
  if (p.length < 3) return p.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join('');
  const n = p.length;
  const d: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  let out = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    out += `C${(p[i][0] + h).toFixed(1)},${(p[i][1] + m[i] * h).toFixed(1)} ${(p[i + 1][0] - h).toFixed(1)},${(p[i + 1][1] - m[i + 1] * h).toFixed(1)} ${p[i + 1][0].toFixed(1)},${p[i + 1][1].toFixed(1)}`;
  }
  return out;
}

/** Donut of parts with small gaps; centre content in HTML. */
export function Donut({ parts, size = 132, label, children }: { parts: { value: number; color: string }[]; size?: number; label: string; children?: ReactNode }) {
  const sw = size * 0.11;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  const gap = parts.filter((p) => p.value > 0).length > 1 ? sw * 0.9 : 0;
  let acc = 0;
  return (
    <div className="ring" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={sw} />
        {parts.map((p, i) => {
          const len = (p.value / total) * c;
          const off = acc;
          acc += len;
          if (len <= gap) return null;
          return <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={p.color} strokeWidth={sw} strokeLinecap="round" strokeDasharray={`${len - gap} ${c}`} strokeDashoffset={-off - gap / 2} transform={`rotate(-90 ${size / 2} ${size / 2})`} />;
        })}
      </svg>
      <div className="ring-center">{children}</div>
    </div>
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

export type Series = { key: string; label: string; color: string; values: (number | null)[]; kind: 'bar' | 'line'; dash?: boolean; area?: boolean };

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
  onOpen?: (i: number) => void;
};

/** Bars (stacked when several) + lines on one axis, with tap/hover read-out. */
export function Chart({ dates, series, barColors, yMin, yMax, height = 180, yFormat = (v) => String(Math.round(v)), valueFormat, refs = [], ariaLabel, onOpen }: ChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const chartId = cleanId(useId());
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
          onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(null); }}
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
                const top = bi === bars.length - 1 || bars.slice(bi + 1).every((nb) => !nb.values[i]);
                return <path key={`${d}-${bi}`} d={barPath(cx(i) - bw / 2, y1, bw, Math.max(0, y0 - y1 - (bars.length > 1 ? 1.5 : 0)), top ? Math.min(4, bw / 2.5) : 0)} fill={color} opacity={hover == null || hover === i ? 1 : 0.45} />;
              });
            })}
          {refs.map((r) => (
            <g key={r.label}>
              <line x1={m.l} x2={W - m.r} y1={y(r.y)} y2={y(r.y)} className="ref" />
              <text x={W - m.r} y={y(r.y) - 4} textAnchor="end" className="tick">{r.label}</text>
            </g>
          ))}
          {lines.map((l) => {
            const segs: [number, number][][] = [];
            let cur: [number, number][] = [];
            l.values.forEach((v, i) => {
              if (v == null) { if (cur.length) segs.push(cur); cur = []; return; }
              cur.push([cx(i), y(v)]);
            });
            if (cur.length) segs.push(cur);
            const gid = `a${chartId}${l.key}`;
            return (
              <g key={l.key}>
                {l.area && (
                  <>
                    <defs>
                      <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" style={{ stopColor: l.color, stopOpacity: 0.32 }} />
                        <stop offset="1" style={{ stopColor: l.color, stopOpacity: 0 }} />
                      </linearGradient>
                    </defs>
                    {segs.filter((sg) => sg.length > 1).map((sg, k) => (
                      <path key={k} d={`${smoothPath(sg)}L${sg[sg.length - 1][0]},${m.t + ih}L${sg[0][0]},${m.t + ih}Z`} fill={`url(#${gid})`} />
                    ))}
                  </>
                )}
                {segs.map((sg, k) => (
                  <path key={k} d={smoothPath(sg)} fill="none" stroke={l.color} strokeWidth={l.dash ? 1.5 : 2.25} strokeDasharray={l.dash ? '4 3' : undefined} strokeLinecap="round" strokeOpacity={l.dash ? 0.8 : 1} />
                ))}
                {hover != null && l.values[hover] != null && !l.dash && <circle cx={cx(hover)} cy={y(l.values[hover]!)} r={4} fill={l.color} stroke="var(--card)" strokeWidth={2} />}
              </g>
            );
          })}
          {hover != null && <line x1={cx(hover)} x2={cx(hover)} y1={m.t} y2={m.t + ih} className="cross" />}
        </svg>
      )}
      {hover != null && (
        <div className={`tip ${onOpen ? 'tip-open' : ''}`} style={{ left: Math.min(Math.max(0, cx(hover) - 70), W - 150) }}>
          <b>{shortDate(dates[hover])}</b>
          {series.map((s) => (
            <div key={s.key}>
              <span className="sw" style={{ background: s.color }} />
              <span className="tip-k">{s.label}</span> {fmtV(s.values[hover], s)}
            </div>
          ))}
          {onOpen && <button className="tip-btn" onClick={() => onOpen(hover)}>ดูวันนี้ ›</button>}
        </div>
      )}
    </div>
  );
}

function barPath(x: number, y: number, w: number, h: number, r: number) {
  if (h <= 0) return '';
  r = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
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
