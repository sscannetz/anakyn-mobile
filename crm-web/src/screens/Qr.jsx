// สร้าง QR Code สะสมแต้ม / แต้มพิเศษ + เทมเพลต + ประวัติการทำรายการ
import { useState } from 'react';
import { api } from '../api';
import { qrSvg } from '../../../src/qr.js';
import { Btn, Card, Cols, Col, Field, Tabs, Alert, Empty, Spinner, Badge, Modal, Confirm, useLoad, fmt, baht, fmtDateTime, fmtPhone, num } from '../ui';

const STATUS = { open: ['green', 'ยังไม่ถูกใช้'], claimed: ['gray', 'รับแต้มแล้ว'], cancelled: ['red', 'ยกเลิก'], expired: ['red', 'หมดอายุ'] };

// เนื้อหาของ QR หนึ่งใบ (รูป + โค้ด + รายละเอียด) — ใช้ทั้งในกล่อง "QR ที่สร้างแล้ว" และหน้าต่างดู QR จากประวัติ
function QrBody({ q }) {
  return (
    <div className="qr-view">
      <div className="qr-img" dangerouslySetInnerHTML={{ __html: qrSvg(q.code, { margin: 2 }) }} />
      <p className="mono code-big">{q.code}</p>
      <p><b>{q.kind === 'earn' ? `ยอดใช้จ่าย ${baht(q.amount_baht)}` : `แต้มพิเศษ ${fmt(q.points)} แต้ม`}</b></p>
      <p className="muted">หมดอายุ {fmtDateTime(q.expires_at)}{q.receipt_ref ? ` · ${q.receipt_ref}` : ''}</p>
      <p className="muted">ให้สมาชิกรับแต้ม: เปิดหน้าลูกค้า → ให้แต้ม → รับแต้มจากโค้ด QR แล้วกรอกโค้ดนี้ (ลูกค้าจะสแกนรับเองได้เมื่อเว็บสมาชิกเปิดใช้)</p>
    </div>
  );
}
function QrView({ q, onClose }) {
  return (
    <Modal title="QR Code สะสมแต้ม" onClose={onClose} footer={<><Btn kind="ghost" onClick={() => window.print()}>พิมพ์</Btn><Btn onClick={onClose}>ปิด</Btn></>}>
      <QrBody q={q} />
    </Modal>
  );
}

