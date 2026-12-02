// สร้าง QR Code สะสมแต้ม / แต้มพิเศษ + เทมเพลต + ประวัติการทำรายการ
import { useState } from 'react';
import { api } from '../api';
import { qrSvg } from '../../../src/qr.js';
import { Btn, Card, Field, Tabs, Alert, Empty, Spinner, Badge, Modal, Confirm, useLoad, go, fmt, baht, fmtDateTime, fmtPhone, num } from '../ui';

const STATUS = { open: ['green', 'ยังไม่ถูกใช้'], claimed: ['gray', 'รับแต้มแล้ว'], cancelled: ['red', 'ยกเลิก'], expired: ['red', 'หมดอายุ'] };

function QrView({ q, onClose }) {
  return (
    <Modal title="QR Code สะสมแต้ม" onClose={onClose} footer={<><Btn kind="ghost" onClick={() => window.print()}>พิมพ์</Btn><Btn onClick={onClose}>ปิด</Btn></>}>
      <div className="qr-view">
        <div className="qr-img" dangerouslySetInnerHTML={{ __html: qrSvg(q.code, { margin: 2 }) }} />
        <p className="mono code-big">{q.code}</p>
        <p><b>{q.kind === 'earn' ? `ยอดใช้จ่าย ${baht(q.amount_baht)}` : `แต้มพิเศษ ${fmt(q.points)} แต้ม`}</b></p>
        <p className="muted">หมดอายุ {fmtDateTime(q.expires_at)}{q.receipt_ref ? ` · ${q.receipt_ref}` : ''}</p>
        <p className="muted">ให้สมาชิกรับแต้ม: เปิดหน้าสมาชิก → สะสมแต้ม → รับจากโค้ด QR แล้วกรอกโค้ดนี้ (ลูกค้าจะสแกนรับเองได้เมื่อเว็บสมาชิกเปิดใช้)</p>
      </div>
    </Modal>
  );
}

