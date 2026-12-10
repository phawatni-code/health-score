import { HR_BIN_SIZE, HR_BIN_START, type DayScore, type Profile, type RawDay, type Zone } from './types';

const BASE_DAYS = 30;
export const MIN_BASE = 7;

const mean = (a: number[]) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : NaN);
const sd = (a: number[]) => {
  if (a.length < 2) return 0;
  const m = mean(a);
  return Math.sqrt(a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1));
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** standard normal CDF */
export const cdf = (z: number) => {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
};

export const maxHrOf = (p: Profile) => p.maxHr ?? (p.age ? Math.round(208 - 0.7 * p.age) : 185);

export function zoneOf(recovery: number | null): Zone | null {
  if (recovery == null) return null;
  return recovery >= 67 ? 'green' : recovery >= 34 ? 'yellow' : 'red';
}

/** Minutes in HR zones 1..5 (50–60, 60–70, 70–80, 80–90, 90+ % of max HR). */
export function zonesFromBins(bins: number[], maxHr: number): number[] {
  const z = [0, 0, 0, 0, 0];
  bins.forEach((min, i) => {
    const hr = HR_BIN_START + i * HR_BIN_SIZE + HR_BIN_SIZE / 2;
    const pct = hr / maxHr;
    if (pct < 0.5) return;
    const k = pct >= 0.9 ? 4 : pct >= 0.8 ? 3 : pct >= 0.7 ? 2 : pct >= 0.6 ? 1 : 0;
    z[k] += min;
  });
  return z.map((x) => Math.round(x));
}

/** Edwards TRIMP → 0–21 scale (logarithmic, harder to climb as it rises). */
export const strainFromZones = (z: number[]) => 21 * (1 - Math.exp(-z.reduce((s, m, i) => s + m * (i + 1), 0) / 250));
/** Fallback without heart-rate samples: active energy + exercise minutes. */
export const strainFromEnergy = (kcal?: number, ex?: number) =>
  kcal == null && ex == null ? null : 21 * (1 - Math.exp(-((kcal ?? 0) + 3 * (ex ?? 0)) / 900));

const minutesOfDay = (iso?: string) => {
  if (!iso) return null;
  const m = iso.match(/T(\d{2}):(\d{2})/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
/** circular distance in minutes on a 24h clock */
const clockDiff = (a: number, b: number) => {
  const d = Math.abs(a - b) % 1440;
  return Math.min(d, 1440 - d);
};
const circularMean = (mins: number[]) => {
  const ang = mins.map((m) => (m / 1440) * 2 * Math.PI);
  const x = mean(ang.map(Math.cos));
  const y = mean(ang.map(Math.sin));
  let a = Math.atan2(y, x);
  if (a < 0) a += 2 * Math.PI;
  return (a / (2 * Math.PI)) * 1440;
};

export function targetFor(zone: Zone | null): [number, number] | null {
  if (zone === 'green') return [14, 18];
  if (zone === 'yellow') return [10, 14];
  if (zone === 'red') return [0, 10];
  return null;
}

const dayMin = (date: string) => Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))) / 60000;
const stampMin = (iso?: string) => (iso ? dayMin(iso) + Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) : null);

/** HRV readings and heart rate taken between falling asleep and waking (window may start the previous evening). */
function nightly(d: RawDay, prev: RawDay | undefined): { hrv: number | null; rhr: number | null } {
  const st = stampMin(d.sleepStart);
  const en = stampMin(d.sleepEnd);
  if (st == null || en == null || en <= st) return { hrv: null, rhr: null };
  const sources: [RawDay | undefined, number][] = [[d, dayMin(d.date)]];
  if (prev && st < dayMin(d.date)) sources.push([prev, dayMin(prev.date)]);
  const hrvVals: number[] = [];
  const slots: number[] = [];
  for (const [day, base] of sources) {
    day?.hrvS?.forEach(([m, v]) => { const t = base + m; if (t >= st && t <= en) hrvVals.push(v); });
    day?.hr10?.forEach((v, k) => { const t = base + k * 10; if (v != null && t >= st && t + 10 <= en) slots.push(v); });
  }
  // sleeping heart rate: average of the lowest 30 minutes (3 slots)
  const low = slots.sort((a, b) => a - b).slice(0, 3);
  return { hrv: hrvVals.length ? Math.exp(mean(hrvVals.map(Math.log))) : null, rhr: slots.length >= 12 ? mean(low) : null };
}

