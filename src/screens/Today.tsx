import type { CSSProperties } from 'react';
import { Card, Gauge, Legend, Ring, Spark } from '../components/ui';
import { clock, fmt0, fmt1, hm, longDate, shortDate, strainLabel, ZONE_ICON, ZONE_LABEL, zoneColor } from '../lib/format';
import { MIN_BASE } from '../lib/score';
import type { DayScore } from '../lib/types';

const ZONE_NAMES = ['โซน 1', 'โซน 2', 'โซน 3', 'โซน 4', 'โซน 5'];
const WD = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];
const wd = (s: string) => WD[new Date(`${s.slice(0, 10)}T00:00:00Z`).getUTCDay()];

function coach(d: DayScore): string {
  if (d.recovery == null) return `กำลังเรียนรู้ค่าปกติของคุณ (มีข้อมูล HRV ย้อนหลัง ${d.baseDays}/${MIN_BASE} วัน) ใส่นาฬิกานอนต่ออีกไม่กี่คืนก็จะเริ่มคำนวณ Recovery ได้`;
  if (d.zone === 'green') return 'ร่างกายพร้อมรับภาระหนัก วันนี้เหมาะกับการซ้อมหนักหรือเพิ่มความเข้มข้น';
  if (d.zone === 'yellow') return 'ร่างกายฟื้นตัวปานกลาง ออกกำลังได้ตามปกติ แต่ไม่ควรหนักกว่าที่เคยทำ';
  return 'ร่างกายยังฟื้นตัวไม่ดี ควรเน้นพัก เดินเบาๆ หรือยืดเหยียด และเข้านอนเร็วขึ้นคืนนี้';
}

type Props = { d: DayScore; history: DayScore[]; prev: boolean; next: boolean; onPrev: () => void; onNext: () => void; goSleep: () => void };

