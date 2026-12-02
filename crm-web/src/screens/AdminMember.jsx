// ข้อมูลสมาชิกแบบละเอียด (หลังบ้าน CRM) — เปิดจากรายชื่อสมาชิก · ตามไฟล์ออกแบบ ui/A-back-member และ ui/D-member
// ส่วนที่ระบบยังไม่มีข้อมูล (ส่ง LINE / SMS · หมวดหมู่ยอดนิยม · การซื้อ · บริการ) วางไว้ตามแบบและบอกว่า "ยังไม่เปิดใช้"
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Cols, Col, Tabs, Alert, Empty, Spinner, Badge, Modal, useLoad, go, fmt, baht, fmtDate, fmtDateTime, fmtPhone, fmtBirth, num } from '../ui';
import { MemberHead, LedgerList, LEDGER_LABEL } from './Member';
import { ProfileForm } from './Info';
import { MemberAdminBox } from './AdminMembers';

const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const GENDER = { female: 'หญิง', male: 'ชาย', unspecified: 'ไม่ต้องการระบุ' };
const CHANNEL = { staff: 'พนักงานบันทึก', member_web: 'เว็บสมาชิก', import: 'นำเข้าข้อมูล' };
const SOON = 'ยังไม่เปิดใช้';
const TABS = [['all', 'กิจกรรมทั้งหมด'], ['points', 'แต้ม'], ['sales', 'การซื้อ'], ['rewards', 'สิทธิพิเศษ'], ['packages', 'แพ็กเกจ'], ['service', 'บริการ']];
const RED_STATUS = { issued: ['ยังไม่ใช้', 'green'], used: ['ใช้แล้ว', 'gray'], cancelled: ['ยกเลิก', 'red'], expired: ['หมดอายุ', 'gray'] };
const ACT = { issue: 'รับสิทธิ์', use: 'ใช้สิทธิ์', cancel: 'ยกเลิกสิทธิ์', open: 'เปิดแพ็กเกจ' };
const GRP = { points: 'แต้ม', rewards: 'สิทธิพิเศษ', packages: 'แพ็กเกจ' };

// กิจกรรมทั้งหมด = แต้ม + สิทธิพิเศษ + แพ็กเกจ เรียงตามเวลา (ย้อนหลังสูงสุด 200 รายการ)
function AllActivity({ id }) {
  const a = useLoad(() => api.activity(id, '', 3650), [id]);
  if (a.loading) return <Spinner />;
  if (a.error) return <Alert>{a.error}</Alert>;
  if (!a.data.length) return <Empty>ยังไม่มีกิจกรรม</Empty>;
  return (
    <ul className="rows">
      {a.data.map((x, i) => (
        <li key={i} className="row">
          <div className="row-main">
            <b>{x.grp === 'points' ? `${LEDGER_LABEL[x.action] || x.action}${x.title ? ` · ${x.title}` : ''}` : `${ACT[x.action] || x.action} · ${x.title}`}</b>
            <span>{fmtDateTime(x.at)} · {GRP[x.grp] || x.grp}{x.qty > 1 && x.qty < 999 ? ` · ${fmt(x.qty)} สิทธิ์` : ''}</span>
          </div>
          <div className={`row-pts ${x.points > 0 ? 'plus' : x.points < 0 ? 'minus' : ''}`}>{x.points === 0 ? '—' : `${x.points > 0 ? '+' : ''}${fmt(x.points)}`}</div>
        </li>
      ))}
    </ul>
  );
}

