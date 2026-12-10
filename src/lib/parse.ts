import { HR_BIN_COUNT, HR_BIN_SIZE, HR_BIN_START, type Labs, type RawDay } from './types';

export type ImportResult = {
  kind: 'health-csv' | 'health-json' | 'labs' | 'backup';
  profile?: import('./types').Profile;
  days: Record<string, RawDay>;
  labs: Labs[];
  dayCount: number;
  hrDays: number;
  fields: string[];
};

// ---------- small helpers ----------
const num = (v: unknown): number | undefined => {
  if (v == null || v === '') return undefined;
  if (typeof v === 'number') return Number.isFinite(v) ? v : undefined;
  const n = Number(String(v).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : undefined;
};

const pad = (n: number) => String(n).padStart(2, '0');

/** "2026-12-08 07:15:00 +0700" → { day: "2026-12-08", min: minutes since epoch-day (local wall clock) } */
function parseStamp(v: unknown): { day: string; minutes: number; iso: string } | null {
  const s = String(v ?? '').trim();
  let m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (!m) {
    const d = new Date(s);
    if (isNaN(d.getTime())) return null;
    m = ['', String(d.getFullYear()), pad(d.getMonth() + 1), pad(d.getDate()), pad(d.getHours()), pad(d.getMinutes())] as unknown as RegExpMatchArray;
  }
  // iPhones set to the Thai calendar export Buddhist years (2569 = 2026)
  let year = Number(m[1]);
  if (year > 2400) year -= 543;
  const day = `${year}-${m[2]}-${m[3]}`;
  const hh = Number(m[4] ?? 0);
  const mm = Number(m[5] ?? 0);
  const base = Date.UTC(year, Number(m[2]) - 1, Number(m[3])) / 60000;
  return { day, minutes: base + hh * 60 + mm, iso: `${day}T${pad(hh)}:${pad(mm)}` };
}

export function parseCSV(text: string): string[][] {
  const clean = text.replace(/^﻿/, '');
  const first = clean.split(/\r?\n/, 1)[0] ?? '';
  const counts = { ',': first.split(',').length, ';': first.split(';').length, '\t': first.split('\t').length };
  const delim = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]) as string;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < clean.length; i++) {
    const c = clean[i];
    if (q) {
      if (c === '"') {
        if (clean[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((x) => x !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x !== '')) rows.push(row);
  return rows;
}

// ---------- accumulation ----------
type Acc = {
  sums: Record<string, number>;
  counts: Record<string, number>;
  hr: { t: number; v: number }[];
  slotW: number[]; slotWn: number[]; slotO: number[]; slotOn: number[]; // 10-min HR: Watch vs other sources
  hrvS: [number, number][];
  watch: Record<string, boolean>;
  sleepStart?: string;
  sleepEnd?: string;
};
const isWatch = (src: unknown) => /watch/i.test(String(src ?? ''));
// Fields where Apple Watch readings win over other sources on the same day (e.g. Google Health)
const WATCH_FIRST = new Set(['hrv', 'rhr', 'resp', 'spo2']);

const SUM_FIELDS = ['sleep', 'deep', 'rem', 'core', 'awake', 'inBed', 'steps', 'kcal', 'exMin'] as const;
const AVG_FIELDS = ['hrv', 'rhr', 'resp', 'spo2', 'wristTemp', 'vo2', 'hrAvg'] as const;
const MAX_FIELDS = ['hrMax'] as const;

function accFor(map: Map<string, Acc>, day: string): Acc {
  let a = map.get(day);
  if (!a) { a = { sums: {}, counts: {}, hr: [], slotW: [], slotWn: [], slotO: [], slotOn: [], hrvS: [], watch: {} }; map.set(day, a); }
  return a;
}

function add(a: Acc, field: string, v: number | undefined) {
  if (v == null) return;
  if ((MAX_FIELDS as readonly string[]).includes(field)) {
    a.sums[field] = Math.max(a.sums[field] ?? -Infinity, v);
    a.counts[field] = 1;
    return;
  }
  a.sums[field] = (a.sums[field] ?? 0) + v;
  a.counts[field] = (a.counts[field] ?? 0) + 1;
}

function finish(map: Map<string, Acc>): { days: Record<string, RawDay>; hrDays: number; fields: Set<string> } {
  const days: Record<string, RawDay> = {};
  const fields = new Set<string>();
  let hrDays = 0;
  for (const [date, a] of map) {
    const d: RawDay = { date };
    const rec = d as unknown as Record<string, number>;
    for (const f of SUM_FIELDS) if (a.counts[f]) rec[f] = a.sums[f];
    for (const f of AVG_FIELDS) if (a.counts[f]) rec[f] = a.sums[f] / a.counts[f];
    for (const f of MAX_FIELDS) if (a.counts[f]) rec[f] = a.sums[f];
    if (a.sleepStart) d.sleepStart = a.sleepStart;
    if (a.sleepEnd) d.sleepEnd = a.sleepEnd;
    if (d.sleep == null && (d.deep != null || d.rem != null || d.core != null)) d.sleep = (d.deep ?? 0) + (d.rem ?? 0) + (d.core ?? 0);
    for (const f of ['sleep', 'hrv', 'rhr', 'resp', 'vo2'] as const) if (!(Number(d[f]) > 0)) delete d[f];
    if (a.slotWn.length || a.slotOn.length) {
      const slots: (number | null)[] = [];
      let any = 0;
      for (let k = 0; k < 144; k++) {
        const v = a.slotWn[k] ? a.slotW[k] / a.slotWn[k] : a.slotOn[k] ? a.slotO[k] / a.slotOn[k] : null;
        slots.push(v == null ? null : Math.round(v * 10) / 10);
        if (v != null) any++;
      }
      if (any >= 6) d.hr10 = slots;
    }
    if (a.hrvS.length) d.hrvS = a.hrvS.sort((x, y) => x[0] - y[0]);
    if (a.hr.length >= 12) {
      a.hr.sort((x, y) => x.t - y.t);
      const bins = new Array(HR_BIN_COUNT).fill(0);
      for (let i = 0; i < a.hr.length; i++) {
        const gap = i + 1 < a.hr.length ? a.hr[i + 1].t - a.hr[i].t : 1;
        const dur = Math.max(0, Math.min(gap, 5)); // cap gaps at 5 min
        const b = Math.floor((a.hr[i].v - HR_BIN_START) / HR_BIN_SIZE);
        if (b >= 0 && b < HR_BIN_COUNT) bins[b] += dur;
      }
      d.hrBins = bins.map((x) => Math.round(x * 10) / 10);
      hrDays++;
    }
    Object.keys(d).forEach((k) => fields.add(k));
    days[date] = d;
  }
  return { days, hrDays, fields };
}

// ---------- CSV (Health Auto Export) ----------
function importCSV(text: string): ImportResult {
  const rows = parseCSV(text);
  if (rows.length < 2) throw new Error('ไฟล์ว่างหรืออ่านไม่ได้');
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const find = (re: RegExp, re2?: RegExp) => header.findIndex((c) => re.test(c) && (!re2 || re2.test(c)));
  const col = {
    date: find(/date|time|วันที่/),
    hrv: find(/heart rate variability|\bhrv\b/),
    rhr: find(/resting heart rate/),
    resp: find(/respiratory rate/),
    spo2: find(/oxygen saturation|spo2/),
    wristTemp: find(/wrist temperature/),
    sleep: find(/sleep/, /asleep|total/),
    deep: find(/sleep/, /deep/),
    rem: find(/sleep/, /\brem\b/),
    core: find(/sleep/, /core|light/),
    awake: find(/sleep/, /awake/),
    inBed: find(/sleep/, /in bed/),
    steps: find(/step count|^steps/),
    kcal: find(/active energy/),
    exMin: find(/exercise time|exercise min/),
    vo2: find(/vo2/),
    hrAvg: header.findIndex((c) => /^heart rate/.test(c) && !/variability|resting|walking|recovery/.test(c) && (/avg|\(count\/min\)$/.test(c) || !/\[(min|max)\]/.test(c))),
    hrMax: header.findIndex((c) => /^heart rate/.test(c) && /\[max\]/.test(c)),
  };
  if (col.date < 0) throw new Error('ไม่พบคอลัมน์วันที่ในไฟล์');
  const kj = col.kcal >= 0 && /\(kj\)/.test(header[col.kcal]);
  const map = new Map<string, Acc>();
  const data = rows.slice(1);
  const days = new Set<string>();
  data.forEach((r) => { const s = parseStamp(r[col.date]); if (s) days.add(s.day); });
  const perDay = data.length / Math.max(1, days.size);
  for (const r of data) {
    const s = parseStamp(r[col.date]);
    if (!s) continue;
    const a = accFor(map, s.day);
    for (const [f, i] of Object.entries(col)) {
      if (f === 'date' || i < 0) continue;
      let v = num(r[i]);
      if (v == null) continue;
      if (f === 'kcal' && kj) v = v / 4.184;
      if (f === 'hrAvg' && perDay >= 12) { a.hr.push({ t: s.minutes, v }); }
      add(a, f, v);
    }
  }
  const out = finish(map);
  return { kind: 'health-csv', days: out.days, labs: [], dayCount: Object.keys(out.days).length, hrDays: out.hrDays, fields: [...out.fields] };
}

// ---------- JSON (Health Auto Export) ----------
type Metric = { name?: string; units?: string; data?: Record<string, unknown>[] };

const METRIC_MAP: Record<string, string> = {
  heart_rate_variability: 'hrv',
  heart_rate_variability_sdnn: 'hrv',
  resting_heart_rate: 'rhr',
  respiratory_rate: 'resp',
  blood_oxygen_saturation: 'spo2',
  apple_sleeping_wrist_temperature: 'wristTemp',
  step_count: 'steps',
  active_energy: 'kcal',
  apple_exercise_time: 'exMin',
  vo2_max: 'vo2',
};

function importHealthJSON(obj: { data?: { metrics?: Metric[] } }): ImportResult {
  const metrics = obj.data?.metrics ?? [];
  const map = new Map<string, Acc>();
  for (const m of metrics) {
    const name = String(m.name ?? '').toLowerCase();
    const entries = m.data ?? [];
    if (name === 'sleep_analysis') {
      for (const e of entries) {
        const s = parseStamp(e.date ?? e.sleepEnd ?? e.endDate);
        if (!s) continue;
        const a = accFor(map, s.day);
        const g = (k: string) => num(e[k]);
        add(a, 'sleep', g('totalSleep') ?? g('asleep'));
        add(a, 'deep', g('deep'));
        add(a, 'rem', g('rem'));
        add(a, 'core', g('core'));
        add(a, 'awake', g('awake'));
        add(a, 'inBed', g('inBed'));
        const st = parseStamp(e.sleepStart ?? e.inBedStart);
        const en = parseStamp(e.sleepEnd ?? e.inBedEnd);
        if (st && (!a.sleepStart || st.iso < a.sleepStart)) a.sleepStart = st.iso;
        if (en && (!a.sleepEnd || en.iso > a.sleepEnd)) a.sleepEnd = en.iso;
      }
    } else if (name === 'heart_rate') {
      const byDay = new Map<string, number>();
      entries.forEach((e) => { const s = parseStamp(e.date); if (s) byDay.set(s.day, (byDay.get(s.day) ?? 0) + 1); });
      const fine = entries.length / Math.max(1, byDay.size) >= 12;
      for (const e of entries) {
        const s = parseStamp(e.date);
        if (!s) continue;
        const a = accFor(map, s.day);
        const avg = num(e.Avg ?? e.avg ?? e.qty);
        add(a, 'hrAvg', avg);
        add(a, 'hrMax', num(e.Max ?? e.max));
        if (fine && avg != null) {
          a.hr.push({ t: s.minutes, v: avg });
          const k = Math.floor((s.minutes % 1440) / 10);
          if (isWatch(e.source)) { a.slotW[k] = (a.slotW[k] ?? 0) + avg; a.slotWn[k] = (a.slotWn[k] ?? 0) + 1; }
          else { a.slotO[k] = (a.slotO[k] ?? 0) + avg; a.slotOn[k] = (a.slotOn[k] ?? 0) + 1; }
        }
      }
    } else if (METRIC_MAP[name]) {
      const f = METRIC_MAP[name];
      const kj = f === 'kcal' && /kj/i.test(String(m.units ?? ''));
      for (const e of entries) {
        const s = parseStamp(e.date);
        if (!s) continue;
        let v = num(e.qty ?? e.Avg);
        if (v != null && kj) v = v / 4.184;
        const a = accFor(map, s.day);
        if (WATCH_FIRST.has(f) && v != null) {
          if (isWatch(e.source)) {
            if (!a.watch[f]) { a.watch[f] = true; delete a.sums[f]; delete a.counts[f]; }
          } else if (a.watch[f]) continue;
        }
        add(a, f, v);
        // individual HRV readings (not daily totals) keep their time for overnight HRV
        if (f === 'hrv' && v != null && s.minutes % 1440 !== 0 && (isWatch(e.source) || !a.watch.hrv)) a.hrvS.push([s.minutes % 1440, Math.round(v * 10) / 10]);
      }
    }
  }
  const out = finish(map);
  return { kind: 'health-json', days: out.days, labs: [], dayCount: Object.keys(out.days).length, hrDays: out.hrDays, fields: [...out.fields] };
}

const LAB_KEYS: (keyof Labs)[] = ['albumin', 'creatinine', 'glucose', 'crp', 'lymph', 'mcv', 'rdw', 'alp', 'wbc', 'chol', 'ldl', 'hdl', 'tg', 'uric', 'egfr', 'sbp', 'dbp', 'weight', 'height'];

export function cleanLabs(o: Record<string, unknown>): Labs | null {
  const s = parseStamp(o.date);
  if (!s) return null;
  const l: Labs = { date: s.day };
  for (const k of LAB_KEYS) {
    const v = num(o[k]);
    if (v != null) (l as Record<string, unknown>)[k] = v;
  }
  return l;
}

export function importText(text: string): ImportResult {
  const t = text.trim();
  if (t.startsWith('{') || t.startsWith('[')) {
    let obj: unknown;
    try { obj = JSON.parse(t); } catch { throw new Error('ไฟล์ JSON ไม่ถูกต้อง'); }
    const o = obj as { labs?: unknown[]; data?: { metrics?: Metric[] }; version?: number; days?: Record<string, RawDay>; profile?: import('./types').Profile };
    if (o.version === 1 && o.days && typeof o.days === 'object') {
      const labs = (o.labs ?? []).map((x) => cleanLabs(x as Record<string, unknown>)).filter((x): x is Labs => !!x);
      return { kind: 'backup', days: o.days, labs, profile: o.profile, dayCount: Object.keys(o.days).length, hrDays: 0, fields: [] };
    }
    if (Array.isArray(o.labs)) {
      const labs = o.labs.map((x) => cleanLabs(x as Record<string, unknown>)).filter((x): x is Labs => !!x);
      return { kind: 'labs', days: {}, labs, profile: o.profile, dayCount: 0, hrDays: 0, fields: [] };
    }
    if (o.data?.metrics) return importHealthJSON(o);
    throw new Error('ไม่รู้จักรูปแบบไฟล์ JSON นี้');
  }
  return importCSV(text);
}

/** Accepts an import link (…#import=CODE), a bare base64url CODE, or raw JSON/CSV text. */
export function importPasted(input: string): ImportResult {
  const t = input.trim();
  if (!t) throw new Error('ไม่มีข้อความที่วาง');
  if (t.startsWith('{') || t.startsWith('[') || t.includes('\n')) return importText(t);
  const m = t.match(/#import=([A-Za-z0-9_-]+)/) ?? t.match(/^([A-Za-z0-9_-]{16,})$/);
  if (/#import=[A-Za-z0-9_-]*(…|\.\.\.)/.test(t)) throw new Error('ลิงก์ถูกตัดกลางทาง (มี … อยู่ข้างใน) ต้องคัดลอกลิงก์เต็มๆ');
  if (!m) throw new Error('ไม่ใช่ลิงก์นำเข้าที่ถูกต้อง');
  let text: string;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    text = new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
  } catch {
    throw new Error('ลิงก์นำเข้าไม่สมบูรณ์ ลองคัดลอกใหม่ทั้งลิงก์');
  }
  try {
    return importText(text);
  } catch {
    throw new Error('ลิงก์นำเข้าไม่สมบูรณ์ ลองคัดลอกใหม่ทั้งลิงก์');
  }
}