export function computeScores(raw: RawDay[], profile: Profile): DayScore[] {
  const days = [...raw].sort((a, b) => (a.date < b.date ? -1 : 1));
  const night = days.map((d, i) => nightly(d, i > 0 && dayMin(days[i - 1].date) === dayMin(d.date) - 1440 ? days[i - 1] : undefined));
  // pick overnight values when today and enough earlier days have them, so today and its baseline use the same kind of measurement
  const pick = (i: number, key: 'hrv' | 'rhr') => {
    const lo = Math.max(0, i - BASE_DAYS);
    const nightToday = night[i][key];
    const nightBase = night.slice(lo, i).map((n) => n[key]).filter((v): v is number => v != null);
    if (nightToday != null && nightBase.length >= MIN_BASE) return { v: nightToday, base: nightBase, src: 'night' as const };
    const dayBase = days.slice(lo, i).map((p) => p[key]).filter((v): v is number => v != null);
    return { v: days[i][key] ?? null, base: dayBase, src: days[i][key] != null ? ('day' as const) : null };
  };
  const maxHr = maxHrOf(profile);
  const out: DayScore[] = [];

  days.forEach((d, i) => {
    const prevRaw = days.slice(Math.max(0, i - BASE_DAYS), i);

    // ----- strain -----
    let zoneMin: number[] | null = null;
    let strain: number | null = null;
    let strainSource: DayScore['strainSource'] = null;
    if (d.hrBins && d.hrBins.some((x) => x > 0)) {
      zoneMin = zonesFromBins(d.hrBins, maxHr);
      strain = strainFromZones(zoneMin);
      strainSource = 'hr';
    } else {
      strain = strainFromEnergy(d.kcal, d.exMin);
      if (strain != null) strainSource = 'energy';
    }

    // ----- sleep need, performance, debt -----
    const prevStrain = out[i - 1]?.strain ?? null;
    const last3 = out.slice(Math.max(0, i - 3), i).filter((o) => o.sleep != null);
    const debt = last3.length ? clamp(mean(last3.map((o) => Math.max(0, o.sleepNeed - (o.sleep ?? 0)))), 0, 2) : 0;
    const sleepNeed = profile.sleepNeed + Math.max(0, (prevStrain ?? 0) - 10) * 0.06 + debt * 0.5;
    const sleepPerf = d.sleep != null ? clamp((d.sleep / sleepNeed) * 100, 0, 100) : null;
    const efficiency = d.sleep != null && d.inBed ? clamp((d.sleep / d.inBed) * 100, 0, 100) : null;

    let consistency: number | null = null;
    const bed = minutesOfDay(d.sleepStart);
    const wake = minutesOfDay(d.sleepEnd);
    const prevTimes = days.slice(Math.max(0, i - 4), i).filter((p) => p.sleepStart && p.sleepEnd);
    if (bed != null && wake != null && prevTimes.length >= 2) {
      const mb = circularMean(prevTimes.map((p) => minutesOfDay(p.sleepStart)!));
      const mw = circularMean(prevTimes.map((p) => minutesOfDay(p.sleepEnd)!));
      const diff = (clockDiff(bed, mb) + clockDiff(wake, mw)) / 2;
      consistency = clamp(100 - diff * 0.5, 0, 100);
    } else if (d.sleep != null) {
      const prevSleep = days.slice(Math.max(0, i - 4), i).map((p) => p.sleep).filter((v): v is number => v != null);
      if (prevSleep.length >= 2) consistency = clamp(100 - Math.abs(d.sleep - mean(prevSleep)) * 25, 0, 100);
    }

    // ----- recovery -----
    const H = pick(i, 'hrv');
    const R = pick(i, 'rhr');
    const hrvV = H.v;
    const rhrV = R.v;
    const hb = H.base.map(Math.log);
    const rb = R.base;
    const pb = prevRaw.map((p) => p.resp).filter((v): v is number => v != null);
    const tb = prevRaw.map((p) => p.wristTemp).filter((v): v is number => v != null);
    const hrvBase = hb.length >= MIN_BASE ? Math.exp(mean(hb)) : null;
    const rhrBase = rb.length >= MIN_BASE ? mean(rb) : null;
    const respBase = pb.length >= MIN_BASE ? mean(pb) : null;
    let recovery: number | null = null;
    if (hrvV != null && hb.length >= MIN_BASE) {
      // Daytime HRV is noisy (moves with activity and stress). When HRV is daytime but heart rate is from the night,
      // lean on sleeping heart rate instead: HRV 0.25 / sleeping HR 0.45 rather than 0.5 / 0.2.
      const dayHrvNightHr = H.src === 'day' && R.src === 'night';
      const parts: [number, number][] = [[dayHrvNightHr ? 0.25 : 0.5, clamp((Math.log(hrvV) - mean(hb)) / Math.max(sd(hb), 0.05), -3, 3)]];
      if (rhrV != null && rhrBase != null) parts.push([dayHrvNightHr ? 0.45 : 0.2, clamp(-(rhrV - rhrBase) / Math.max(sd(rb), 1), -3, 3)]);
      if (sleepPerf != null) parts.push([0.2, clamp((sleepPerf - 85) / 12, -3, 3)]);
      if (d.resp != null && respBase != null) parts.push([0.1, clamp(-(d.resp - respBase) / Math.max(sd(pb), 0.3), -3, 3)]);
      const w = parts.reduce((s, p) => s + p[0], 0);
      recovery = Math.round(100 * cdf(parts.reduce((s, p) => s + p[0] * p[1], 0) / w));
    }
    const zone = zoneOf(recovery);

    // ----- body signals -----
    const flags: string[] = [];
    if (rhrV != null && rhrBase != null && rhrV - rhrBase >= 5) flags.push('ชีพจรขณะพักสูงกว่าปกติ');
    if (d.resp != null && respBase != null && d.resp - respBase >= 1) flags.push('อัตราการหายใจขณะหลับสูงกว่าปกติ');
    if (d.wristTemp != null && tb.length >= MIN_BASE && d.wristTemp - mean(tb) >= 0.5) flags.push('อุณหภูมิข้อมือสูงกว่าปกติ');
    if (hrvV != null && hrvBase != null && hrvV < hrvBase * 0.75) flags.push('HRV ต่ำกว่าปกติมาก');

    out.push({
      ...d,
      hrv: hrvV ?? undefined,
      rhr: rhrV ?? undefined,
      hrvDay: d.hrv,
      rhrDay: d.rhr,
      hrvSrc: H.src,
      rhrSrc: R.src,
      recovery,
      zone,
      baseDays: hb.length,
      hrvBase,
      rhrBase,
      respBase,
      sleepNeed,
      sleepPerf,
      sleepDebt: debt,
      consistency,
      efficiency,
      strain,
      strainSource,
      zoneMin,
      target: targetFor(zone),
      flags,
    });
  });
  return out;
}

export function avg(rows: DayScore[], key: keyof DayScore): number | null {
  const a = rows.map((r) => r[key]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  return a.length ? mean(a) : null;
}
