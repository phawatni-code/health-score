import type { DayScore, Labs, Profile } from './types';

export type AgeComponent = { key: string; label: string; value: string; reference: string; years: number };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const r1 = (v: number) => Math.round(v * 10) / 10;
const avgOf = (rows: DayScore[], f: (r: DayScore) => number | null | undefined, keepZero = false) => {
  const a = rows.map(f).filter((v): v is number => v != null && Number.isFinite(v) && (keepZero || v > 0));
  return a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
};

/** Wearable-based age estimate: chronological age ± years from six habits/fitness markers. */
export function wearableAge(scores: DayScore[], profile: Profile): { age: number; delta: number; parts: AgeComponent[] } | null {
  const age = profile.age;
  if (!age || !scores.length) return null;
  const female = profile.sex === 'female';
  const recent = scores.slice(-30);
  const parts: AgeComponent[] = [];

  // VO2max: Apple re-estimates it every few days, so use the most recent value (within 90 days), not an average.
  const lastVo2 = [...scores.slice(-90)].reverse().find((r) => r.vo2 != null);
  const vo2 = lastVo2?.vo2 ?? null;
  if (vo2 != null) {
    const ref = female ? 41 - 0.24 * age : 47 - 0.25 * age;
    parts.push({ key: 'vo2', label: 'VO2max (ล่าสุด)', value: `${r1(vo2)} ml/kg/min`, reference: `${r1(ref)}`, years: r1(clamp(-(vo2 - ref) * 0.8, -6, 6)) });
  }
  const rhr = avgOf(recent, (r) => r.rhrDay ?? r.rhr);
  if (rhr != null) {
    const ref = female ? 64 : 62;
    parts.push({ key: 'rhr', label: 'ชีพจรขณะพัก', value: `${Math.round(rhr)} bpm`, reference: `${ref}`, years: r1(clamp((rhr - ref) * 0.3, -3, 5)) });
  }
  const hrv = avgOf(recent, (r) => r.hrvDay ?? r.hrv);
  if (hrv != null) {
    const ref = 62 - 0.5 * age;
    parts.push({ key: 'hrv', label: 'HRV', value: `${Math.round(hrv)} ms`, reference: `${Math.round(ref)}`, years: r1(clamp(-(hrv - ref) * 0.15, -3, 4)) });
  }
  const sl = avgOf(recent, (r) => r.sleep);
  if (sl != null) {
    const y = sl < 7 ? Math.min(3, (7 - sl) * 1.5) : sl > 9 ? Math.min(2, sl - 9) : -1;
    parts.push({ key: 'sleep', label: 'ชั่วโมงนอน', value: `${r1(sl)} ชม.`, reference: '7–9', years: r1(y) });
  }
  const st = avgOf(recent, (r) => r.steps);
  if (st != null) {
    const y = st < 8000 ? ((8000 - st) / 1000) * 0.5 : -((st - 8000) / 1000) * 0.3;
    parts.push({ key: 'steps', label: 'ก้าวต่อวัน', value: Math.round(st).toLocaleString('th-TH'), reference: '8,000', years: r1(clamp(y, -2, 3)) });
  }
  const zoneMins = recent.filter((r) => r.zoneMin).map((r) => (r.zoneMin![1] ?? 0) + (r.zoneMin![2] ?? 0) + (r.zoneMin![3] ?? 0) + (r.zoneMin![4] ?? 0));
  const exDaily = zoneMins.length >= 7 ? zoneMins.reduce((s, v) => s + v, 0) / zoneMins.length : avgOf(recent, (r) => r.exMin, true);
  if (exDaily != null) {
    const wk = exDaily * 7;
    parts.push({ key: 'ex', label: 'นาทีออกกำลังต่อสัปดาห์', value: `${Math.round(wk)} นาที`, reference: '150', years: r1(clamp(((150 - wk) / 150) * 2, -2, 2)) });
  }
  if (!parts.length) return null;
  const delta = r1(clamp(parts.reduce((s, p) => s + p.years, 0), -15, 15));
  return { age: r1(age + delta), delta, parts };
}

