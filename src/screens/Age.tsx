import { useState } from 'react';
import { Card } from '../components/ui';
import { LAB_DEFS, labRange, labStatus, phenoAge, wearableAge } from '../lib/bioage';
import { cleanLabs } from '../lib/parse';
import { fmt1, shortDate } from '../lib/format';
import type { DayScore, Labs, Profile } from '../lib/types';

const sign = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v).toFixed(1)}`;

export function Age({ history, profile, labs, onSaveLabs, onDeleteLabs }: { history: DayScore[]; profile: Profile; labs: Labs[]; onSaveLabs: (l: Labs, replaceDate?: string) => void; onDeleteLabs: (date: string) => void }) {
  const w = wearableAge(history, profile);
  const latest = labs[labs.length - 1];
  const p = phenoAge(latest, profile.age);
  const female = profile.sex === 'female';
  const [mode, setMode] = useState<null | 'edit' | 'new'>(null);
  const [selDate, setSelDate] = useState<string | null>(null);
  const shown = labs.find((l) => l.date === selDate) ?? latest;

  if (!profile.age) {
    return (
      <div className="screen">
        <h2 className="screen-title">อายุร่างกาย</h2>
        <Card><p>ใส่อายุและเพศในหน้า <b>ตั้งค่า</b> ก่อน เพื่อคำนวณอายุร่างกาย</p></Card>
      </div>
    );
  }

  return (
    <div className="screen">
      <h2 className="screen-title">อายุร่างกาย</h2>
      <section className="age-main">
        <div className="eyebrow">อายุร่างกายจากนาฬิกา · 30 วันล่าสุด</div>
        <div className="age-big">{w ? fmt1(w.age) : '—'}<small>ปี</small></div>
        {w && <span className={`delta-pill ${w.delta < 0 ? 'good' : w.delta > 0 ? 'bad' : ''}`}>{sign(w.delta)} ปี จากอายุจริง {profile.age}</span>}
        <AgeScale real={profile.age} watch={w?.age ?? null} blood={p ? [p.low, p.high] : null} />
      </section>
      <div className="age-hero">
        <div className="card age-card">
          <div className="muted small">จากนาฬิกา</div>
          <div className="big">{w ? fmt1(w.age) : '—'}<span className="big-unit">ปี</span></div>
          <div className={`small ${w && w.delta < 0 ? 'good' : w && w.delta > 0 ? 'bad' : 'muted'}`}>{w ? `${sign(w.delta)} ปี` : 'ยังไม่มีข้อมูล'}</div>
        </div>
        <div className="card age-card">
          <div className="muted small">จากผลเลือด (PhenoAge)</div>
          <div className="big" style={{ color: 'var(--sleep)' }}>{p ? (p.measuredCrp ? fmt1(p.low) : `${Math.round(p.low)}–${Math.round(p.high)}`) : '—'}<span className="big-unit">ปี</span></div>
          <div className="muted small">{p ? (p.measuredCrp ? `ผลตรวจ ${shortDate(latest!.date)}` : 'ไม่มีค่า CRP จึงแสดงเป็นช่วง') : 'ต้องมีผลเลือด 8 ค่า'}</div>
        </div>
      </div>

      {w && (
        <Card title="อายุจากนาฬิกามาจากอะไร">
          <table className="tbl">
            <thead><tr><th>ตัวชี้วัด</th><th>ของคุณ</th><th>อ้างอิง</th><th>ปี</th></tr></thead>
            <tbody>
              {w.parts.map((c) => (
                <tr key={c.key}>
                  <td>{c.label}</td>
                  <td>{c.value}</td>
                  <td className="muted">{c.reference}</td>
                  <td className={c.years < 0 ? 'good' : c.years > 0 ? 'bad' : 'muted'}>{sign(c.years)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">ค่าติดลบ = ร่างกายอ่อนกว่าวัย เป็นค่าประมาณเพื่อดูแนวโน้มของตัวเอง ไม่ใช่ค่าทางการแพทย์</p>
        </Card>
      )}

      <Card id="labs" title="ผลตรวจเลือด" right={!mode && shown ? <button className="link" onClick={() => setMode('edit')}>แก้ไข</button> : undefined}>
        {labs.length > 1 && !mode && (
          <div className="chips">
            {labs.map((l) => (
              <button key={l.date} className={`chip ${shown?.date === l.date ? 'on' : ''}`} onClick={() => setSelDate(l.date)}>{shortDate(l.date)} {Number(l.date.slice(0, 4)) + 543}</button>
            ))}
          </div>
        )}
        {mode ? (
          <>
            <p className="muted small">{mode === 'edit' ? 'แก้ค่าแล้วกดบันทึก ช่องที่ลบให้ว่างจะถูกลบออก' : 'กรอกเฉพาะค่าที่มี ช่องอื่นปล่อยว่างได้'}</p>
            <LabForm
              key={mode + (shown?.date ?? '')}
              initial={mode === 'edit' ? shown : undefined}
              onCancel={() => setMode(null)}
              onDelete={mode === 'edit' && shown ? () => { if (window.confirm('ลบผลตรวจชุดนี้?')) { onDeleteLabs(shown.date); setSelDate(null); setMode(null); } } : undefined}
              onSave={(l) => { onSaveLabs(l, mode === 'edit' ? shown?.date : undefined); setSelDate(l.date); setMode(null); }}
            />
          </>
        ) : shown ? (
          <>
            <p className="muted small">ตรวจวันที่ {shortDate(shown.date)} {Number(shown.date.slice(0, 4)) + 543}{shown !== latest ? ' · อายุจากผลเลือดด้านบนคิดจากผลล่าสุด' : ''}</p>
            <table className="tbl">
              <thead><tr><th>รายการ</th><th>ผล</th><th>เกณฑ์</th><th>สถานะ</th></tr></thead>
              <tbody>
                {LAB_DEFS.filter((d) => shown[d.key] != null && d.key !== 'date')
                  .map((d) => ({ d, v: shown[d.key] as number, st: labStatus(d, shown[d.key] as number, female) }))
                  .sort((a, b) => Number(a.st === 'normal') - Number(b.st === 'normal'))
                  .map(({ d, v, st }) => (
                    <tr key={d.key}>
                      <td>{d.label}</td>
                      <td>{v} <span className="muted small">{d.unit}</span></td>
                      <td className="muted">{labRange(d, female)}</td>
                      <td className={st === 'normal' ? 'muted' : 'bad'}>{st === 'high' ? '▲ สูง' : st === 'low' ? '▼ ต่ำ' : 'ปกติ'}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </>
        ) : (
          <p className="muted">ยังไม่มีผลตรวจเลือด</p>
        )}
        {!mode && (
          <div className="btn-row">
            {shown && <button className="btn" onClick={() => setMode('edit')}>แก้ไขผลนี้</button>}
            <button className="btn" onClick={() => setMode('new')}>+ เพิ่มผลตรวจครั้งใหม่</button>
          </div>
        )}
      </Card>

      <details className="card about">
        <summary>วิธีคิดอายุร่างกาย</summary>
        <p><b>จากนาฬิกา</b>: เริ่มจากอายุจริง แล้วบวกหรือลบปีตาม VO2max, ชีพจรขณะพัก, HRV, ชั่วโมงนอน, ก้าวต่อวัน และนาทีออกกำลังต่อสัปดาห์ เทียบค่าอ้างอิงตามอายุและเพศ รวมไม่เกิน ±15 ปี เช่น ผู้ชายอายุ 38 ค่าอ้างอิง VO2max คือ 37.5 ถ้าได้ 42 จะลบ 3.6 ปี</p>
        <p><b>จากผลเลือด (PhenoAge)</b>: สูตรจากงานวิจัย Levine และคณะ (2018) ใช้ Albumin, Creatinine, น้ำตาล, CRP, Lymphocyte %, MCV, RDW, Alkaline Phosphatase, WBC และอายุจริง สูตรนี้ไม่ได้ใช้ค่าไขมัน จึงไม่ได้บอกความเสี่ยงโรคหัวใจ</p>
      </details>
    </div>
  );
}

function LabForm({ initial, onSave, onCancel, onDelete }: { initial?: Labs; onSave: (l: Labs) => void; onCancel: () => void; onDelete?: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const [vals, setVals] = useState<Record<string, string>>(() => {
    const o: Record<string, string> = { date: initial?.date ?? today };
    LAB_DEFS.forEach((d) => { const v = initial?.[d.key]; if (v != null) o[d.key] = String(v); });
    return o;
  });
  const [err, setErr] = useState('');
  return (
    <form
      className="lab-form"
      onSubmit={(e) => {
        e.preventDefault();
        const l = cleanLabs(vals);
        if (!l) { setErr('วันที่ไม่ถูกต้อง'); return; }
        onSave(l);
      }}
    >
      <label className="field wide">วันที่ตรวจ<input type="date" value={vals.date} onChange={(e) => setVals({ ...vals, date: e.target.value })} required /></label>
      {LAB_DEFS.map((d) => (
        <label key={d.key} className="field">
          {d.label} <span className="muted small">{d.unit}</span>
          <input inputMode="decimal" value={vals[d.key] ?? ''} onChange={(e) => setVals({ ...vals, [d.key]: e.target.value })} />
        </label>
      ))}
      {err && <p className="bad small">{err}</p>}
      <button className="btn primary wide" type="submit">บันทึก</button>
      <div className="btn-row wide">
        <button className="btn" type="button" onClick={onCancel}>ยกเลิก</button>
        {onDelete && <button className="btn danger" type="button" onClick={onDelete}>ลบผลตรวจชุดนี้</button>}
      </div>
    </form>
  );
}

function AgeScale({ real, watch, blood }: { real: number; watch: number | null; blood: [number, number] | null }) {
  const lo = real - 15;
  const hi = real + 15;
  const pct = (v: number) => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`;
  return (
    <div className="age-scale" role="img" aria-label={`อายุจริง ${real} ปี${watch != null ? `, อายุจากนาฬิกา ${watch.toFixed(1)} ปี` : ''}${blood ? `, อายุจากผลเลือด ${Math.round(blood[0])}–${Math.round(blood[1])} ปี` : ''}`}>
      <div className="age-track">
        {blood && <div className="age-band" style={{ left: pct(blood[0]), width: `calc(${pct(blood[1])} - ${pct(blood[0])})` }} />}
        <div className="age-real" style={{ left: pct(real) }} />
        {watch != null && <div className="age-dot" style={{ left: pct(watch) }} />}
      </div>
      <div className="age-ticks"><span>{lo}</span><span>อายุจริง {real}</span><span>{hi}</span></div>
      <ul className="legend">
        <li><span className="sw" style={{ background: 'var(--good)', borderRadius: 5 }} />นาฬิกา</li>
        {blood && <li><span className="sw" style={{ background: 'var(--sleep)' }} />ผลเลือด</li>}
        <li><span className="sw" style={{ background: 'var(--fg)', width: 2 }} />อายุจริง</li>
      </ul>
    </div>
  );
}