const redStatus = (r) => (r.status === 'issued' && r.expires_at && new Date(r.expires_at) <= new Date() ? 'expired' : r.status);
function Redemptions({ rows }) {
  if (!rows.length) return <Empty>ยังไม่มีสิทธิพิเศษ</Empty>;
  return (
    <ul className="rows">
      {rows.map((r) => {
        const [label, tone] = RED_STATUS[redStatus(r)] || [r.status, 'gray'];
        return (
          <li key={r.id} className="row">
            <div className="row-main"><b>{r.name_th}</b>
              <span>รับเมื่อ {fmtDate(r.issued_at)}{r.source === 'tier' ? ' · จากระดับสมาชิก' : ''}{r.qty_total > 1 && r.qty_total < 999 ? ` · ใช้ ${fmt(r.qty_used)} / ${fmt(r.qty_total)} ครั้ง` : ''}{r.expires_at ? ` · หมดอายุ ${fmtDate(r.expires_at)}` : ' · ไม่หมดอายุ'}</span></div>
            {r.points_spent > 0 && <div className="row-pts minus">−{fmt(r.points_spent)}</div>}
            <Badge tone={tone}>{label}</Badge>
          </li>
        );
      })}
    </ul>
  );
}
function Packages({ rows }) {
  if (!rows.length) return <Empty>ยังไม่เคยเปิดแพ็กเกจ</Empty>;
  return (
    <ul className="rows">
      {rows.map((k) => (
        <li key={k.id} className="row">
          <div className="row-main"><b>{k.name_th}</b><span>เปิดเมื่อ {fmtDate(k.opened_at)}{k.expires_at ? ` · หมดอายุ ${fmtDate(k.expires_at)}` : ' · ไม่หมดอายุ'}</span></div>
          <div className={`row-pts ${k.points_spent > 0 ? 'minus' : ''}`}>{k.points_spent > 0 ? `−${fmt(k.points_spent)}` : '—'}</div>
        </li>
      ))}
    </ul>
  );
}
const Soon = ({ children }) => <div className="soon-box"><Badge tone="gray">{SOON}</Badge><p className="hint">{children}</p></div>;

