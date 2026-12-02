// สะสมแต้ม — จากยอดใช้จ่าย / แต้มพิเศษ / รับแต้มจากโค้ด QR
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Field, Tabs, Alert, Modal, useLoad, fmt, baht, num } from '../ui';

function Done({ title, lines, onClose }) {
  return (
    <Modal title={title} onClose={onClose} footer={<Btn onClick={onClose}>ตกลง</Btn>}>
      <div className="done">{lines.map((l, i) => <p key={i} className={i === 0 ? 'done-big' : ''}>{l}</p>)}</div>
    </Modal>
  );
}

function EarnForm({ id, rule, reload }) {
  const [amount, setAmount] = useState('');
  const [receipt, setReceipt] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const a = num(amount);
  // แสดงให้เห็นคร่าว ๆ เท่านั้น — แต้มจริงระบบหลังบ้านเป็นคนคิด
  const preview = rule && a > 0 ? Math.floor(a / num(rule.baht_per_unit)) * num(rule.points_per_unit) : 0;

  const submit = async (e) => {
    e.preventDefault();
    if (!(a > 0)) { setError('กรุณากรอกยอดใช้จ่าย'); return; }
    setBusy(true); setError('');
    try {
      const r = await api.earn(id, { amount: a, receipt_ref: receipt.trim(), note: note.trim() });
      setDone(r); setAmount(''); setReceipt(''); setNote(''); reload();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="form-col">
      <Field label="ยอดใช้จ่าย (บาท) *" hint={rule ? `กติกา: ${rule.name}${rule.carry_remainder ? '' : ' · เศษไม่ถึงเกณฑ์ไม่นับ'} · ใช้ยอดก่อน VAT หลังหักส่วนลด` : ''}>
        <input className="input input-lg" inputMode="decimal" value={amount} autoFocus placeholder="0"
          onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} />
      </Field>
      <div className="preview"><span>แต้มที่จะได้รับ (โดยประมาณ)</span><b>{fmt(preview)} แต้ม</b></div>
      <Field label="เลขที่อ้างอิงใบเสร็จ"><input className="input" value={receipt} maxLength={50} onChange={(e) => setReceipt(e.target.value)} placeholder="เช่น Receipt#00021" /></Field>
      <Field label="หมายเหตุ"><textarea className="input" rows={2} value={note} maxLength={250} onChange={(e) => setNote(e.target.value)} /></Field>
      <Alert>{error}</Alert>
      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'กำลังบันทึก...' : 'สะสมแต้ม'}</button>
      {done && <Done title="สะสมแต้มสำเร็จ" onClose={() => setDone(null)}
        lines={[`+${fmt(done.points)} แต้ม`, `จากยอด ${baht(done.amount)}`]} />}
    </form>
  );
}

function BonusForm({ id, reload }) {
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    const p = parseInt(points, 10);
    if (!(p > 0)) { setError('กรุณากรอกจำนวนแต้ม'); return; }
    if (!reason.trim()) { setError('กรุณาระบุเหตุผล'); return; }
    setBusy(true); setError('');
    try {
      const r = await api.adjust(id, { points: p, reason: reason.trim(), type: 'bonus' });
      setDone(r); setPoints(''); setReason(''); reload();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="form-col">
      <Field label="จำนวนแต้มพิเศษ *"><input className="input input-lg" inputMode="numeric" value={points} placeholder="0"
        onChange={(e) => setPoints(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} /></Field>
      <Field label="เหตุผล *" hint="ระบบบันทึกชื่อผู้ทำรายการไว้ทุกครั้ง"><textarea className="input" rows={2} value={reason} maxLength={250} onChange={(e) => setReason(e.target.value)} placeholder="เช่น กิจกรรมวันเกิด" /></Field>
      <Alert>{error}</Alert>
      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'กำลังบันทึก...' : 'ให้แต้มพิเศษ'}</button>
      {done && <Done title="ให้แต้มพิเศษสำเร็จ" onClose={() => setDone(null)} lines={[`+${fmt(done.points)} แต้ม`]} />}
    </form>
  );
}

function ClaimForm({ id, reload }) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (!code.trim()) { setError('กรุณากรอกโค้ด QR'); return; }
    setBusy(true); setError('');
    try { const r = await api.qrClaim(code.trim(), id); setDone(r); setCode(''); reload(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="form-col">
      <Field label="โค้ด QR สะสมแต้ม *" hint="โค้ดขึ้นต้นด้วย AKQ- (ดูได้ใต้รูป QR ที่สร้างไว้)">
        <input className="input input-lg mono" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="AKQ-XXXXXXXXXX" /></Field>
      <Alert>{error}</Alert>
      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'กำลังบันทึก...' : 'รับแต้มจากโค้ด'}</button>
      {done && <Done title="รับแต้มสำเร็จ" onClose={() => setDone(null)}
        lines={[`+${fmt(done.points)} แต้ม`, done.amount !== null ? `จากยอด ${baht(done.amount)}` : 'แต้มพิเศษ']} />}
    </form>
  );
}

export default function EarnScreen({ id, reload }) {
  const [tab, setTab] = useState('earn');
  const rule = useLoad(() => api.rule(), []);
  return (
    <Card pad={false} className="narrow-card">
      <div className="card-tabs"><Tabs value={tab} onChange={setTab} items={[['earn', 'สะสมแต้ม'], ['bonus', 'สะสมแต้มพิเศษ'], ['qr', 'รับจากโค้ด QR']]} /></div>
      <div className="card-body">
        <Alert>{rule.error}</Alert>
        {tab === 'earn' && <EarnForm id={id} rule={rule.data} reload={reload} />}
        {tab === 'bonus' && <BonusForm id={id} reload={reload} />}
        {tab === 'qr' && <ClaimForm id={id} reload={reload} />}
      </div>
    </Card>
  );
}
