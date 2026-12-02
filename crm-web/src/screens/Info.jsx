// ข้อมูลสมาชิก — แก้ไขโปรไฟล์ / PDPA / ประวัติการสะสมแต้ม
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Field, Tabs, Alert, Badge, fmtDateTime, fmtPhone, ymd } from '../ui';
import { LedgerList } from './Member';

const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function ProfileForm({ id, m, reload }) {
  const init = () => ({
    full_name: m.full_name || '', email: m.email || '', birth_date: ymd(m.birth_date), gender: m.gender || '', address: m.address || '',
    anniversary_month: m.anniversary_month || '', anniversary_day: m.anniversary_day || '', ring_size: m.ring_size || '',
    pref_metal: m.pref_metal || '', pref_gems: m.pref_gems || '', notes: m.notes || '',
  });
  const [f, setF] = useState(init);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const set = (k) => (e) => { setF((s) => ({ ...s, [k]: e.target.value })); setOk(''); };

  const submit = async (e) => {
    e.preventDefault();
    if (!f.full_name.trim()) { setError('ชื่อห้ามว่าง'); return; }
    const hasM = f.anniversary_month !== '', hasD = f.anniversary_day !== '';
    if (hasM !== hasD) { setError('วันครบรอบต้องกรอกทั้งวันและเดือน'); return; }
    setBusy(true); setError(''); setOk('');
    try {
      await api.updateMember(id, { ...f, full_name: f.full_name.trim(), email: f.email.trim(),
        anniversary_month: hasM ? Number(f.anniversary_month) : '', anniversary_day: hasD ? Number(f.anniversary_day) : '' });
      setOk('บันทึกข้อมูลแล้ว'); reload();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="form-grid">
      <Field label="เบอร์โทร" hint="เปลี่ยนเบอร์โทรต้องให้แอดมินดำเนินการ"><input className="input" value={fmtPhone(m.phone)} disabled /></Field>
      <Field label="รหัสสมาชิก"><input className="input" value={m.member_code || ''} disabled /></Field>
      <Field label="ชื่อ–นามสกุล *"><input className="input" value={f.full_name} onChange={set('full_name')} /></Field>
      <Field label="อีเมล"><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
      <Field label="วันเกิด"><input className="input" type="date" value={f.birth_date} onChange={set('birth_date')} /></Field>
      <Field label="เพศ">
        <select className="input" value={f.gender} onChange={set('gender')}>
          <option value="">ไม่ระบุ</option><option value="female">หญิง</option><option value="male">ชาย</option><option value="unspecified">ไม่ต้องการระบุ</option>
        </select>
      </Field>
      <Field label="วันครบรอบ">
        <div className="inline">
          <select className="input" value={f.anniversary_day} onChange={set('anniversary_day')} aria-label="วัน">
            <option value="">วัน</option>{Array.from({ length: 31 }, (_, i) => <option key={i + 1} value={i + 1}>{i + 1}</option>)}
          </select>
          <select className="input" value={f.anniversary_month} onChange={set('anniversary_month')} aria-label="เดือน">
            <option value="">เดือน</option>{MONTHS.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}
          </select>
        </div>
      </Field>
      <Field label="ไซซ์แหวน"><input className="input" value={f.ring_size} onChange={set('ring_size')} placeholder="เช่น 52" /></Field>
      <Field label="โลหะที่ชอบ"><input className="input" value={f.pref_metal} onChange={set('pref_metal')} placeholder="เช่น ทองขาว 18K" /></Field>
      <Field label="อัญมณีที่ชอบ"><input className="input" value={f.pref_gems} onChange={set('pref_gems')} /></Field>
      <div className="span-2"><Field label="ที่อยู่"><textarea className="input" rows={2} value={f.address} onChange={set('address')} /></Field></div>
      <div className="span-2"><Field label="โน้ตของพนักงาน"><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field></div>
      <div className="span-2"><Alert>{error}</Alert><Alert kind="ok">{ok}</Alert></div>
      <div className="form-actions span-2">
        <Btn kind="ghost" onClick={() => { setF(init()); setError(''); setOk(''); }} disabled={busy}>คืนค่าเดิม</Btn>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</button>
      </div>
    </form>
  );
}

const CONSENT_KIND = { terms: 'รับทราบประกาศความเป็นส่วนตัว', marketing: 'รับข่าวสารและโปรโมชัน' };
const CHANNEL = { staff: 'พนักงานบันทึก', member_web: 'เว็บสมาชิก', import: 'นำเข้าข้อมูล' };

function Pdpa({ id, data, reload }) {
  const m = data.member;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toggle = async () => {
    setBusy(true); setError('');
    try { await api.updateMember(id, { marketing_consent: !m.marketing_consent }); reload(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <div className="form-col">
      <ul className="rows">
        {data.consents.length === 0 && <li className="row"><div className="row-main"><span>ยังไม่มีบันทึกความยินยอม</span></div></li>}
        {data.consents.map((c) => (
          <li key={c.kind} className="row">
            <div className="row-main"><b>{CONSENT_KIND[c.kind] || c.kind}</b>
              <span>{fmtDateTime(c.created_at)} · {CHANNEL[c.channel] || c.channel}{c.version ? ` · เวอร์ชัน ${c.version}` : ''}</span></div>
            <Badge tone={c.granted ? 'green' : 'gray'}>{c.granted ? 'ยินยอม' : 'ไม่ยินยอม'}</Badge>
          </li>
        ))}
      </ul>
      <div className="consent-box">
        <h3>การรับข่าวสารและโปรโมชัน</h3>
        <p>สถานะตอนนี้: <b>{m.marketing_consent ? 'ยินยอมรับข่าวสาร' : 'ไม่รับข่าวสาร'}</b> — เปลี่ยนได้เมื่อลูกค้าแจ้ง ระบบเก็บประวัติทุกครั้งที่เปลี่ยน</p>
        <Alert>{error}</Alert>
        <Btn kind="ghost" onClick={toggle} disabled={busy}>{busy ? 'กำลังบันทึก...' : m.marketing_consent ? 'ลูกค้าขอยกเลิกรับข่าวสาร' : 'ลูกค้ายินยอมรับข่าวสาร'}</Btn>
      </div>
    </div>
  );
}

export default function InfoScreen({ id, data, reload }) {
  const [tab, setTab] = useState('profile');
  return (
    <Card pad={false}>
      <div className="card-tabs"><Tabs value={tab} onChange={setTab} items={[['profile', 'ข้อมูลสมาชิก'], ['pdpa', 'PDPA'], ['points', 'ประวัติการสะสมแต้ม']]} /></div>
      <div className="card-body">
        {tab === 'profile' && <ProfileForm id={id} m={data.member} reload={reload} />}
        {tab === 'pdpa' && <Pdpa id={id} data={data} reload={reload} />}
        {tab === 'points' && <><p className="muted">แสดง 30 รายการล่าสุด</p><LedgerList rows={data.ledger} /></>}
      </div>
    </Card>
  );
}
