// สมัครสมาชิก + ความยินยอม PDPA
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Field, Alert, Modal, Spinner, useLoad, go } from '../ui';

// แปลงข้อความประกาศ (markdown อย่างง่าย) เป็นย่อหน้า/หัวข้อ/ตาราง ให้อ่านง่าย
export function Notice({ text }) {
  const out = []; let table = null;
  const inline = (s) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p));
  String(text || '').split('\n').forEach((raw, i) => {
    const line = raw.trim();
    if (line.startsWith('|')) {
      const cells = line.split('|').slice(1, -1).map((c) => c.trim());
      if (cells.every((c) => /^-+$/.test(c))) return;
      if (!table) { table = []; out.push({ t: 'table', rows: table, k: i }); }
      table.push(cells); return;
    }
    table = null;
    if (!line || line === '---') return;
    if (line.startsWith('### ')) out.push({ t: 'h3', v: line.slice(4), k: i });
    else if (line.startsWith('## ')) out.push({ t: 'h2', v: line.slice(3), k: i });
    else if (/^(- |\d+\. )/.test(line)) out.push({ t: 'li', v: line.replace(/^- (☐ )?/, '• '), k: i });
    else out.push({ t: 'p', v: line, k: i });
  });
  return (
    <div className="notice">
      {out.map((b) => {
        if (b.t === 'h2') return <h4 key={b.k} className="notice-h2">{inline(b.v)}</h4>;
        if (b.t === 'h3') return <h5 key={b.k}>{inline(b.v)}</h5>;
        if (b.t === 'table') return (
          <div key={b.k} className="notice-table"><table><tbody>
            {b.rows.map((r, ri) => <tr key={ri}>{r.map((c, ci) => (ri === 0 ? <th key={ci}>{inline(c)}</th> : <td key={ci}>{inline(c)}</td>))}</tr>)}
          </tbody></table></div>);
        return <p key={b.k} className={b.t === 'li' ? 'notice-li' : ''}>{inline(b.v)}</p>;
      })}
    </div>
  );
}

export default function RegisterScreen({ phone: phone0 }) {
  const consent = useLoad(() => api.consent(), []);
  const [f, setF] = useState({ phone: phone0 || '', full_name: '', birth_date: '', gender: '', email: '' });
  const [accept, setAccept] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [showFull, setShowFull] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: k === 'phone' ? e.target.value.replace(/[^0-9]/g, '').slice(0, 10) : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (f.phone.length < 9) { setError('กรุณากรอกเบอร์โทรให้ถูกต้อง'); return; }
    if (!f.full_name.trim()) { setError('กรุณากรอกชื่อ–นามสกุล'); return; }
    if (!accept) { setError('ต้องให้ลูกค้ารับทราบประกาศความเป็นส่วนตัวก่อนสมัคร'); return; }
    setBusy(true); setError('');
    try {
      const r = await api.register({ ...f, full_name: f.full_name.trim(), email: f.email.trim(), accept_terms: true, marketing_consent: marketing });
      go(`/m/${r.member.id}?new=1`);
    } catch (err) { setError(err.message); setBusy(false); }
  };

  const c = consent.data;
  const channels = c && c.channels && c.channels.length ? c.channels.map((x) => ({ line: 'LINE', sms: 'SMS', email: 'อีเมล' }[x] || x)).join(' / ') : 'LINE / SMS / อีเมล';
  return (
    <div className="page page-narrow">
      <button type="button" className="back-link" onClick={() => go('/')}>‹ กลับหน้าค้นหา</button>
      <Card title="สมัครสมาชิก">
        <form onSubmit={submit} className="form-grid">
          <Field label="เบอร์โทร *"><input className="input" inputMode="numeric" value={f.phone} onChange={set('phone')} placeholder="08XXXXXXXX" autoFocus={!phone0} /></Field>
          <Field label="ชื่อ–นามสกุล *"><input className="input" value={f.full_name} onChange={set('full_name')} autoFocus={!!phone0} /></Field>
          <Field label="วันเกิด"><input className="input" type="date" value={f.birth_date} onChange={set('birth_date')} /></Field>
          <Field label="เพศ">
            <select className="input" value={f.gender} onChange={set('gender')}>
              <option value="">ไม่ระบุ</option><option value="female">หญิง</option><option value="male">ชาย</option><option value="unspecified">ไม่ต้องการระบุ</option>
            </select>
          </Field>
          <Field label="อีเมล"><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>

          <div className="consent-box span-2">
            <h3>ความยินยอมของลูกค้า</h3>
            <p>ANAKYN GEMS เก็บชื่อ เบอร์โทร วันเกิด และประวัติการซื้อ เพื่อสะสมแต้ม จัดระดับสมาชิก และมอบสิทธิพิเศษ
              ร้านไม่ขายข้อมูลของลูกค้า และลูกค้าขอดู แก้ไข หรือลบข้อมูลได้ทุกเมื่อ</p>
            {consent.loading ? <Spinner label="กำลังโหลดประกาศ..." /> : (
              <button type="button" className="link" onClick={() => setShowFull(true)} disabled={!c}>
                {c ? `อ่านประกาศฉบับเต็ม (เวอร์ชัน ${c.version})` : 'ยังไม่มีประกาศความเป็นส่วนตัวในระบบ'}
              </button>
            )}
            <label className="check"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} />
              <span>ลูกค้าได้อ่านและรับทราบประกาศความเป็นส่วนตัวสำหรับสมาชิกแล้ว <b>(จำเป็น)</b></span></label>
            <label className="check"><input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
              <span>ลูกค้ายินยอมรับข่าวสาร โปรโมชัน และสิทธิพิเศษทาง {channels} (ไม่บังคับ ยกเลิกได้ทุกเมื่อ)</span></label>
          </div>

          <div className="span-2"><Alert>{error}</Alert></div>
          <div className="form-actions span-2">
            <Btn kind="ghost" onClick={() => go('/')} disabled={busy}>ยกเลิก</Btn>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'กำลังบันทึก...' : 'สมัครสมาชิก'}</button>
          </div>
        </form>
      </Card>
      {showFull && c && (
        <Modal wide title={c.title || 'ประกาศความเป็นส่วนตัว'} onClose={() => setShowFull(false)} footer={<Btn onClick={() => setShowFull(false)}>ปิด</Btn>}>
          <Notice text={c.content_th} />
        </Modal>
      )}
    </div>
  );
}
