import { Card, Chart, Legend, Stat } from '../components/ui';
import { clock, fmt0, hm, longDate } from '../lib/format';
import { avg } from '../lib/score';
import type { DayScore } from '../lib/types';
import { STAGE_COLORS, StageBar } from './Today';

export function Sleep({ d, history, base }: { d: DayScore; history: DayScore[]; base: number }) {
  const strainAdd = Math.max(0, d.sleepNeed - base - d.sleepDebt * 0.5);
  const last14 = history.slice(-14);
  const dates = last14.map((r) => r.date);
  const avgSleep = avg(last14, 'sleep');
  const avgNeed = avg(last14, 'sleepNeed');
  return (
    <div className="screen">
      <h2 className="screen-title">การนอน</h2>
      <p className="muted">{longDate(d.date)}</p>

      <Card title="เมื่อคืน">
        <div className="sleep-hero">
          <div>
            <div className="big" style={{ color: 'var(--sleep)' }}>{fmt0(d.sleepPerf)}<span className="big-unit">%</span></div>
            <div className="muted small">ได้นอนเทียบกับที่ร่างกายต้องการ</div>
          </div>
          <div className="sleep-times">
            <div><span className="muted small">เข้านอน</span><b>{clock(d.sleepStart)}</b></div>
            <div><span className="muted small">ตื่น</span><b>{clock(d.sleepEnd)}</b></div>
          </div>
        </div>
        <StageBar d={d} />
        <div className="stats">
          <Stat label="หลับจริง" value={hm(d.sleep)} unit="ชม." />
          <Stat label="ต้องการ" value={hm(d.sleepNeed)} unit="ชม." />
          <Stat label="ความสม่ำเสมอ" value={fmt0(d.consistency)} unit="%" note="เวลาเข้านอน/ตื่นเทียบ 4 คืนก่อน" />
          <Stat label="ประสิทธิภาพ" value={fmt0(d.efficiency)} unit="%" note="เวลาหลับ ÷ เวลาบนเตียง" />
          <Stat label="หนี้นอนสะสม" value={hm(d.sleepDebt)} unit="ชม." note="เฉลี่ยที่ขาด 3 คืนล่าสุด" />
          <Stat label="ตื่นกลางดึก" value={hm(d.awake)} unit="ชม." />
        </div>
      </Card>

      <Card title="ทำไมคืนนี้ต้องนอนเท่านี้">
        <ul className="plain">
          <li>ค่าพื้นฐานที่ตั้งไว้ <b>{hm(base)}</b> ชม. (แก้ได้ในหน้าตั้งค่า)</li>
          <li>บวกเพิ่มตาม Strain ของเมื่อวาน <b>{hm(strainAdd)}</b> ชม. (Strain เกิน 10 เพิ่มแต้มละ 3.6 นาที)</li>
          <li>บวกครึ่งหนึ่งของหนี้นอนสะสม <b>{hm(d.sleepDebt * 0.5)}</b> ชม.</li>
          <li>รวม <b>{hm(d.sleepNeed)}</b> ชม.</li>
        </ul>
      </Card>

      <Card title="14 คืนล่าสุด" right={<span className="muted small">เฉลี่ย {hm(avgSleep)} / ต้องการ {hm(avgNeed)}</span>}>
        <Legend
          items={[
            { label: 'หลับลึก', color: STAGE_COLORS.deep },
            { label: 'REM', color: STAGE_COLORS.rem },
            { label: 'หลับตื้น', color: STAGE_COLORS.core },
            { label: 'ที่ต้องการ', color: 'var(--fg)', dash: true },
          ]}
        />
        <Chart
          dates={dates}
          ariaLabel="กราฟแท่งชั่วโมงนอน 14 คืน แยกช่วงการหลับ เทียบชั่วโมงที่ต้องการ"
          yMin={0}
          yFormat={(v) => `${v}`}
          valueFormat={(v) => hm(v)}
          series={[
            { key: 'deep', label: 'หลับลึก', color: STAGE_COLORS.deep, kind: 'bar', values: last14.map((r) => r.deep ?? null) },
            { key: 'rem', label: 'REM', color: STAGE_COLORS.rem, kind: 'bar', values: last14.map((r) => r.rem ?? null) },
            { key: 'core', label: 'หลับตื้น', color: STAGE_COLORS.core, kind: 'bar', values: last14.map((r) => r.core ?? (r.deep == null ? r.sleep ?? null : null)) },
            { key: 'need', label: 'ต้องการ', color: 'var(--fg)', kind: 'line', dash: true, values: last14.map((r) => r.sleepNeed) },
          ]}
        />
      </Card>
    </div>
  );
}
