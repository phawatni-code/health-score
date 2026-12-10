import type { Zone } from './types';

const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const TH_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];

const parse = (s: string) => {
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};

export const shortDate = (s: string) => {
  const d = parse(s);
  return `${d.getUTCDate()} ${TH_MONTHS[d.getUTCMonth()]}`;
};
export const longDate = (s: string) => {
  const d = parse(s);
  return `วัน${TH_DAYS[d.getUTCDay()]}ที่ ${d.getUTCDate()} ${TH_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`;
};
export const fmt0 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : Math.round(v).toLocaleString('th-TH'));
export const fmt1 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? '—' : (Math.round(v * 10) / 10).toFixed(1));
export const hm = (hours: number | null | undefined) => {
  if (hours == null || !Number.isFinite(hours)) return '—';
  const total = Math.round(hours * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
export const clock = (iso?: string) => (iso ? iso.slice(11, 16) : '—');

export const ZONE_COLOR: Record<Zone, string> = { green: 'var(--good)', yellow: 'var(--warn)', red: 'var(--bad)' };
export const zoneColor = (z: Zone | null) => (z ? ZONE_COLOR[z] : 'var(--muted)');
export const ZONE_LABEL: Record<Zone, string> = { green: 'พร้อมเต็มที่', yellow: 'ปานกลาง', red: 'ควรพัก' };
export const ZONE_ICON: Record<Zone, string> = { green: '●', yellow: '▲', red: '■' };

export const strainLabel = (s: number | null) =>
  s == null ? '—' : s >= 18 ? 'หนักมาก' : s >= 14 ? 'หนัก' : s >= 10 ? 'ปานกลาง' : 'เบา';