export function Today({ d, history, prev, next, onPrev, onNext, goSleep }: Props) {
  const zc = zoneColor(d.zone);
  const target = d.target;
  const last14 = history.slice(-14);
  const week = history.slice(-7);
  return (
    <div className="screen">
      <header className="top">
        <div>
          <div className="eyebrow">{next ? longDate(d.date).split('ที่')[0] : 'วันนี้'}</div>
          <h1 className="top-title">{shortDate(d.date)} {Number(d.date.slice(0, 4)) + 543}</h1>
        </div>
        <div className="top-nav">
          <button className="icon-btn" onClick={onPrev} disabled={!prev} aria-label="วันก่อนหน้า"><Chevron dir="l" /></button>
          <button className="icon-btn" onClick={onNext} disabled={!next} aria-label="วันถัดไป"><Chevron dir="r" /></button>
        </div>
      </header>

      <section className="hero" style={{ '--zc': zc } as CSSProperties}>
        <Ring size={236} width={17} glow value={d.recovery} max={100} color={zc} label={`Recovery ${fmt0(d.recovery)}%`}>
          <div className="hero-num">{fmt0(d.recovery)}<small>%</small></div>
          <div className="hero-label">Recovery</div>
          {d.zone && <div className="hero-zone" style={{ color: zc }}>{ZONE_ICON[d.zone]} {ZONE_LABEL[d.zone]}</div>}
        </Ring>
        <div className="hero-tiles">
          <button className="tile" onClick={goSleep}>
            <Ring size={58} width={6} value={d.sleepPerf} max={100} color="var(--sleep)" label={`การนอน ${fmt0(d.sleepPerf)}%`} />
            <div>
              <div className="tile-label">การนอน</div>
              <div className="tile-value">{fmt0(d.sleepPerf)}<small>%</small></div>
              <div className="tile-sub">{hm(d.sleep)} / {hm(d.sleepNeed)} ชม.</div>
            </div>
          </button>
          <div className="tile">
            <Ring size={58} width={6} value={d.strain} max={21} color="var(--strain)" label={`Strain ${fmt1(d.strain)}`} />
            <div>
              <div className="tile-label">Strain</div>
              <div className="tile-value">{fmt1(d.strain)}</div>
              <div className="tile-sub">{strainLabel(d.strain)}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="coach" style={{ '--zc': zc } as CSSProperties}>
        <div className="coach-head">คำแนะนำวันนี้</div>
        <p>{coach(d)}</p>
        {target && (
          <div className="coach-pills">
            <span className="pill"><i style={{ background: 'var(--strain)' }} />Strain เป้าหมาย <b>{target[0]}–{target[1]}</b></span>
            <span className="pill"><i style={{ background: 'var(--sleep)' }} />นอนคืนนี้ <b>{hm(d.sleepNeed)}</b> ชม.</span>
          </div>
        )}
        {d.flags.length > 0 && (
          <div className="flags">
            {d.flags.map((f) => <div key={f} className="flag">▲ {f}</div>)}
            {d.flags.length >= 2 && <div className="muted small">สัญญาณหลายอย่างผิดปกติพร้อมกัน อาจกำลังเริ่มป่วยหรือพักไม่พอ</div>}
          </div>
        )}
      </section>

      <Card title="Recovery 7 วัน">
        <div className="week" role="img" aria-label={`Recovery 7 วันล่าสุด: ${week.map((r) => `${shortDate(r.date)} ${fmt0(r.recovery)}%`).join(', ')}`}>
          {week.map((r) => (
            <div key={r.date} className={`week-col ${r.date === d.date ? 'on' : ''}`}>
              <span className="week-val">{fmt0(r.recovery)}</span>
              <div className="week-track">
                <div className="week-bar" style={{ height: `${Math.max(4, r.recovery ?? 0)}%`, background: zoneColor(r.zone) }} />
              </div>
              <span className="week-day">{wd(r.date)}</span>
            </div>
          ))}
        </div>
      </Card>

      <div className="metrics">
        <Metric label="HRV" unit="ms" v={d.hrv} base={d.hrvBase} better="higher" color="var(--good)" values={last14.map((r) => r.hrv ?? null)} />
        <Metric label="ชีพจรขณะพัก" unit="bpm" v={d.rhr} base={d.rhrBase} better="lower" color="var(--bad)" values={last14.map((r) => r.rhr ?? null)} />
        <Metric label="อัตราหายใจ" unit="/นาที" v={d.resp} base={d.respBase} better="lower" color="var(--strain)" values={last14.map((r) => r.resp ?? null)} dec />
        {last14.some((r) => r.spo2 != null) || !last14.some((r) => r.wristTemp != null) ? (
          <Metric label="SpO₂" unit="%" v={d.spo2} color="var(--sleep)" values={last14.map((r) => r.spo2 ?? null)} />
        ) : (
          <Metric label="อุณหภูมิข้อมือ" unit="°C" v={d.wristTemp} color="var(--warn)" values={last14.map((r) => r.wristTemp ?? null)} dec />
        )}
      </div>

      <Card title="Strain วันนี้" right={<span className="muted small">สเกล 0–21</span>}>
        <div className="gauge-wrap">
          <Gauge value={d.strain} max={21} band={target} color="var(--strain)" size={224} ticks={[0, 21]} label={`Strain ${fmt1(d.strain)} จาก 21`}>
            <div className="gauge-num">{fmt1(d.strain)}</div>
            <div className="hero-label">{strainLabel(d.strain)}</div>
          </Gauge>
        </div>
        {target && <p className="muted small center">เส้นบางด้านนอก = ช่วง Strain ที่เหมาะกับ Recovery วันนี้ ({target[0]}–{target[1]})</p>}
        {d.zoneMin ? (
          <div className="zones">
            {d.zoneMin.map((m, i) => (
              <div className="zone-row" key={i}>
                <span className="zone-name">{ZONE_NAMES[i]}</span>
                <div className="zone-track"><div className="zone-fill" style={{ width: `${Math.min(100, (m / Math.max(30, ...d.zoneMin!)) * 100)}%`, opacity: 0.4 + i * 0.15 }} /></div>
                <span className="zone-min">{m} นาที</span>
              </div>
            ))}
            <p className="muted small">โซนคิดจาก % ของชีพจรสูงสุด: 50–60, 60–70, 70–80, 80–90, 90%+</p>
          </div>
        ) : (
          <p className="muted small">ไม่มีข้อมูลชีพจรรายนาทีของวันนี้ จึงประมาณ Strain จากพลังงานที่เผาผลาญและนาทีออกกำลัง</p>
        )}
        <div className="mini-stats">
          <div><span>ก้าว</span><b>{fmt0(d.steps)}</b></div>
          <div><span>kcal</span><b>{fmt0(d.kcal)}</b></div>
          <div><span>ออกกำลัง</span><b>{fmt0(d.exMin)}<small> นาที</small></b></div>
          <div><span>ชีพจรสูงสุด</span><b>{fmt0(d.hrMax)}</b></div>
        </div>
      </Card>

      <Card title="การนอนเมื่อคืน" right={<button className="link" onClick={goSleep}>รายละเอียด ›</button>}>
        <div className="mini-stats three">
          <div><span>หลับจริง</span><b>{hm(d.sleep)}</b></div>
          <div><span>เข้านอน</span><b>{clock(d.sleepStart)}</b></div>
          <div><span>ตื่น</span><b>{clock(d.sleepEnd)}</b></div>
        </div>
        <StageBar d={d} />
      </Card>
    </div>
  );
}

