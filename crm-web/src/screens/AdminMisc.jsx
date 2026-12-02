// ติดตามลูกค้า / รายงาน CRM / ประวัติการใช้งาน / หน้าเมนูที่ยังไม่เปิดใช้
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Cols, Col, Alert, Empty, Spinner, Badge, Table, useLoad, go, fmt, fmtDateTime, fmtPhone, downloadCsv } from '../ui';

// ── ตารางรายงาน 1 ชุด (ใช้ซ้ำในหน้า PDPA และ แต้มและระดับ) ──
const RANGES = [[7, '7 วัน'], [30, '30 วัน'], [90, '90 วัน'], [365, '365 วัน']];
export function ReportView({ k, title }) {
  const [days, setDays] = useState(30);
  const r = useLoad(() => api.report(k, days), [k, days]);
  const d = r.data;
  return (
    <Card title={title || (d && d.title) || 'รายงาน'} className="report-card"
      right={d && d.rows.length > 0 && <Btn kind="ghost" small onClick={() => downloadCsv(`${d.title}.csv`, d.columns, d.rows)}>ส่งออก CSV</Btn>}>
      {d && d.ranged && <div className="chips">{RANGES.map(([n, l]) => <button key={n} type="button" className={`chip${days === n ? ' on' : ''}`} onClick={() => setDays(n)}>{l}</button>)}</div>}
      {r.loading && !d ? <Spinner /> : r.error ? <Alert>{r.error}</Alert> : <Table rows={d.rows} columns={d.columns} empty="ยังไม่มีข้อมูลในช่วงนี้" />}
    </Card>
  );
}