function CreateForm({ onCreated }) {
  const rule = useLoad(() => api.rule(), []);
  const tpl = useLoad(() => api.qrTemplates(), []);
  const [kind, setKind] = useState('earn');
  const [amount, setAmount] = useState('');
  const [points, setPoints] = useState('');
  const [receipt, setReceipt] = useState('');
  const [note, setNote] = useState('');
  const [expires, setExpires] = useState('');
  const [tplName, setTplName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const a = num(amount);
  const preview = rule.data && a > 0 ? Math.floor(a / num(rule.data.baht_per_unit)) * num(rule.data.points_per_unit) : 0;

  const applyTpl = (id) => {
    const t = (tpl.data || []).find((x) => String(x.id) === id); if (!t) return;
    setKind(t.kind); setAmount(t.amount_baht ? String(num(t.amount_baht)) : ''); setPoints(t.points ? String(t.points) : ''); setNote(t.note || ''); setError(''); setOk('');
  };
  const valid = () => {
    if (kind === 'earn' && !(a > 0)) { setError('กรุณากรอกยอดใช้จ่าย'); return false; }
    if (kind === 'bonus' && !(parseInt(points, 10) > 0)) { setError('กรุณากรอกจำนวนแต้ม'); return false; }
    return true;
  };
  const submit = async (e) => {
    e.preventDefault(); setOk('');
    if (!valid()) return;
    setBusy(true); setError('');
    try {
      const q = await api.qrCreate({ kind, amount: kind === 'earn' ? a : undefined, points: kind === 'bonus' ? parseInt(points, 10) : undefined,
        receipt_ref: receipt.trim(), note: note.trim(), expires_at: expires ? new Date(expires).toISOString() : undefined });
      setReceipt(''); onCreated(q);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const saveTpl = async () => {
    setOk('');
    if (!tplName.trim()) { setError('กรุณาตั้งชื่อเทมเพลต'); return; }
    if (!valid()) return;
    setBusy(true); setError('');
    try {
      await api.qrSaveTemplate({ name: tplName.trim(), kind, amount: kind === 'earn' ? a : undefined, points: kind === 'bonus' ? parseInt(points, 10) : undefined, note: note.trim() });
      setTplName(''); setOk('บันทึกเทมเพลตแล้ว'); tpl.reload();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="form-col">
      <div className="seg">
        {[['earn', 'สะสมแต้ม (จากยอดใช้จ่าย)'], ['bonus', 'สะสมแต้มพิเศษ']].map(([k, l]) => (
          <button key={k} type="button" className={`seg-item${kind === k ? ' on' : ''}`} onClick={() => { setKind(k); setError(''); }}>{l}</button>
        ))}
      </div>
      {tpl.data && tpl.data.length > 0 && (
        <Field label="ใช้เทมเพลต">
          <select className="input" value="" onChange={(e) => applyTpl(e.target.value)}>
            <option value="">เลือกเทมเพลต...</option>
            {tpl.data.map((t) => <option key={t.id} value={t.id}>{t.name} ({t.kind === 'earn' ? baht(t.amount_baht) : `${fmt(t.points)} แต้ม`})</option>)}
          </select>
        </Field>
      )}
      {kind === 'earn' ? (
        <>
          <Field label="ยอดใช้จ่าย (บาท) *"><input className="input input-lg" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} /></Field>
          <div className="preview"><span>แต้มที่จะได้รับ (โดยประมาณ)</span><b>{fmt(preview)} แต้ม</b></div>
          <Field label="เลขที่อ้างอิงใบเสร็จ"><input className="input" value={receipt} maxLength={50} onChange={(e) => setReceipt(e.target.value)} /></Field>
        </>
      ) : (
        <Field label="จำนวนแต้มพิเศษ *"><input className="input input-lg" inputMode="numeric" value={points} placeholder="0" onChange={(e) => setPoints(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} /></Field>
      )}
      <Field label="วัน-เวลาหมดอายุของ QR" hint="ไม่กรอก = ใช้ค่าตั้งต้นของร้าน (1 วัน)"><input className="input" type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>
      <Field label="หมายเหตุ"><textarea className="input" rows={2} value={note} maxLength={250} onChange={(e) => setNote(e.target.value)} /></Field>
      <Alert>{error}</Alert><Alert kind="ok">{ok}</Alert>
      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>{busy ? 'กำลังสร้าง...' : 'สร้าง QR Code'}</button>
      <div className="tpl-save">
        <input className="input" value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="ตั้งชื่อเทมเพลต เช่น โปรวันเกิด 10 แต้ม" aria-label="ชื่อเทมเพลต" />
        <Btn kind="ghost" onClick={saveTpl} disabled={busy}>บันทึกเป็นเทมเพลต</Btn>
      </div>
    </form>
  );
}

function History({ list, onShow }) {
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (list.loading && !list.data) return <Spinner />;
  if (list.error) return <Alert>{list.error}</Alert>;
  if (!list.data.length) return <Empty>ยังไม่มีการสร้าง QR Code</Empty>;
  const cancel = async () => {
    setBusy(true); setError('');
    try { await api.qrCancel(ask.id); setAsk(null); list.reload(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <>
      <ul className="rows">
        {list.data.map((q) => {
          const [tone, label] = STATUS[q.show_status] || ['gray', q.show_status];
          return (
            <li key={q.id} className="row">
              <div className="row-main">
                <b><span className="mono">{q.code}</span> <Badge tone={tone}>{label}</Badge></b>
                <span>{q.kind === 'earn' ? `ยอด ${baht(q.amount_baht)}` : `แต้มพิเศษ ${fmt(q.points)} แต้ม`} · สร้าง {fmtDateTime(q.created_at)}{q.by_name ? ` โดย ${q.by_name}` : ''}
                  {q.show_status === 'open' ? ` · หมดอายุ ${fmtDateTime(q.expires_at)}` : ''}{q.claimed_name ? ` · รับโดย ${q.claimed_name} (${fmtPhone(q.claimed_phone)})` : ''}</span>
              </div>
              {q.show_status === 'open' && (
                <div className="row-actions"><Btn small kind="ghost" onClick={() => onShow(q)}>ดู QR</Btn><Btn small kind="ghost" onClick={() => { setError(''); setAsk(q); }}>ยกเลิก</Btn></div>
              )}
            </li>
          );
        })}
      </ul>
      {ask && (
        <Confirm title="ยืนยันยกเลิก QR Code" okLabel="ยกเลิก QR" busy={busy} error={error} onOk={cancel} onCancel={() => setAsk(null)}>
          <p className="mono">{ask.code}</p><p className="muted">ยกเลิกแล้ว QR นี้จะใช้รับแต้มไม่ได้อีก</p>
        </Confirm>
      )}
    </>
  );
}

export default function QrScreen() {
  const [tab, setTab] = useState('create');
  const [show, setShow] = useState(null);
  const list = useLoad(() => api.qrList(), []);
  return (
    <div className="page page-narrow">
      <button type="button" className="back-link" onClick={() => go('/')}>‹ กลับหน้าค้นหา</button>
      <h1 className="page-title">สร้าง QR Code</h1>
      <Card pad={false}>
        <div className="card-tabs"><Tabs value={tab} onChange={setTab} items={[['create', 'สร้าง QR Code'], ['history', 'ประวัติการทำรายการ']]} /></div>
        <div className="card-body">
          {tab === 'create' ? <CreateForm onCreated={(q) => { setShow(q); list.reload(); }} /> : <History list={list} onShow={setShow} />}
        </div>
      </Card>
      {show && <QrView q={show} onClose={() => setShow(null)} />}
    </div>
  );
}
