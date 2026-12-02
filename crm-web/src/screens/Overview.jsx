// ภาพรวม CRM — ตามแบบ: ตัวเลข 5 ช่อง · กราฟแต้มที่แจกรายสัปดาห์ · 10 อันดับยอดใช้จ่าย · ควรติดต่อสัปดาห์นี้ · สมาชิกตามกลุ่ม
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Cols, Col, Alert, Empty, Spinner, Table, useLoad, go, fmt, baht, num } from '../ui';

const RANGES = [[1, 'วันนี้'], [7, '7 วัน'], [30, '30 วัน'], [90, '90 วัน'], [365, '365 วัน']];
const FKIND = { birthday: 'วันเกิด', anniversary: 'วันครบรอบ', inactive: 'หายไปนาน', expiring: 'สิทธิ์ใกล้หมด', tier: 'ระดับใกล้หมด' };
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const dm = (s) => { const p = String(s || '').split('-').map(Number); const [m, d] = p.length === 3 ? [p[1], p[2]] : p; return `${d} ${MONTHS[m - 1] || ''}`; };

export default function OverviewScreen() {
  const [days, setDays] = useState(30);
  const d = useLoad(() => api.dashboard(days), [days]);
  const f = useLoad(() => api.followups(), []);
  const rule = useLoad(() => api.rule(), []);
  const x = d.data;
  if (d.loading && !x) return <Spinner />;
  if (!x) return <Alert>{d.error}</Alert>;
  const avg = x.earn_count ? num(x.earn_amount) / x.earn_count : 0;
  const weekly = x.weekly || []; const max = Math.max(1, ...weekly.map((w) => w.points));
  const other = Math.max(0, x.members - num(x.gender_female) - num(x.gender_male));
  const span = days === 1 ? 'วันนี้' : `${fmt(days)} วัน`;
  const stats = [
    ['สมาชิกทั้งหมด', fmt(x.members), `ใหม่ ${fmt(x.new_members)} คน`],
    ['จำนวนบิลที่ให้แต้ม', fmt(x.earn_count), span],
    ['ยอดใช้จ่ายเฉลี่ย', fmt(avg), 'บาท / บิล'],
    ['แต้มที่แจก', fmt(x.points_given), rule.data ? `${fmt(rule.data.baht_per_unit)} บาท = ${fmt(rule.data.points_per_unit)} แต้ม` : span],
    ['แต้มที่ถูกใช้', fmt(x.points_redeemed), `แลก ${fmt(x.redeem_count)} ครั้ง`],
  ];
  return (
    <>
      <div className="chips">
        {RANGES.map(([k, l]) => <button key={k} type="button" className={`chip${days === k ? ' on' : ''}`} onClick={() => setDays(k)}>{l}</button>)}
      </div>
      <Alert>{d.error}</Alert>
      <div className="stats stats-5">{stats.map(([l, v, u]) => <div key={l} className="stat"><small>{l}</small><b>{v}</b><em>{u}</em></div>)}</div>
      <Cols>
        <Col grow={1.7}>
          <Card title="แต้มที่แจกรายสัปดาห์">
            <div className="bars" role="img" aria-label={`แต้มที่แจก 4 สัปดาห์ล่าสุด: ${weekly.map((w) => w.points).join(', ')}`}>
              {weekly.map((w, i) => (
                <div key={w.week_start} className="bar-col">
                  <span className="bar-val">{fmt(w.points)}</span>
                  <div className={`bar${i === weekly.length - 1 ? ' now' : ''}`} style={{ height: `${Math.max(2, Math.round((w.points / max) * 100))}%` }} />
                  <span className="bar-label">{i === weekly.length - 1 ? '7 วันล่าสุด' : `เริ่ม ${dm(w.week_start)}`}</span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="10 อันดับยอดใช้จ่ายสูงสุด">
            <Table empty="ยังไม่มีสมาชิก" rows={x.top_spenders} columns={[
              ['full_name', 'ชื่อสมาชิก', (m) => <button type="button" className="link" onClick={() => go(`/m/${m.id}`)}>{m.full_name}</button>],
              ['tier_name', 'ระดับ'], ['crm_total_spend', 'ยอดใช้จ่ายสะสม', (m) => baht(m.crm_total_spend)],
            ]} />
          </Card>
        </Col>
        <Col>
          <Card title="ควรติดต่อสัปดาห์นี้" right={<Btn kind="ghost" small onClick={() => go('/followup')}>ดูทั้งหมด</Btn>}>
            {f.loading ? <Spinner /> : f.error ? <Alert>{f.error}</Alert> : f.data.length === 0 ? <Empty>ยังไม่มีลูกค้าที่ต้องติดต่อ</Empty> : (
              <ul className="rows">
                {f.data.slice(0, 5).map((r, i) => (
                  <li key={`${r.kind}${r.customer_id}${i}`} className="row row-click" onClick={() => go(`/m/${r.customer_id}`)}>
                    <div className="row-main"><b>{r.full_name}</b><span>{r.kind === 'inactive' ? `ไม่ได้มา ${fmt(r.detail)} วัน` : `${FKIND[r.kind]} ${dm(r.at)}${r.detail ? ` · ${r.detail}` : ''}`}</span></div>
                    <div className={`row-pts ${r.kind === 'inactive' ? 'minus' : ''}`}>{FKIND[r.kind]}</div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="สมาชิกตามกลุ่ม">
            <dl className="kv">
              <div><dt>หญิง / ชาย / ไม่ระบุ</dt><dd>{fmt(x.gender_female)} / {fmt(x.gender_male)} / {fmt(other)}</dd></div>
              <div><dt>รับทราบประกาศ PDPA</dt><dd>{fmt(x.terms_ok)} จาก {fmt(x.members)}</dd></div>
              <div><dt>เชื่อม LINE แล้ว</dt><dd>{fmt(x.line_linked)} จาก {fmt(x.members)}</dd></div>
              <div><dt>ยินยอมรับข่าวสาร</dt><dd>{fmt(x.marketing_ok)} จาก {fmt(x.members)}</dd></div>
              <div className="span-2"><dt>{x.tiers.map((t) => t.name_th).join(' / ')}</dt><dd>{x.tiers.map((t) => fmt(t.members)).join(' / ')}</dd></div>
              <div className="span-2"><dt>แต้มคงค้างทั้งระบบ</dt><dd>{fmt(x.points_outstanding)} แต้ม</dd></div>
            </dl>
          </Card>
        </Col>
      </Cols>
    </>
  );
}
