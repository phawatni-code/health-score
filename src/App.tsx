import { useEffect, useMemo, useState } from 'react';
import { emptyStore, loadStore, mergeDays, mergeLabs, saveStore } from './lib/store';
import { computeScores } from './lib/score';
import { makeSample } from './lib/sample';
import type { ImportResult } from './lib/parse';
import type { Store } from './lib/types';
import { Today } from './screens/Today';
import { Sleep } from './screens/Sleep';
import { Trends } from './screens/Trends';
import { Age } from './screens/Age';
import { Settings } from './screens/Settings';

type Tab = 'today' | 'sleep' | 'trends' | 'age' | 'settings';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'today', label: 'วันนี้', icon: '◎' },
  { id: 'sleep', label: 'การนอน', icon: '☾' },
  { id: 'trends', label: 'แนวโน้ม', icon: '∿' },
  { id: 'age', label: 'อายุร่างกาย', icon: '◷' },
  { id: 'settings', label: 'ตั้งค่า', icon: '⚙' },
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

  const scores = useMemo(() => computeScores(Object.values(store.days), store.profile), [store.days, store.profile]);
  const last = scores.length - 1;
  const cur = idx == null ? last : Math.min(idx, last);
  const day = scores[cur];
  const history = scores.slice(0, cur + 1);

  const onImport = (results: ImportResult[]): string => {
    let days = store.sample ? {} : store.days;
    let labs = store.labs;
    let profile = store.profile;
    let dayCount = 0;
    let hrDays = 0;
    let labCount = 0;
    for (const r of results) {
      days = mergeDays(days, r.days);
      labs = mergeLabs(labs, r.labs);
      if (r.kind === 'backup' && r.profile) profile = { ...profile, ...r.profile };
      dayCount += r.dayCount;
      hrDays += r.hrDays;
      labCount += r.labs.length;
    }
    setStore({ ...store, days, labs, profile, sample: store.sample && !dayCount ? true : false, importedAt: new Date().toISOString() });
    setIdx(null);
    const parts = [];
    if (dayCount) parts.push(`ข้อมูลสุขภาพ ${dayCount} วัน`);
    if (hrDays) parts.push(`ชีพจรรายนาที ${hrDays} วัน`);
    if (labCount) parts.push(`ผลตรวจเลือด ${labCount} ชุด`);
    return parts.length ? `นำเข้าแล้ว: ${parts.join(' · ')}` : 'ไม่พบข้อมูลที่ใช้ได้ในไฟล์';
  };

  return (
    <div className="app">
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
          <Today d={day} prev={cur > 0} next={cur < last} onPrev={() => setIdx(cur - 1)} onNext={() => setIdx(cur + 1)} goSleep={() => setTab('sleep')} />
        ) : tab === 'sleep' ? (
          <Sleep d={day} history={history} base={store.profile.sleepNeed} />
        ) : tab === 'trends' ? (
          <Trends history={history} />
        ) : tab === 'age' ? (
          <Age history={history} profile={store.profile} labs={store.labs} onSaveLabs={(l) => setStore({ ...store, labs: mergeLabs(store.labs, [l]) })} />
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