function Metric({ label, unit, v, base, better, color, values, dec }: { label: string; unit: string; v: number | undefined | null; base?: number | null; better?: 'higher' | 'lower'; color: string; values: (number | null)[]; dec?: boolean }) {
  const f = dec ? fmt1 : fmt0;
  let cls = 'muted';
  let txt = base != null ? `ปกติ ${f(base)}` : '14 วัน';
  if (v != null && base != null && better) {
    const diff = v - base;
    if (Math.abs(diff) / Math.max(1e-6, base) >= 0.03) {
      const good = better === 'higher' ? diff > 0 : diff < 0;
      cls = good ? 'good' : 'bad';
      txt = `${diff > 0 ? '↑' : '↓'} ${f(Math.abs(diff))} จากปกติ`;
    }
  }
  return (
    <div className="metric">
      <div className="metric-label">{label}</div>
      <div className="metric-value">{f(v)}<small>{unit}</small></div>
      <div className={`metric-delta ${cls}`}>{txt}</div>
      <Spark values={values} color={color} base={base} />
    </div>
  );
}

function Chevron({ dir }: { dir: 'l' | 'r' }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={dir === 'l' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} />
    </svg>
  );
}

export const STAGE_COLORS = { deep: '#338ced', rem: '#e76624', core: '#00a888' };

export function StageBar({ d }: { d: DayScore }) {
  if (d.sleep == null || d.deep == null || d.rem == null) return null;
  const core = d.core ?? Math.max(0, d.sleep - d.deep - d.rem);
  const total = d.deep + d.rem + core;
  const seg = (v: number) => `${(v / total) * 100}%`;
  return (
    <>
      <div className="stage-bar">
        <div style={{ width: seg(d.deep), background: STAGE_COLORS.deep }} />
        <div style={{ width: seg(d.rem), background: STAGE_COLORS.rem }} />
        <div style={{ width: seg(core), background: STAGE_COLORS.core }} />
      </div>
      <Legend
        items={[
          { label: `หลับลึก ${hm(d.deep)}`, color: STAGE_COLORS.deep },
          { label: `REM ${hm(d.rem)}`, color: STAGE_COLORS.rem },
          { label: `หลับตื้น ${hm(core)}`, color: STAGE_COLORS.core },
        ]}
      />
    </>
  );
}