/** PhenoAge (Levine et al., 2018). Without CRP, returns a range for CRP 0.3–5 mg/L. */
export function phenoAge(labs: Labs | undefined, age: number | null): { low: number; high: number; measuredCrp: boolean } | null {
  if (!labs || !age) return null;
  const { albumin, creatinine, glucose, lymph, mcv, rdw, alp, wbc, crp } = labs;
  if ([albumin, creatinine, glucose, lymph, mcv, rdw, alp, wbc].some((v) => v == null)) return null;
  const calc = (crpMgL: number) => {
    const xb =
      -19.907 - 0.0336 * albumin! * 10 + 0.0095 * creatinine! * 88.4 + 0.1953 * (glucose! / 18.016) +
      0.0954 * Math.log(crpMgL / 10) - 0.012 * lymph! + 0.0268 * mcv! + 0.3306 * rdw! + 0.00188 * alp! + 0.0554 * wbc! + 0.0804 * age;
    const g = 0.0076927;
    const m = 1 - Math.exp((-Math.exp(xb) * (Math.exp(120 * g) - 1)) / g);
    return 141.50225 + Math.log(-0.00553 * Math.log(1 - m)) / 0.090165;
  };
  const has = crp != null && crp > 0;
  return { low: r1(calc(has ? crp! : 0.3)), high: r1(calc(has ? crp! : 5)), measuredCrp: has };
}

export type LabDef = { key: keyof Labs; label: string; unit: string; lo?: number; hi?: number; loF?: number; hiF?: number; note?: string };

export const LAB_DEFS: LabDef[] = [
  { key: 'ldl', label: 'LDL (ไขมันเลว)', unit: 'mg/dL', hi: 129 },
  { key: 'chol', label: 'Cholesterol รวม', unit: 'mg/dL', hi: 200 },
  { key: 'hdl', label: 'HDL (ไขมันดี)', unit: 'mg/dL', lo: 40, loF: 50 },
  { key: 'tg', label: 'Triglyceride', unit: 'mg/dL', hi: 150 },
  { key: 'glucose', label: 'น้ำตาลในเลือด', unit: 'mg/dL', lo: 70, hi: 99 },
  { key: 'uric', label: 'กรดยูริก', unit: 'mg/dL', hi: 7, hiF: 6 },
  { key: 'creatinine', label: 'Creatinine', unit: 'mg/dL', lo: 0.73, hi: 1.18, loF: 0.55, hiF: 1.02 },
  { key: 'egfr', label: 'eGFR', unit: 'mL/min', lo: 90 },
  { key: 'albumin', label: 'Albumin', unit: 'g/dL', lo: 3.4, hi: 5.2 },
  { key: 'alp', label: 'Alkaline Phosphatase', unit: 'U/L', lo: 40, hi: 120 },
  { key: 'wbc', label: 'เม็ดเลือดขาว (WBC)', unit: '×10³/µL', lo: 4, hi: 10 },
  { key: 'lymph', label: 'Lymphocyte', unit: '%', lo: 19, hi: 48 },
  { key: 'mcv', label: 'MCV', unit: 'fL', lo: 80, hi: 100 },
  { key: 'rdw', label: 'RDW', unit: '%', lo: 11.6, hi: 14.5 },
  { key: 'crp', label: 'hs-CRP', unit: 'mg/L', hi: 3 },
  { key: 'sbp', label: 'ความดันตัวบน', unit: 'mmHg', hi: 129 },
  { key: 'dbp', label: 'ความดันตัวล่าง', unit: 'mmHg', hi: 84 },
  { key: 'weight', label: 'น้ำหนัก', unit: 'kg' },
  { key: 'height', label: 'ส่วนสูง', unit: 'cm' },
];

export function labStatus(def: LabDef, v: number, female: boolean): 'high' | 'low' | 'normal' {
  const lo = female ? def.loF ?? def.lo : def.lo;
  const hi = female ? def.hiF ?? def.hi : def.hi;
  if (hi != null && v > hi) return 'high';
  if (lo != null && v < lo) return 'low';
  return 'normal';
}

export function labRange(def: LabDef, female: boolean): string {
  const lo = female ? def.loF ?? def.lo : def.lo;
  const hi = female ? def.hiF ?? def.hi : def.hi;
  if (lo != null && hi != null) return `${lo}–${hi}`;
  if (hi != null) return `≤ ${hi}`;
  if (lo != null) return `≥ ${lo}`;
  return '—';
}
