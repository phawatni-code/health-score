import { useState } from 'react';
import { Card, Chart, dayLabel, Legend } from '../components/ui';
import { fmt0, fmt1, hm, strainLabel, zoneColor } from '../lib/format';
import { avg } from '../lib/score';
import type { DayScore } from '../lib/types';

const PERIODS = [7, 30, 90] as const;

export function Trends({ history, onOpen }: { history: DayScore[]; onOpen: (date: string) => void }) {
  const [days, setDays] = useState<(typeof PERIODS)[number]>(30);
  const rows = history.slice(-days);
  const prevRows = history.slice(-days * 2, -days);
  const dates = rows.map((r) => r.date);
  const delta = (k: keyof DayScore) => {
    const a = avg(rows, k);
    const b = avg(prevRows, k);
    return a != null && b != null ? a - b : null;
  };
  const dRec = delta('recovery');
  const dHrv = delta('hrv');
  const dRhr = delta('rhr');
  const dSleep = delta('sleep');
  const sign = (v: number | null, f: (x: number) => string) => (v == null ? '' : `${v > 0 ? '+' : v < 0 ? '−' : '±'}${f(Math.abs(v))}`);
  const greens = rows.filter((r) => r.zone === 'green').length;
  const reds = rows.filter((r) => r.zone === 'red').length;

  return (
    <div className="screen">
      <h2 className="screen-title">แนวโน้ม</h2>
      <div className="seg" role="tablist">
        {PERIODS.map((p) => (
          <button key={p} role="tab" aria-selected={days === p} className={days === p ? 'on' : ''} onClick={() => setDays(p)}>
            {p} วัน
          </button>
        ))}
      </div>

      <Card title="สรุปช่วงนี้" right={<span className="muted small">เทียบ {days} วันก่อนหน้า</span>}>
        <div className="summary-grid">
          <div><span className="muted small">Recovery เฉลี่ย</span><b>{fmt0(avg(rows, 'recovery'))}%</b><span className="muted small">{sign(dRec, (x) => fmt0(x))}</span></div>
          <div><span className="muted small">HRV เฉลี่ย</span><b>{fmt0(avg(rows, 'hrv'))} ms</b><span className="muted small">{sign(dHrv, (x) => fmt1(x))}</span></div>
          <div><span className="muted small">ชีพจรพักเฉลี่ย</span><b>{fmt0(avg(rows, 'rhr'))} bpm</b><span className="muted small">{sign(dRhr, (x) => fmt1(x))}</span></div>
          <div><span className="muted small">นอนเฉลี่ย</span><b>{hm(avg(rows, 'sleep'))} ชม.</b><span className="muted small">{sign(dSleep, (x) => hm(x))}</span></div>
        </div>
        <p className="muted small">วันเขียว {greens} วัน · วันแดง {reds} วัน จาก {rows.length} วัน</p>
      </Card>

      <Card title="Recovery">
        <Legend items={[{ label: 'เขียว 67–100', color: 'var(--good)' }, { label: 'เหลือง 34–66', color: 'var(--warn)' }, { label: 'แดง 0–33', color: 'var(--bad)' }]} />
        <Chart
          dates={dates}
          onOpen={(i) => onOpen(dates[i])}
          ariaLabel="กราฟแท่ง Recovery รายวัน แยกสีตามโซน"
          yMin={0}
          yMax={100}
          yFormat={(v) => `${v}%`}
          barColors={rows.map((r) => zoneColor(r.zone))}
          series={[{ key: 'rec', label: 'Recovery', color: 'var(--good)', kind: 'bar', values: rows.map((r) => r.recovery) }]}
        />
      </Card>

      <Card title="HRV">
        <Legend items={[{ label: 'HRV (ms)', color: 'var(--good)' }, { label: 'ค่าปกติ 30 วัน', color: 'var(--muted)', dash: true }]} />
        <Chart
          dates={dates}
          onOpen={(i) => onOpen(dates[i])}
          ariaLabel="กราฟเส้น HRV เทียบค่าปกติ"
          valueFormat={(v) => (v == null ? '—' : `${fmt1(v)} ms`)}
          series={[
            { key: 'base', label: 'ค่าปกติ', color: 'var(--muted)', kind: 'line', dash: true, values: rows.map((r) => r.hrvBase) },
            { key: 'hrv', label: 'HRV', color: 'var(--good)', kind: 'line', area: true, values: rows.map((r) => r.hrv ?? null) },
          ]}
        />
      </Card>

      <Card title="ชีพจรขณะพัก">
        <Legend items={[{ label: 'ชีพจรขณะพัก (bpm)', color: 'var(--bad)' }, { label: 'ค่าปกติ 30 วัน', color: 'var(--muted)', dash: true }]} />
        <Chart
          dates={dates}
          onOpen={(i) => onOpen(dates[i])}
          ariaLabel="กราฟเส้นชีพจรขณะพักเทียบค่าปกติ"
          valueFormat={(v) => (v == null ? '—' : `${fmt1(v)} bpm`)}
          series={[
            { key: 'base', label: 'ค่าปกติ', color: 'var(--muted)', kind: 'line', dash: true, values: rows.map((r) => r.rhrBase) },
            { key: 'rhr', label: 'ชีพจรพัก', color: 'var(--bad)', kind: 'line', area: true, values: rows.map((r) => r.rhr ?? null) },
          ]}
        />
      </Card>

      <Card title="Strain">
        <Chart
          dates={dates}
          onOpen={(i) => onOpen(dates[i])}
          ariaLabel="กราฟแท่ง Strain รายวัน สเกล 0 ถึง 21"
          yMin={0}
          yMax={21}
          valueFormat={(v) => fmt1(v)}
          series={[{ key: 'strain', label: 'Strain', color: 'var(--strain)', kind: 'bar', values: rows.map((r) => r.strain) }]}
        />
      </Card>

      <Card title="การนอน">
        <Legend items={[{ label: 'นอนได้ (%)', color: 'var(--sleep)' }]} />
        <Chart
          dates={dates}
          onOpen={(i) => onOpen(dates[i])}
          ariaLabel="กราฟแท่งเปอร์เซ็นต์การนอนเทียบที่ต้องการ"
          yMin={0}
          yMax={100}
          yFormat={(v) => `${v}%`}
          series={[{ key: 'perf', label: 'นอนได้', color: 'var(--sleep)', kind: 'bar', values: rows.map((r) => r.sleepPerf) }]}
        />
      </Card>

      <Card title="ย้อนหลังรายวัน" right={<span className="muted small">แตะเพื่อดูวันนั้น</span>}>
        <div className="day-list">
          <div className="day-row head" aria-hidden><span>วัน</span><span>Recovery</span><span>นอน</span><span>Strain</span><span /></div>
          {[...rows].reverse().map((r) => (
            <button key={r.date} className="day-row" onClick={() => onOpen(r.date)}>
              <span className="dl-date">{dayLabel(r.date)}</span>
              <span className="dl-rec"><i style={{ background: zoneColor(r.zone) }} />{fmt0(r.recovery)}%</span>
              <span>{fmt0(r.sleepPerf)}%<small>{hm(r.sleep)}</small></span>
              <span>{fmt1(r.strain)}<small>{strainLabel(r.strain)}</small></span>
              <span className="dl-go">›</span>
            </button>
          ))}
        </div>
      </Card>
    </div>
  );
}