// แท็บ "สร้าง QR Code" — 3 คอลัมน์: รายละเอียด | QR ที่สร้างแล้ว | เทมเพลต
function CreateTab({ last, onCreated, onCleared }) {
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
  const [tplError, setTplError] = useState('');
  const [ask, setAsk] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const a = num(amount);
  const preview = rule.data && a > 0 ? Math.floor(a / num(rule.data.baht_per_unit)) * num(rule.data.points_per_unit) : 0;

  const applyTpl = (t) => {
    setKind(t.kind); setAmount(t.amount_baht ? String(num(t.amount_baht)) : ''); setPoints(t.points ? String(t.points) : ''); setNote(t.note || ''); setError(''); setTplError(''); setOk('');
  };
  const valid = (setErr) => {
    if (kind === 'earn' && !(a > 0)) { setErr('กรุณากรอกยอดใช้จ่าย'); return false; }
    if (kind === 'bonus' && !(parseInt(points, 10) > 0)) { setErr('กรุณากรอกจำนวนแต้ม'); return false; }
    return true;
  };
  const submit = async (e) => {
    e.preventDefault(); setOk(''); setTplError('');
    if (!valid(setError)) return;
    setBusy(true); setError('');
    try {
      const q = await api.qrCreate({ kind, amount: kind === 'earn' ? a : undefined, points: kind === 'bonus' ? parseInt(points, 10) : undefined,
        receipt_ref: receipt.trim(), note: note.trim(), expires_at: expires ? new Date(expires).toISOString() : undefined });
      setReceipt(''); onCreated(q);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const saveTpl = async () => {
    setOk(''); setError('');
    if (!tplName.trim()) { setTplError('กรุณาตั้งชื่อเทมเพลต'); return; }
    if (!valid(setTplError)) return;
    setBusy(true); setTplError('');
    try {
      await api.qrSaveTemplate({ name: tplName.trim(), kind, amount: kind === 'earn' ? a : undefined, points: kind === 'bonus' ? parseInt(points, 10) : undefined, note: note.trim() });
      setTplName(''); setOk('บันทึกเทมเพลตแล้ว'); tpl.reload();
    } catch (err) { setTplError(err.message); }
    finally { setBusy(false); }
  };
  const cancelLast = async () => {
    setBusy(true); setCancelError('');
    try { await api.qrCancel(last.id); setAsk(false); onCleared(); }
    catch (err) { setCancelError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <Cols>
      <Col>
        <Card title="รายละเอียด QR">
          <form onSubmit={submit} className="form-col">
            <div className="seg">
              {[['earn', 'สะสมแต้ม'], ['bonus', 'แต้มพิเศษ']].map(([k, l]) => (
                <button key={k} type="button" className={`seg-item${kind === k ? ' on' : ''}`} onClick={() => { setKind(k); setError(''); }}>{l}</button>
              ))}
            </div>
            {kind === 'earn' ? (
              <>
                <Field label="ยอดใช้จ่าย (บาท) *"><input className="input input-lg" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} /></Field>
                <div className="preview"><span>แต้มที่จะได้รับ (โดยประมาณ)</span><b>+{fmt(preview)}</b></div>
                <Field label="เลขที่อ้างอิงใบเสร็จ"><input className="input" value={receipt} maxLength={50} onChange={(e) => setReceipt(e.target.value)} placeholder="เช่น Receipt#00021" /></Field>
              </>
            ) : (
              <Field label="จำนวนแต้มพิเศษ *"><input className="input input-lg" inputMode="numeric" value={points} placeholder="0" onChange={(e) => setPoints(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} /></Field>
            )}
            <Field label="วัน-เวลาหมดอายุของ QR" hint="ไม่กรอก = ใช้ค่าตั้งต้นของร้าน (1 วัน)"><input className="input" type="datetime-local" value={expires} onChange={(e) => setExpires(e.target.value)} /></Field>
            <Field label="หมายเหตุ"><input className="input" value={note} maxLength={250} onChange={(e) => setNote(e.target.value)} placeholder="ระบุ (ไม่บังคับ)" /></Field>
            <Alert>{error}</Alert>
            <div className="btn-row"><button type="submit" className="btn btn-primary btn-grow" disabled={busy}>{busy ? 'กำลังสร้าง...' : 'สร้าง QR Code'}</button></div>
          </form>
        </Card>
      </Col>

      <Col>
        <Card title="QR ที่สร้างแล้ว">
          {last ? (
            <>
              <QrBody q={last} />
              <div className="btn-row">
                <Btn kind="ghost" className="btn-grow" onClick={() => window.print()}>พิมพ์</Btn>
                <Btn kind="danger" className="btn-grow" onClick={() => { setCancelError(''); setAsk(true); }}>ยกเลิก QR นี้</Btn>
              </div>
            </>
          ) : <Empty>กด “สร้าง QR Code” แล้วรูป QR จะแสดงตรงนี้</Empty>}
        </Card>
      </Col>

      <Col>
        <Card title="เทมเพลต">
          {tpl.loading && !tpl.data ? <Spinner /> : tpl.error ? <Alert>{tpl.error}</Alert> : tpl.data.length === 0 ? <Empty>ยังไม่มีเทมเพลต</Empty> : (
            <ul className="rows tpl-list">
              {tpl.data.map((t) => (
                <li key={t.id} className="row">
                  <div className="row-main"><b>{t.name}</b><span>{t.kind === 'earn' ? `สะสมแต้ม · ยอด ${baht(t.amount_baht)}` : `แต้มพิเศษ · ${fmt(t.points)} แต้ม`}</span></div>
                  <Btn kind="ghost" small onClick={() => applyTpl(t)}>ใช้</Btn>
                </li>
              ))}
            </ul>
          )}
          <div className="tpl-save">
            <Field label="บันทึกค่าที่กรอกอยู่เป็นเทมเพลตใหม่">
              <input className="input" value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="ตั้งชื่อ เช่น โปรวันเกิด 10 แต้ม" aria-label="ชื่อเทมเพลต" />
            </Field>
            <Alert>{tplError}</Alert><Alert kind="ok">{ok}</Alert>
            <div className="btn-row"><Btn kind="ghost" className="btn-grow" onClick={saveTpl} disabled={busy}>บันทึกเป็นเทมเพลต</Btn></div>
          </div>
        </Card>
      </Col>

      {ask && last && (
        <Confirm title="ยืนยันยกเลิก QR Code" okLabel="ยกเลิก QR" busy={busy} error={cancelError} onOk={cancelLast} onCancel={() => setAsk(false)}>
          <p className="mono">{last.code}</p><p className="muted">ยกเลิกแล้ว QR นี้จะใช้รับแต้มไม่ได้อีก</p>
        </Confirm>
      )}
    </Cols>
  );
}

function History({ list, onShow, onCancelled }) {
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (list.loading && !list.data) return <Spinner />;
  if (list.error) return <Alert>{list.error}</Alert>;
  if (!list.data.length) return <Empty>ยังไม่มีการสร้าง QR Code</Empty>;
  const cancel = async () => {
    setBusy(true); setError('');
    try { await api.qrCancel(ask.id); onCancelled(ask.id); setAsk(null); list.reload(); }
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
  const [show, setShow] = useState(null);   // QR ที่เปิดดูจากประวัติ (หน้าต่าง)
  const [last, setLast] = useState(null);   // QR ที่เพิ่งสร้าง (แสดงในคอลัมน์กลาง)
  const list = useLoad(() => api.qrList(), []);
  return (
    <>
      <Tabs value={tab} onChange={setTab} items={[['create', 'สร้าง QR Code'], ['history', 'ประวัติการทำรายการ']]} />
      {tab === 'create'
        ? <CreateTab last={last} onCreated={(q) => { setLast(q); list.reload(); }} onCleared={() => { setLast(null); list.reload(); }} />
        : <Card><History list={list} onShow={setShow} onCancelled={(qid) => { if (last && last.id === qid) setLast(null); }} /></Card>}
      {show && <QrView q={show} onClose={() => setShow(null)} />}
    </>
  );
}
