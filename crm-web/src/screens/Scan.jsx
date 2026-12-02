// ใช้โค้ดสิทธิพิเศษ — กรอกโค้ดคูปอง / ของรางวัล โดยไม่ต้องค้นหาสมาชิกก่อน
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Field, Alert, go, fmt } from '../ui';

export default function ScanScreen() {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(null);
  const [confirm, setConfirm] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!code.trim()) { setError('กรุณากรอกโค้ด'); return; }
    if (!confirm) { setConfirm(true); setError(''); return; }
    setBusy(true); setError(''); setDone(null);
    try { const r = await api.useCode(code.trim()); setDone(r); setCode(''); setConfirm(false); }
    catch (err) { setError(err.message); setConfirm(false); }
    finally { setBusy(false); }
  };
  return (
    <div className="page page-narrow">
      <button type="button" className="back-link" onClick={() => go('/')}>‹ กลับหน้าค้นหา</button>
      <h1 className="page-title">ใช้โค้ดสิทธิพิเศษ</h1>
      <Card className="narrow-card">
        <form onSubmit={submit} className="form-col">
          <Field label="โค้ดสิทธิพิเศษ *" hint="โค้ดที่ได้ตอนแลกรับสิทธิ์ เปิดแพ็กเกจ หรือได้รับเมื่อขึ้นระดับ">
            <input className="input input-lg mono" autoFocus value={code} placeholder="เช่น AKR-XXXX-XXXX"
              onChange={(e) => { setCode(e.target.value.toUpperCase()); setConfirm(false); setDone(null); }} />
          </Field>
          {confirm && <Alert kind="warn">กดอีกครั้งเพื่อยืนยันใช้สิทธิ์ 1 ครั้ง — ย้อนกลับไม่ได้</Alert>}
          <Alert>{error}</Alert>
          {done && (
            <Alert kind="ok">ใช้สิทธิ์สำเร็จ · โค้ด {done.code}
              {done.qty_total >= 999 ? '' : ` · ใช้ไปแล้ว ${fmt(done.qty_used)} / ${fmt(done.qty_total)} ครั้ง`}
              {done.customer_id && <> · <button type="button" className="link" onClick={() => go(`/m/${done.customer_id}`)}>เปิดหน้าสมาชิก</button></>}
            </Alert>
          )}
          <div className="form-actions">
            {confirm && <Btn kind="ghost" onClick={() => setConfirm(false)} disabled={busy}>ยกเลิก</Btn>}
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'กำลังตรวจสอบ...' : confirm ? 'ยืนยันใช้สิทธิ์' : 'ใช้สิทธิ์'}</button>
          </div>
        </form>
      </Card>
    </div>
  );
}
