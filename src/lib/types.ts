export type RawDay = {
  date: string; // YYYY-MM-DD (local)
  hrv?: number; // ms (SDNN)
  rhr?: number; // bpm
  resp?: number; // breaths/min
  spo2?: number; // %
  wristTemp?: number; // °C
  sleep?: number; // hours asleep
  deep?: number;
  rem?: number;
  core?: number;
  awake?: number;
  inBed?: number;
  sleepStart?: string; // "YYYY-MM-DDTHH:MM"
  sleepEnd?: string;
  steps?: number;
  kcal?: number; // active energy
  exMin?: number;
  vo2?: number;
  hrAvg?: number;
  hrMax?: number;
  hrBins?: number[]; // minutes per 5-bpm bin, bin 0 starts at HR_BIN_START
  hr10?: (number | null)[]; // 144 slots: average HR per 10 minutes of the day (Apple Watch preferred)
  hrvS?: [number, number][]; // individual HRV readings: [minute of day, ms]
};

export const HR_BIN_START = 30;
export const HR_BIN_SIZE = 5;
export const HR_BIN_COUNT = 38; // 30..219

export type Sex = 'male' | 'female';

export type Profile = {
  age: number | null;
  sex: Sex;
  sleepNeed: number; // baseline hours
  maxHr: number | null; // override
};

export type Labs = {
  date: string;
  albumin?: number; // g/dL
  creatinine?: number; // mg/dL
  glucose?: number; // mg/dL
  crp?: number; // mg/L
  lymph?: number; // %
  mcv?: number; // fL
  rdw?: number; // %
  alp?: number; // U/L
  wbc?: number; // 10^3/µL
  chol?: number;
  ldl?: number;
  hdl?: number;
  tg?: number;
  uric?: number;
  egfr?: number;
  sbp?: number;
  dbp?: number;
  weight?: number;
  height?: number;
};

export type Store = {
  version: 1;
  days: Record<string, RawDay>;
  profile: Profile;
  labs: Labs[];
  sample: boolean;
  importedAt?: string;
};

export type Zone = 'green' | 'yellow' | 'red';

export type DayScore = RawDay & {
  recovery: number | null;
  zone: Zone | null;
  baseDays: number; // HRV baseline days available
  hrvBase: number | null;
  rhrBase: number | null;
  respBase: number | null;
  hrvDay?: number; // all-day average from Apple Health (kept for reference)
  rhrDay?: number; // Apple's resting heart rate
  hrvSrc: 'night' | 'day' | null; // which HRV fed Recovery
  rhrSrc: 'night' | 'day' | null;
  sleepNeed: number;
  sleepPerf: number | null;
  sleepDebt: number;
  consistency: number | null;
  efficiency: number | null;
  strain: number | null;
  strainSource: 'hr' | 'energy' | null;
  zoneMin: number[] | null; // minutes in zone 1..5
  target: [number, number] | null;
  flags: string[];
};
