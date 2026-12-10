import { HR_BIN_COUNT, HR_BIN_SIZE, HR_BIN_START, type RawDay } from './types';

/** Deterministic made-up data so the app can be tried before importing real files. */
export function makeSample(endDate: Date, days = 75): Record<string, RawDay> {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = (m: number, s: number) => {
    const u = Math.max(1e-9, rnd());
    const v = rnd();
    return m + s * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  const pad = (n: number) => String(n).padStart(2, '0');
  const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const out: Record<string, RawDay> = {};
  let prevLoad = 150;
  let hrvBase = 50;
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endDate);
    d.setDate(d.getDate() - i);
    const wk = d.getDay();
    const trained = [1, 3, 5, 6].includes(wk) && rnd() > 0.15;
    const sleep = Math.max(4.8, Math.min(9.4, gauss(wk === 6 || wk === 0 ? 7.0 : 7.4, 0.7)));
    const deep = sleep * (0.12 + rnd() * 0.08);
    const rem = sleep * (0.18 + rnd() * 0.07);
    const bedMin = 23 * 60 + Math.round(gauss(10, 35));
    const wakeMin = (bedMin + Math.round(sleep * 60 + 25)) % 1440;
    const prev = new Date(d);
    prev.setDate(prev.getDate() - 1);
    const bedDay = bedMin >= 1440 ? ymd(d) : ymd(prev);
    const bm = bedMin % 1440;
    hrvBase += gauss(0.02, 0.15);
    const hrv = hrvBase + (sleep - 7.2) * 4 - (prevLoad - 160) / 30 + gauss(0, 5);
    const rhr = 57 - (sleep - 7.2) * 1.2 + (prevLoad - 160) / 60 + gauss(0, 1.5);
    // heart-rate minutes histogram for the day
    const bins = new Array(HR_BIN_COUNT).fill(0);
    const put = (hr: number, min: number) => {
      const b = Math.floor((hr - HR_BIN_START) / HR_BIN_SIZE);
      if (b >= 0 && b < HR_BIN_COUNT) bins[b] += min;
    };
    for (let k = 0; k < 60; k++) put(gauss(rhr + 4, 4), 8); // resting / sleep
    for (let k = 0; k < 40; k++) put(gauss(82, 8), 12); // daily life
    for (let k = 0; k < 12; k++) put(gauss(102, 6), 5); // walking
    const exMin = trained ? Math.round(35 + rnd() * 45) : Math.round(rnd() * 12);
    if (trained) for (let k = 0; k < exMin; k++) put(gauss(138 + rnd() * 10, 12), 1);
    const kcal = Math.round(exMin * 8 + gauss(280, 50));
    const steps = Math.round(gauss(trained ? 9800 : 6500, 1800));
    const z = bins.reduce((s, m, j) => {
      const hr = HR_BIN_START + j * HR_BIN_SIZE + 2.5;
      const p = hr / 181;
      return s + (p >= 0.5 ? m * (p >= 0.9 ? 5 : p >= 0.8 ? 4 : p >= 0.7 ? 3 : p >= 0.6 ? 2 : 1) : 0);
    }, 0);
    prevLoad = z;
    out[ymd(d)] = {
      date: ymd(d),
      hrv: Math.round(hrv * 10) / 10,
      rhr: Math.round(rhr),
      resp: Math.round(gauss(14.6, 0.4) * 10) / 10,
      wristTemp: Math.round(gauss(35.2, 0.15) * 100) / 100,
      sleep: Math.round(sleep * 100) / 100,
      deep: Math.round(deep * 100) / 100,
      rem: Math.round(rem * 100) / 100,
      core: Math.round((sleep - deep - rem) * 100) / 100,
      awake: Math.round(gauss(0.4, 0.1) * 100) / 100,
      inBed: Math.round((sleep + 0.45) * 100) / 100,
      sleepStart: `${bedDay}T${pad(Math.floor(bm / 60))}:${pad(bm % 60)}`,
      sleepEnd: `${ymd(d)}T${pad(Math.floor(wakeMin / 60))}:${pad(wakeMin % 60)}`,
      steps,
      kcal,
      exMin,
      vo2: trained && rnd() > 0.5 ? Math.round(gauss(42.5, 0.4) * 10) / 10 : undefined,
      hrBins: bins.map((x) => Math.round(x)),
    };
  }
  return out;
}
