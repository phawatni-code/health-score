import type { Labs, Profile, RawDay, Store } from './types';

const KEY = 'healthscore:v1';

export const defaultProfile: Profile = { age: null, sex: 'male', sleepNeed: 8, maxHr: null };

export function emptyStore(): Store {
  return { version: 1, days: {}, profile: { ...defaultProfile }, labs: [], sample: false };
}

export function loadStore(): Store {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyStore();
    const s = JSON.parse(raw) as Store;
    return { ...emptyStore(), ...s, profile: { ...defaultProfile, ...s.profile } };
  } catch {
    return emptyStore();
  }
}

export function saveStore(s: Store) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

/** Merge imported days into existing ones: new values override field by field. */
export function mergeDays(base: Record<string, RawDay>, add: Record<string, RawDay>): Record<string, RawDay> {
  const out = { ...base };
  for (const [date, d] of Object.entries(add)) out[date] = { ...(out[date] ?? { date }), ...d };
  return out;
}

export function mergeLabs(base: Labs[], add: Labs[]): Labs[] {
  const map = new Map(base.map((l) => [l.date, l]));
  add.forEach((l) => map.set(l.date, { ...(map.get(l.date) ?? {}), ...l }));
  return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function exportBackup(s: Store): string {
  return JSON.stringify(s);
}