export function ReportsScreen() {
  const list = useLoad(() => api.reports(), []);
  const [open, setOpen] = useState('');
  return (
    <Cols>
      <Col>
        <Card title="รายงานสำเร็จรูป">
          {list.loading ? <Spinner /> : list.error ? <Alert>{list.error}</Alert> : (
            <ul className="rows">
              {list.data.map((r) => (
                <li key={r.key} className="row">
                  <div className="row-main"><b>{r.title}</b><span>{r.desc}</span></div>
                  <Btn kind={open === r.key ? 'primary' : 'ghost'} small onClick={() => setOpen(r.key)}>เปิด</Btn>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">ยอดขาย กำไร และสินค้าขายดี ดูได้ที่เมนู “สรุปรายงาน” ของเว็บหลังบ้าน · รายงานผลการส่งแจ้งเตือนจะมีเมื่อเปิดใช้การแจ้งเตือน</p>
        </Card>
      </Col>
      <Col grow={1.6}>{open ? <ReportView key={open} k={open} /> : <Card><Empty>เลือกรายงานทางซ้าย แล้วกด “เปิด”</Empty></Card>}</Col>
    </Cols>
  );
}

// ── ประวัติการใช้งาน (แอดมิน) + สิทธิ์ของแต่ละบทบาท ──
const ACTION = { 'member.status': 'ระงับ / เปิดใช้สมาชิก', 'reward.create': 'สร้างสิทธิพิเศษ', 'reward.update': 'แก้ไขสิทธิพิเศษ', 'tier.update': 'แก้เกณฑ์ระดับสมาชิก', 'tier.rewards': 'แก้สิทธิ์ที่แจกตามระดับ',
  'rule.set': 'เปลี่ยนกติกาแต้ม', 'welcome.set': 'เปลี่ยนแต้มต้อนรับ', 'package.create': 'สร้างแพ็กเกจ', 'package.update': 'แก้ไขแพ็กเกจ', 'package.open': 'เปิดแพ็กเกจให้สมาชิก',
  'member.register': 'สมัครสมาชิก', 'member.update': 'แก้ข้อมูลสมาชิก', 'points.earn': 'ให้แต้มจากยอดซื้อ', 'points.adjust': 'ปรับแต้มด้วยมือ', 'points.bonus': 'ให้แต้มพิเศษ', 'points.welcome': 'แต้มต้อนรับ',
  'points.cancel': 'ยกเลิกรายการแต้ม', 'reward.issue': 'ออกสิทธิพิเศษ', 'reward.use': 'ใช้สิทธิพิเศษ', 'reward.cancel': 'ยกเลิกสิทธิพิเศษ', 'qr.create': 'สร้าง QR', 'qr.cancel': 'ยกเลิก QR' };
const ROLE_ROWS = [
  ['ค้นหา / สมัครสมาชิก / แก้ข้อมูลสมาชิก', 1], ['ให้แต้มจากยอดซื้อ / แต้มพิเศษ / รับแต้มจากโค้ด QR', 1], ['แลกรับ ใช้ และยกเลิกสิทธิพิเศษ / เปิดแพ็กเกจ', 1], ['สร้างและยกเลิก QR Code / บันทึกเทมเพลต', 1],
  ['ดูภาพรวม CRM / รายชื่อสมาชิก / ติดตามลูกค้า', 1], ['ปุ่มปรับแต้มด้วยมือ (เพิ่ม/หัก) ในหน้าลูกค้า', 0], ['ระงับสมาชิก / นำเข้า-ส่งออกสมาชิก', 0], ['ตั้งกติกาแต้ม ระดับสมาชิก แต้มต้อนรับ', 0],
  ['สร้างและแก้ไขสิทธิพิเศษ / แพ็กเกจ', 0], ['ดูรายงาน CRM และประวัติการใช้งาน', 0],
];
export function AuditScreen() {
  const [page, setPage] = useState(1);
  const a = useLoad(() => api.audit(page), [page]);
  return (
    <Cols>
      <Col grow={1.5}>
        <Card title="ประวัติการใช้งาน">
          {a.loading && !a.data ? <Spinner /> : a.error ? <Alert>{a.error}</Alert> : (
            <>
              <Table rows={a.data} empty="ยังไม่มีรายการ" columns={[
                ['created_at', 'เวลา', (x) => fmtDateTime(x.created_at)], ['by_name', 'โดย'],
                ['action', 'ทำอะไร', (x) => ACTION[x.action] || x.action],
                ['detail', 'รายละเอียด', (x) => <span className="mono small">{x.detail ? JSON.stringify(x.detail).slice(0, 120) : '—'}</span>],
              ]} />
              <div className="pager">
                <span className="hint">หน้า {fmt(page)}</span>
                <Btn kind="ghost" small disabled={page <= 1} onClick={() => setPage(page - 1)}>‹ ใหม่กว่า</Btn>
                <Btn kind="ghost" small disabled={a.data.length < 50} onClick={() => setPage(page + 1)}>เก่ากว่า ›</Btn>
              </div>
            </>
          )}
          <p className="hint">ประวัติแต้มของสมาชิกแต่ละคน (ใครให้ ใครหัก เมื่อไร) ดูได้ที่หน้าลูกค้า → ประวัติการสะสมแต้ม</p>
        </Card>
      </Col>
      <Col>
        <Card title="สิทธิ์ตามบทบาท (ตามที่หน้าจอเปิดให้)">
          <Table rows={ROLE_ROWS.map(([what, staff]) => ({ what, staff }))} columns={[['what', 'สิทธิ์'], ['admin', 'แอดมิน', () => <Badge tone="green">ได้</Badge>], ['staff', 'พนักงาน', (x) => <Badge tone={x.staff ? 'green' : 'red'}>{x.staff ? 'ได้' : 'ไม่ได้'}</Badge>]]} />
          <p className="hint">ระบบมี 2 บทบาทตามบัญชีของเว็บหลังบ้าน (เพิ่ม/ลบบัญชีที่เมนู “จัดการผู้ใช้”) · บัญชี Partner เข้า CRM ไม่ได้ · การตั้งสิทธิ์ละเอียดรายบทบาทยังไม่เปิดใช้</p>
        </Card>
      </Col>
    </Cols>
  );
}

// ── ติดตามลูกค้า ──
const FKIND = { birthday: ['วันเกิด', 'วันเกิดใน 7 วัน'], anniversary: ['วันครบรอบ', 'วันครบรอบเดือนนี้'], inactive: ['หายไปนาน', 'ไม่ได้มาเกิน 90 วัน'], expiring: ['สิทธิ์ใกล้หมด', 'สิทธิ์หมดอายุใน 30 วัน'], tier: ['ระดับใกล้หมด', 'ระดับหมดอายุใน 30 วัน'] };
const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const dm = (s) => { const p = String(s || '').split('-').map(Number); const [m, d] = p.length === 3 ? [p[1], p[2]] : p; return `${d} ${MONTHS[m - 1] || ''}${p.length === 3 ? ` ${p[0] + 543}` : ''}`; };
const fText = (x) => ({ birthday: `วันเกิด ${dm(x.at)}`, anniversary: `วันครบรอบ ${dm(x.at)}`, inactive: `ไม่ได้มา ${fmt(x.detail)} วัน (ครั้งล่าสุด ${dm(x.at)})`,
  expiring: `สิทธิ์ “${x.detail}” หมดอายุ ${dm(x.at)}`, tier: `ระดับ ${x.detail} หมดอายุ ${dm(x.at)}` }[x.kind]);
export function FollowupScreen() {
  const f = useLoad(() => api.followups(), []);
  const [kind, setKind] = useState('');
  const all = f.data || []; const rows = all.filter((x) => !kind || x.kind === kind);
  return (
    <>
      <div className="stats stats-5">{Object.entries(FKIND).map(([k, [, label]]) => <div key={k} className="stat"><small>{label}</small><b>{fmt(all.filter((x) => x.kind === k).length)}</b><em>คน</em></div>)}</div>
      <div className="chips">{[['', 'ทั้งหมด'], ...Object.entries(FKIND).map(([k, v]) => [k, v[0]])].map(([k, l]) => <button key={k} type="button" className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{l}</button>)}</div>
      <Card title="รายการติดตาม">
        {f.loading && !f.data ? <Spinner /> : f.error ? <Alert>{f.error}</Alert> : rows.length === 0 ? <Empty>ไม่มีลูกค้าที่ต้องติดตามในกลุ่มนี้</Empty> : (
          <ul className="rows">
            {rows.map((x, i) => (
              <li key={`${x.kind}${x.customer_id}${i}`} className="row">
                <div className="row-main"><b>{x.full_name} <Badge tone="gold">{x.tier_name || '—'}</Badge>{!x.marketing_consent && <Badge tone="gray">ไม่รับข่าวสาร</Badge>}</b>
                  <span>{fText(x)} · {fmtPhone(x.phone)} · {x.member_code}</span></div>
                <div className="row-actions"><Badge tone={x.kind === 'inactive' ? 'red' : 'green'}>{FKIND[x.kind][0]}</Badge>
                  <a className="btn btn-ghost btn-sm" href={`tel:${x.phone}`}>โทร</a><Btn kind="ghost" small onClick={() => go(`/m/${x.customer_id}`)}>เปิดหน้าลูกค้า</Btn></div>
              </li>
            ))}
          </ul>
        )}
        <p className="hint">ลูกค้าที่ “ไม่รับข่าวสาร” ติดต่อเรื่องบริการได้ แต่ห้ามส่งโปรโมชัน · การส่ง LINE / SMS จากหน้านี้ และการกด “ติดตามแล้ว” ยังไม่เปิดใช้</p>
      </Card>
    </>
  );
}

// ── เมนูที่ยังไม่เปิดใช้: บอกว่าจะทำอะไรได้ และต้องเตรียมอะไรก่อน (ไม่มีข้อมูลตัวอย่าง ไม่มีปุ่มที่กดแล้วไม่ทำงาน) ──
const CLOSED = {
  notify: { title: 'การแจ้งเตือน', what: ['แจ้งเตือนอัตโนมัติ: ได้รับแต้ม / แลกสิทธิ์สำเร็จ / สุขสันต์วันเกิด / วันครบรอบ / แต้ม-แพ็กเกจใกล้หมดอายุ / ไม่ได้มาเกิน 90 วัน', 'ส่งข้อความถึงกลุ่มลูกค้า (เฉพาะคนที่ยินยอมรับข่าวสาร)'],
    need: ['บัญชี LINE Official Account + เปิด Messaging API และให้ลูกค้าผูก LINE กับสมาชิก (ต้องมีเว็บสมาชิก / LINE Login ก่อน)', 'หรือเครดิต SMS (ThaiBulkSMS) สำหรับส่งทางเบอร์โทร — มีค่าใช้จ่ายต่อข้อความ', 'ข้อความแต่ละแบบ ที่พี่อนุมัติแล้ว'], now: 'ระหว่างนี้ใช้เมนู ลูกค้าหน้าร้าน → ติดตามลูกค้า เพื่อดูรายชื่อแล้วโทรหรือทักเองได้' },
  promos: { title: 'โปรโมชัน', what: ['ส่วนลดทั้งบิลตามระดับสมาชิก / เดือนเกิด', 'โปรโมชันอัตโนมัติ เช่น แต้ม x2 วันเกิด, ซื้อครบยอดรับคูปอง'],
    need: ['ต่อกับหน้า “บันทึกขาย” ของเว็บหลังบ้าน ให้เลือกสมาชิกในบิลและคิดส่วนลด/แต้มอัตโนมัติ (ตอนนี้ให้แต้มแยกที่หน้าลูกค้า)', 'กติกาส่วนลดที่พี่กำหนด (เพดานส่วนลด เงื่อนไขยอดขั้นต่ำ)'], now: 'ระหว่างนี้ทำส่วนลดเป็น “สิทธิพิเศษ” แบบคูปอง แล้วให้พนักงานกดใช้สิทธิ์ตอนขายได้' },
  ai: { title: 'ผู้ช่วย AI', what: ['ถามข้อมูลลูกค้าและแต้มเป็นภาษาไทย เช่น “ใครไม่ได้มาเกิน 50 วัน”'], need: ['บริการ AI ภายนอก (มีค่าใช้จ่ายตามจำนวนคำถาม) และการตัดสินใจเรื่องการส่งข้อมูลลูกค้าออกนอกระบบ (PDPA)'], now: 'ระหว่างนี้ใช้ รายงานสำเร็จรูป และ ติดตามลูกค้า แทน' },
  integrations: { title: 'การเชื่อมต่อ', what: ['LINE Official Account / LINE Login', 'SMS และอีเมล', 'Shopee / Lazada / TikTok Shop / LINE MyShop (ดึงออเดอร์มาให้แต้มอัตโนมัติ)', 'Anakyn Games (กระเป๋าแต้มเดียวกัน)'],
    need: ['บัญชีและคีย์ของแต่ละบริการ — พี่ต้องเป็นคนสมัครและกรอกคีย์เอง', 'แต่ละบริการต้องทำระบบเชื่อมแยกกัน'], now: 'ที่เชื่อมแล้วตอนนี้: ระบบร้าน Anakyn (CRM ใช้ฐานข้อมูลและบัญชีผู้ใช้ชุดเดียวกับเว็บหลังบ้าน)' },
  memberapp: { title: 'เว็บสมาชิก', what: ['ปรับโลโก้ แบนเนอร์ สี และส่วนที่แสดงในเว็บที่ลูกค้าใช้ดูแต้ม / แลกสิทธิ์เอง'], need: ['ต้องทำเว็บสมาชิกฝั่งลูกค้า + LINE Login ก่อน (ยังไม่ได้เริ่ม)'], now: 'ตอนนี้ลูกค้าดูแต้มได้ผ่านพนักงานที่หน้าร้าน' },
  shop: { title: 'ตั้งค่าร้าน', what: ['ข้อมูลร้าน สาขา เครื่องพิมพ์และเทมเพลตใบเสร็จ ช่องทางชำระเงิน ในหน้าเดียวกับ CRM'], need: ['ต้องตกลงก่อนว่าจะย้ายการตั้งค่าของเว็บหลังบ้านร้านมาไว้ที่นี่ หรือใช้ที่เดิมที่เดียว'], now: 'ตอนนี้ข้อมูลร้านและหน้าตาใบเสร็จตั้งอยู่ในเว็บหลังบ้านร้าน (ปุ่ม “เว็บร้าน” ที่หัวเว็บ) · บัญชีผู้ใช้จัดการที่เมนู “จัดการผู้ใช้” ของเว็บร้าน' },
  commission: { title: 'คอมมิชชัน', what: ['ชุดคอมมิชชันของพนักงานขายจากยอดขายและการเปิดแพ็กเกจ + สรุปยอดรายเดือน'], need: ['ต้องรู้ว่าบิลไหนใครขาย (ผูกพนักงานขายกับบิลในหน้า “บันทึกขาย”)', 'อัตราและเงื่อนไขคอมมิชชันที่พี่กำหนด'], now: 'คอมมิชชันของ Partner ยังใช้ระบบเดิมในเว็บหลังบ้านตามปกติ' },
};
export function ClosedScreen({ k }) {
  const c = CLOSED[k];
  return (
    <Card title={c.title} className="closed-card" right={<Badge tone="gray">ยังไม่เปิดใช้</Badge>}>
      <Cols>
        <Col><b>เมื่อเปิดใช้จะทำอะไรได้</b><ul className="plain">{c.what.map((t) => <li key={t}>{t}</li>)}</ul></Col>
        <Col><b>ต้องเตรียมอะไรก่อน</b><ul className="plain">{c.need.map((t) => <li key={t}>{t}</li>)}</ul></Col>
      </Cols>
      <Alert kind="info">{c.now}</Alert>
    </Card>
  );
}
