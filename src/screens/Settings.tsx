import { useRef, useState } from 'react';
import { Card } from '../components/ui';
import { importPasted, importText, type ImportResult } from '../lib/parse';
import { maxHrOf } from '../lib/score';
import type { Profile, Store } from '../lib/types';

type Props = {
  store: Store;
  onProfile: (p: Profile) => void;
  onImport: (results: ImportResult[]) => string;
  onSample: () => void;
  onClear: () => void;
};

export function Settings({ store, onProfile, onImport, onSample, onClear }: Props) {
  const p = store.profile;
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const dayCount = Object.keys(store.days).length;
  const dates = Object.keys(store.days).sort();

  const handleFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    setMsg(null);
    try {
      const results: ImportResult[] = [];
      for (const f of Array.from(files)) results.push(importText(await f.text()));
      setMsg({ ok: true, text: onImport(results) });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'นำเข้าไม่สำเร็จ' });
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasted, setPasted] = useState('');
  const doPaste = (text: string) => {
    try {
      setMsg({ ok: true, text: onImport([importPasted(text)]) });
      setPasted('');
      setPasteOpen(false);
    } catch (e) {
      setMsg({ ok: false, text: e instanceof Error ? e.message : 'นำเข้าไม่สำเร็จ' });
    }
  };
  const pasteFromClipboard = async () => {
    setMsg(null);
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) return doPaste(text);
    } catch { /* permission denied or unsupported: fall back to the text box */ }
    setPasteOpen(true);
  };

  const backup = () => {
    const blob = new Blob([JSON.stringify(store)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `health-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="screen">
      <h2 className="screen-title">ตั้งค่า</h2>

      <Card title="ข้อมูลของคุณ">
        <div className="form-grid">
          <label className="field">อายุ (ปี)
            <input inputMode="numeric" value={p.age ?? ''} onChange={(e) => onProfile({ ...p, age: e.target.value ? Number(e.target.value) || null : null })} />
          </label>
          <label className="field">เพศ
            <select value={p.sex} onChange={(e) => onProfile({ ...p, sex: e.target.value === 'female' ? 'female' : 'male' })}>
              <option value="male">ชาย</option>
              <option value="female">หญิง</option>
            </select>
          </label>
          <label className="field">ชั่วโมงนอนพื้นฐาน
            <input inputMode="decimal" value={p.sleepNeed} onChange={(e) => onProfile({ ...p, sleepNeed: Math.min(10, Math.max(6, Number(e.target.value) || 8)) })} />
          </label>
          <label className="field">ชีพจรสูงสุด (ถ้ารู้)
            <input inputMode="numeric" placeholder={`ประมาณ ${maxHrOf({ ...p, maxHr: null })}`} value={p.maxHr ?? ''} onChange={(e) => onProfile({ ...p, maxHr: e.target.value ? Number(e.target.value) || null : null })} />
          </label>
        </div>
        <p className="muted small">ชีพจรสูงสุดใช้แบ่งโซนหัวใจสำหรับ Strain ถ้าไม่ใส่จะประมาณจากอายุ (208 − 0.7 × อายุ)</p>
      </Card>

      <Card title="นำเข้าข้อมูล">
        <p className="muted">
          {store.sample ? 'ตอนนี้แสดงข้อมูลตัวอย่างอยู่ นำเข้าไฟล์จริงแล้วข้อมูลตัวอย่างจะถูกลบ' : dayCount ? `มีข้อมูล ${dayCount} วัน (${dates[0]} ถึง ${dates[dates.length - 1]})` : 'ยังไม่มีข้อมูล'}
        </p>
        <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json" multiple hidden onChange={(e) => handleFiles(e.target.files)} />
        <button className="btn primary wide" disabled={busy} onClick={() => fileRef.current?.click()}>{busy ? 'กำลังอ่านไฟล์…' : 'เลือกไฟล์ CSV หรือ JSON'}</button>
        <button className="btn wide" onClick={pasteFromClipboard}>วางลิงก์นำเข้าที่คัดลอกไว้</button>
        {pasteOpen && (
          <div className="paste-box">
            <label className="field">แตะค้างในช่องนี้แล้วเลือก "วาง"
              <textarea rows={3} value={pasted} onChange={(e) => setPasted(e.target.value)} placeholder="https://…#import=…" />
            </label>
            <button className="btn primary wide" disabled={!pasted.trim()} onClick={() => doPaste(pasted)}>นำเข้า</button>
          </div>
        )}
        {msg && <p className={`small ${msg.ok ? 'good' : 'bad'}`}>{msg.text}</p>}
        <details className="howto">
          <summary>วิธี export จาก Health Auto Export</summary>
          <ol>
            <li>เปิดแอป Health Auto Export แล้วกด <b>Export</b></li>
            <li>เลือก <b>Health Metrics</b>: Heart Rate Variability, Resting Heart Rate, Respiratory Rate, Sleep Analysis, Step Count, Active Energy, Apple Exercise Time, VO2 Max, Blood Oxygen, Apple Sleeping Wrist Temperature</li>
            <li>Format: <b>JSON</b> (มีเวลาเข้านอน/ตื่น) หรือ CSV · Aggregation: <b>Day</b> · ช่วง 90 วัน</li>
            <li>ถ้าอยากได้ Strain จากโซนหัวใจ: export อีกไฟล์ เลือกเฉพาะ <b>Heart Rate</b> และตั้ง Aggregation เป็น <b>Minutes</b></li>
            <li>บันทึกไฟล์ลงแอป ไฟล์ แล้วกลับมากดปุ่มด้านบน เลือกได้หลายไฟล์พร้อมกัน</li>
          </ol>
          <p className="muted small">ครั้งต่อไปส่งออกแค่ 7 วันล่าสุดก็พอ แอปจะรวมกับข้อมูลเดิมให้</p>
        </details>
      </Card>

      <Card title="จัดการข้อมูล">
        <div className="btn-row">
          <button className="btn" onClick={onSample}>ใช้ข้อมูลตัวอย่าง</button>
          <button className="btn" onClick={backup} disabled={!dayCount && !store.labs.length}>สำรองข้อมูล</button>
          <button className="btn danger" onClick={() => { if (window.confirm('ลบข้อมูลทั้งหมดในเครื่องนี้?')) onClear(); }}>ลบข้อมูลทั้งหมด</button>
        </div>
        <p className="muted small">เวอร์ชันแอป: {__BUILD__}</p>
        <p className="muted small">ข้อมูลทั้งหมดเก็บในเครื่องนี้เท่านั้น ไม่ได้ส่งไปที่ไหน ถ้าลบแอปหรือล้างข้อมูล Safari ข้อมูลจะหาย ควรกดสำรองข้อมูลไว้เป็นระยะ ไฟล์สำรองนำเข้ากลับได้ที่ปุ่มนำเข้า</p>
      </Card>
    </div>
  );
}