export default function MemberDetail({ id }) {
  const m = useLoad(() => api.member(id), [id]);
  const [tab, setTab] = useState('all');
  const [edit, setEdit] = useState(false);
  const [n, setN] = useState(0);   // เปลี่ยนเมื่อข้อมูลเปลี่ยน ให้แท็บ "กิจกรรมทั้งหมด" โหลดใหม่
  const back = <Btn kind="ghost" onClick={() => go('/members')}>กลับรายชื่อ</Btn>;
  if (m.loading && !m.data) return <Spinner label="กำลังโหลดข้อมูลสมาชิก..." />;
  if (m.error) return <><Alert>{m.error}</Alert><div className="btn-row">{back}</div></>;
  const data = m.data; const c = data.member;
  const reload = () => { m.reload(); setN((x) => x + 1); };
  const terms = data.consents.find((x) => x.kind === 'terms');
  const ann = c.anniversary_day && c.anniversary_month ? `${c.anniversary_day} ${MONTHS[c.anniversary_month - 1]}` : '—';
  return (
    <>
      <MemberHead data={data} id={id}>
        <Btn kind="ghost" disabled title={SOON}>ส่งข้อความ LINE<small className="soon">{SOON}</small></Btn>
        <Btn kind="ghost" disabled title={SOON}>ส่ง SMS<small className="soon">{SOON}</small></Btn>
        <MemberAdminBox id={id} m={c} reload={reload} mode="status" />
        <Btn kind="ghost" onClick={() => go(`/m/${id}`)}>เปิดหน้าลูกค้า</Btn>
        {back}
      </MemberHead>
      <div className="stats">
        <div className="stat"><small>แต้มปัจจุบัน / สะสมทั้งหมด</small><b>{fmt(c.points_available)} / {fmt(c.crm_points_earned)}</b></div>
        <div className="stat"><small>ยอดใช้จ่ายทั้งหมด</small><b>{fmt(c.crm_total_spend)}</b><em>บาท</em></div>
        <div className="stat"><small>จำนวนครั้งที่มา</small><b>{fmt(num(c.crm_visit_count))}</b><em>ครั้ง</em></div>
        <div className="stat"><small>หมวดหมู่ยอดนิยม</small><b>—</b><em>{SOON}</em></div>
      </div>
      <Cols>
        <Col>
          <Card title="โปรไฟล์" right={<Btn kind="ghost" small onClick={() => setEdit(true)}>แก้ไข</Btn>}>
            <dl className="kv">
              <div><dt>รหัสสมาชิก</dt><dd>{c.member_code || '—'}</dd></div>
              <div><dt>เบอร์โทรศัพท์</dt><dd>{fmtPhone(c.phone)}</dd></div>
              <div><dt>วันเกิด</dt><dd>{fmtBirth(c.birth_date)}</dd></div>
              <div><dt>เพศ</dt><dd>{GENDER[c.gender] || '—'}</dd></div>
              <div><dt>อีเมล</dt><dd>{c.email || '—'}</dd></div>
              <div><dt>ที่อยู่</dt><dd>{c.address || '—'}</dd></div>
            </dl>
          </Card>
          <Card title="ข้อมูลเครื่องประดับ">
            <dl className="kv">
              <div><dt>ไซซ์แหวน</dt><dd>{c.ring_size || '—'}</dd></div>
              <div><dt>โลหะที่ชอบ</dt><dd>{c.pref_metal || '—'}</dd></div>
              <div><dt>อัญมณีที่ชอบ</dt><dd>{c.pref_gems || '—'}</dd></div>
              <div><dt>วันครบรอบ</dt><dd>{ann}</dd></div>
              <div><dt>Wishlist</dt><dd>{fmt(data.wishlist.length)} รายการ</dd></div>
              <div><dt>งานซ่อม/บริการ</dt><dd className="muted">{SOON}</dd></div>
            </dl>
          </Card>
          <Card title="ความยินยอม">
            <dl className="kv">
              <div><dt>สถานะ</dt><dd className={terms && terms.granted ? 'ok-text' : 'muted'}>{!terms ? 'ยังไม่มีบันทึก' : terms.granted ? 'ให้ความยินยอม' : 'ไม่ยินยอม'}</dd></div>
              <div><dt>เวอร์ชัน</dt><dd>{(terms && terms.version) || '—'}</dd></div>
              <div><dt>ช่องทาง</dt><dd>{terms ? CHANNEL[terms.channel] || terms.channel : '—'}</dd></div>
              <div><dt>อัปเดตล่าสุด</dt><dd>{terms ? fmtDateTime(terms.created_at) : '—'}</dd></div>
            </dl>
          </Card>
        </Col>
        <Col grow={1.35}>
          <Tabs value={tab} onChange={setTab} items={TABS} />
          <Card>
            {tab === 'all' && <AllActivity key={n} id={id} />}
            {tab === 'points' && <><p className="hint">แสดง 30 รายการล่าสุด</p><LedgerList rows={data.ledger} /></>}
            {tab === 'sales' && <Soon>ยังไม่ได้ผูกบิลจากระบบขายของร้านกับสมาชิก · ยอดซื้อที่นำมาให้แต้มแล้วดูได้ที่แท็บ “แต้ม” (ยอดซื้อสะสมตอนนี้ {baht(c.crm_total_spend)})</Soon>}
            {tab === 'rewards' && <Redemptions rows={data.redemptions.filter((r) => r.source !== 'package')} />}
            {tab === 'packages' && <Packages rows={data.packages} />}
            {tab === 'service' && <Soon>ยังไม่ได้ผูกใบสั่งซ่อม / งานบริการของร้านกับสมาชิก</Soon>}
          </Card>
          <MemberAdminBox id={id} m={c} reload={reload} mode="adjust" />
        </Col>
      </Cols>
      {edit && (
        <Modal wide title={`แก้ไขโปรไฟล์: ${c.full_name}`} onClose={() => setEdit(false)}>
          <ProfileForm id={id} m={c} reload={reload} />
        </Modal>
      )}
    </>
  );
}
