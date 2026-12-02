// ภาพรวม CRM — ตัวเลขสรุปตามช่วงวัน
import { useState } from 'react';
import { api } from '../api';
import { Card, Alert, Empty, Spinner, Badge, useLoad, go, fmt, baht } from '../ui';

const RANGES = [[1, 'วันนี้'], [7, '7 วัน'], [30, '30 วัน'], [90, '90 วัน'], [365, '365 วัน']];

export default function OverviewScreen() {
  const [days, setDays] = useState(30);
  const d = useLoad(() => api.dashboard(days), [days]);
  const x = d.data;
  return (
    <div className="page">
      <h1 className="page-title">ภาพรวม CRM</h1>
      <div className="chips">
        {RANGES.map(([k, l]) => <button key={k} type="button" className={`chip${days === k ? ' on' : ''}`} onClick={() => setDays(k)}>{l}</button>)}
      </div>
      <Alert>{d.error}</Alert>
      {d.loading && !x ? <Spinner /> : x && (
        <>
          <div className="stats stats-4">
            {[['สมาชิกทั้งหมด', fmt(x.members), 'คน'], ['สมาชิกใหม่', fmt(x.new_members), `คน ใน ${days} วัน`],
              ['แต้มที่ให้', fmt(x.points_given), `แต้ม ใน ${days} วัน`], ['แต้มที่ถูกใช้แลก', fmt(x.points_redeemed), `แต้ม ใน ${days} วัน`],
              ['จำนวนครั้งที่สะสมแต้ม', fmt(x.earn_count), `ครั้ง ใน ${days} วัน`], ['แต้มคงค้างทั้งระบบ', fmt(x.points_outstanding), 'แต้ม'],
              ['ยินยอมรับข่าวสาร', fmt(x.marketing_ok), 'คน'], ['เชื่อม LINE แล้ว', fmt(x.line_linked), 'คน'],
            ].map(([l, v, u]) => <div key={l} className="stat"><small>{l}</small><b>{v}</b><em>{u}</em></div>)}
          </div>
          <div className="two-col">
            <Card title="สมาชิกตามระดับ">
              <ul className="rows">{x.tiers.map((t) => <li key={t.level} className="row"><div className="row-main"><b>{t.name_th}</b></div><div className="row-pts">{fmt(t.members)} คน</div></li>)}</ul>
            </Card>
            <Card title="10 อันดับยอดใช้จ่ายสูงสุด">
              {x.top_spenders.length === 0 ? <Empty>ยังไม่มีสมาชิก</Empty> : (
                <ul className="rows">{x.top_spenders.map((m, i) => (
                  <li key={m.id} className="row row-click" onClick={() => go(`/m/${m.id}`)}>
                    <div className="row-main"><b>{i + 1}. {m.full_name} <Badge tone="gold">{m.tier_name || '—'}</Badge></b></div>
                    <div className="row-pts">{baht(m.crm_total_spend)}</div>
                  </li>))}</ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
