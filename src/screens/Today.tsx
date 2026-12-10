import { Card, Legend, Ring, Stat } from '../components/ui';
import { clock, fmt0, fmt1, hm, longDate, strainLabel, ZONE_ICON, ZONE_LABEL, zoneColor } from '../lib/format';
import { MIN_BASE } from '../lib/score';
import type { DayScore } from '../lib/types';

const ZONE_NAMES = ['โซน 1', 'โซน 2', 'โซน 3', 'โซน 4', 'โซน 5'];

function coach(d: DayScore): string {
  if (d.recovery == null) return `กำลังเรียนรู้ค่าปกติของคุณ (มีข้อมูล HRV ย้อนหลัง ${d.baseDays}/${MIN_BASE} วัน) ใส่นาฬิกานอนต่ออีกไม่กี่คืนก็จะเริ่มคำนวณ Recovery ได้`;
  if (d.zone === 'green') return 'ร่างกายพร้อมรับภาระหนัก วันนี้เหมาะกับการซ้อมหนักหรือเพิ่มความเข้มข้น';
  if (d.zone === 'yellow') return 'ร่างกายฟื้นตัวปานกลาง ออกกำลังได้ตามปกติ แต่ไม่ควรหนักกว่าที่เคยทำ';
  return 'ร่างกายยังฟื้นตัวไม่ดี ควรเน้นพัก เดินเบาๆ หรือยืดเหยียด และเข้านอนเร็วขึ้นคืนนี้';
}

export function Today({ d, prev, next, onPrev, onNext, goSleep }: { d: DayScore; prev: boolean; next: boolean; onPrev: () => void; onNext: () => void; goSleep: () => void }) {
  const zc = zoneColor(d.zone);
  const target = d.target;
  const strainPct = (v: number) => `${(v / 21) * 100}%`;
  return (
    <div className="screen">
      <div className="day-nav">
        <button className="icon-btn" onClick={onPrev} disabled={!prev} aria-label="วันก่อนหน้า">‹</button>
        <div className="day-title">{longDate(d.date)}</div>
        <button className="icon-btn" onClick={onNext} disabled={!next} aria-label="วันถัดไป">›</button>
      </div>

      <div className="rings">
        <Ring label="การนอน" value={d.sleepPerf} max={100} color="var(--sleep)" display={fmt0(d.sleepPerf)} unit="%" onClick={goSleep} />
        <Ring label="Recovery" value={d.recovery} max={100} color={zc} display={fmt0(d.recovery)} unit="%" size={128} />
        <Ring label="Strain" value={d.strain} max={21} color="var(--strain)" display={fmt1(d.strain)} />
      </div>

      <Card>
        <div className="coach">
          {d.zone && (
            <div className="zone-pill" style={{ color: zc }}>
              {ZONE_ICON[d.zone]} {ZONE_LABEL[d.zone]}
            </div>
          )}
          <p>{coach(d)}</p>
          {target && (
            <p className="muted">
              Strain ที่แนะนำวันนี้ <b className="fg">{target[0]}–{target[1]}</b> · ควรนอนคืนนี้ <b className="fg">{hm(d.sleepNeed)}</b> ชม.
            </p>
          )}
          {d.flags.length > 0 && (
            <div className="flags">
              {d.flags.map((f) => (
                <div key={f} className="flag">▲ {f}</div>
              ))}
              {d.flags.length >= 2 && <div className="muted small">สัญญาณหลายอย่างผิดปกติพร้อมกัน อาจกำลังเริ่มป่วยหรือพักไม่พอ</div>}
            </div>
          )}
        </div>
      </Card>

      <Card title="Recovery" right={<span className="muted small">เทียบค่าเฉลี่ย 30 วันก่อนหน้า</span>}>
        <div className="stats">
          <Stat label="HRV" value={fmt0(d.hrv)} unit="ms" better="higher" base={{ value: d.hrvBase, text: `ปกติ ${fmt0(d.hrvBase)}` }} />
          <Stat label="ชีพจรขณะพัก" value={fmt0(d.rhr)} unit="bpm" better="lower" base={{ value: d.rhrBase, text: `ปกติ ${fmt0(d.rhrBase)}` }} />
          <Stat label="อัตราหายใจ" value={fmt1(d.resp)} unit="/นาที" better="lower" base={{ value: d.respBase, text: `ปกติ ${fmt1(d.respBase)}` }} />
          <Stat label="SpO₂" value={fmt0(d.spo2)} unit="%" />
        </div>
      </Card>

      <Card title="Strain" right={<span className="muted small">{strainLabel(d.strain)}</span>}>
        <div className="strain-bar" aria-label={`Strain ${fmt1(d.strain)} จาก 21`}>
          {target && <div className="strain-target" style={{ left: strainPct(target[0]), width: strainPct(target[1] - target[0]) }} />}
          {d.strain != null && <div className="strain-fill" style={{ width: strainPct(d.strain) }} />}
        </div>
        <div className="strain-scale">{[0, 10, 14, 18, 21].map((v) => <span key={v} style={{ left: strainPct(v) }}>{v}</span>)}</div>
        {target && <p className="muted small">แถบจาง = ช่วง Strain ที่เหมาะกับ Recovery วันนี้</p>}
        {d.zoneMin ? (
          <div className="zones">
            {d.zoneMin.map((m, i) => (
              <div className="zone-row" key={i}>
                <span className="zone-name">{ZONE_NAMES[i]}</span>
                <div className="zone-track"><div className="zone-fill" style={{ width: `${Math.min(100, (m / Math.max(30, ...d.zoneMin!)) * 100)}%`, opacity: 0.45 + i * 0.13 }} /></div>
                <span className="zone-min">{m} นาที</span>
              </div>
            ))}
            <p className="muted small">โซนคิดจาก % ของชีพจรสูงสุด: 50–60, 60–70, 70–80, 80–90, 90%+</p>
          </div>
        ) : (
          <p className="muted small">ไม่มีข้อมูลชีพจรรายนาทีของวันนี้ จึงประมาณ Strain จากพลังงานที่เผาผลาญและนาทีออกกำลัง</p>
        )}
        <div className="stats">
          <Stat label="ก้าว" value={fmt0(d.steps)} />
          <Stat label="พลังงานเคลื่อนไหว" value={fmt0(d.kcal)} unit="kcal" />
          <Stat label="ออกกำลัง" value={fmt0(d.exMin)} unit="นาที" />
          <Stat label="ชีพจรสูงสุด" value={fmt0(d.hrMax)} unit="bpm" />
        </div>
      </Card>

      <Card title="การนอนเมื่อคืน" right={<button className="link" onClick={goSleep}>ดูรายละเอียด ›</button>}>
        <div className="stats">
          <Stat label="หลับจริง" value={hm(d.sleep)} unit="ชม." note={`ต้องการ ${hm(d.sleepNeed)}`} />
          <Stat label="เข้านอน – ตื่น" value={`${clock(d.sleepStart)}–${clock(d.sleepEnd)}`} />
        </div>
        <StageBar d={d} />
      </Card>
    </div>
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
