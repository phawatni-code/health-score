import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { emptyStore, loadStore, mergeDays, mergeLabs, saveStore } from './lib/store';
import { computeScores } from './lib/score';
import { makeSample } from './lib/sample';
import { importPasted, type ImportResult } from './lib/parse';
import type { Store } from './lib/types';
import { Today } from './screens/Today';
import { Sleep } from './screens/Sleep';
import { Trends } from './screens/Trends';
import { Age } from './screens/Age';
import { Settings } from './screens/Settings';

type Tab = 'today' | 'sleep' | 'trends' | 'age' | 'settings';

const I = (d: ReactNode) => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>
);
const TABS: { id: Tab; label: string; icon: ReactNode }[] = [
  { id: 'today', label: 'วันนี้', icon: I(<><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5" strokeWidth="3" /></>) },
  { id: 'sleep', label: 'การนอน', icon: I(<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />) },
  { id: 'trends', label: 'แนวโน้ม', icon: I(<><path d="M3 17l5-5 4 3 8-8" /><path d="M15 7h5v5" /></>) },
  { id: 'age', label: 'อายุร่างกาย', icon: I(<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />) },
  { id: 'settings', label: 'ตั้งค่า', icon: I(<><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>) },
];

export default function App() {
  const [store, setStore] = useState<Store>(() => {
    const s = loadStore();
    if (!Object.keys(s.days).length && !s.labs.length) return { ...s, days: makeSample(new Date()), sample: true };
    return s;
  });
  const [tab, setTab] = useState<Tab>('today');
  const [idx, setIdx] = useState<number | null>(null);

  useEffect(() => { saveStore(store); }, [store]);
  useEffect(() => { window.scrollTo(0, 0); }, [tab]);
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const scores = useMemo(() => computeScores(Object.values(store.days), store.profile), [store.days, store.profile]);
  const last = scores.length - 1;
  const cur = idx == null ? last : Math.min(idx, last);
  const day = scores[cur];
  const history = scores.slice(0, cur + 1);
  const dates = scores.map((r) => r.date);
  const pickDate = (date: string) => {
    let i = dates.findIndex((d) => d >= date);
    if (i < 0) i = last;
    setIdx(i);
  };
  const nav = { date: day?.date ?? '', dates, isLatest: cur === last, prev: cur > 0, next: cur < last, onPrev: () => setIdx(cur - 1), onNext: () => setIdx(cur + 1), onPick: pickDate };
  const openDay = (date: string) => { pickDate(date); setTab('today'); };

  const onImport = (results: ImportResult[]): string => {
    const hasDays = results.some((r) => r.dayCount > 0);
    let days = store.sample && hasDays ? {} : store.days;
    let labs = store.labs;
    let profile = store.profile;
    const dayKeys = new Set<string>();
    let hrDays = 0;
    let labCount = 0;
    for (const r of results) {
      days = mergeDays(days, r.days);
      labs = mergeLabs(labs, r.labs);
        if (r.profile) profile = { ...profile, ...r.profile };
      Object.keys(r.days).forEach((k) => dayKeys.add(k));
      hrDays += r.hrDays;
      labCount += r.labs.length;
    }
    const dayCount = dayKeys.size;
    setStore({ ...store, days, labs, profile, sample: store.sample && !dayCount ? true : false, importedAt: new Date().toISOString() });
    setIdx(null);
    const parts = [];
    if (dayCount) parts.push(`ข้อมูลสุขภาพ ${dayCount} วัน`);
    if (hrDays) parts.push(`ชีพจรรายนาที ${hrDays} วัน`);
    if (labCount) parts.push(`ผลตรวจเลือด ${labCount} ชุด`);
    return parts.length ? `นำเข้าแล้ว: ${parts.join(' · ')}` : 'ไม่พบข้อมูลที่ใช้ได้ในไฟล์';
  };

  // One-tap import: #import=<base64url JSON>. The fragment never leaves the phone.
  const hashDone = useRef(false);
  useEffect(() => {
    if (hashDone.current) return;
    hashDone.current = true;
    const m = location.hash.match(/^#import=([A-Za-z0-9_-]+)/);
    if (!m) return;
    window.history.replaceState(null, '', location.pathname + location.search);
    try {
      setToast(onImport([importPasted(m[0])]));
    } catch {
      setToast('ลิงก์นำเข้าไม่ถูกต้อง');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="app">
      {toast && <div className="toast" role="status" onClick={() => setToast(null)}>{toast}</div>}
      {store.sample && (
        <div className="banner" role="status">
          ข้อมูลตัวอย่าง (ไม่ใช่ของจริง) · <button className="link" onClick={() => setTab('settings')}>นำเข้าข้อมูลของคุณ</button>
        </div>
      )}
      <main>
        {!day && tab !== 'settings' && tab !== 'age' ? (
          <div className="screen">
            <h2 className="screen-title">ยังไม่มีข้อมูล</h2>
            <p className="muted">ไปที่หน้าตั้งค่าเพื่อนำเข้าไฟล์จาก Health Auto Export</p>
            <button className="btn primary" onClick={() => setTab('settings')}>ไปหน้าตั้งค่า</button>
          </div>
        ) : tab === 'today' ? (
          <Today d={day} history={history} nav={nav} goSleep={() => setTab('sleep')} goTrends={() => setTab('trends')} />
        ) : tab === 'sleep' ? (
          <Sleep d={day} history={history} base={store.profile.sleepNeed} nav={nav} />
        ) : tab === 'trends' ? (
          <Trends history={scores} onOpen={openDay} />
        ) : tab === 'age' ? (
          <Age
            history={scores}
            profile={store.profile}
            labs={store.labs}
            onSaveLabs={(l, replaceDate) => setStore({ ...store, labs: [...store.labs.filter((x) => x.date !== l.date && x.date !== replaceDate), l].sort((a, b) => (a.date < b.date ? -1 : 1)) })}
            onDeleteLabs={(date) => setStore({ ...store, labs: store.labs.filter((x) => x.date !== date) })}
          />
        ) : (
          <Settings
            store={store}
            onProfile={(profile) => setStore({ ...store, profile })}
            onImport={onImport}
            onSample={() => { setStore({ ...store, days: makeSample(new Date()), sample: true }); setIdx(null); }}
            onClear={() => { setStore(emptyStore()); setIdx(null); }}
          />
        )}
      </main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} aria-current={tab === t.id ? 'page' : undefined}>
            <span className="tab-icon" aria-hidden>{t.icon}</span>
            <span className="tab-label">{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
