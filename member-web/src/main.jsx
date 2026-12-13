// ═══════════════════════════════════════════════════════════════
// Anakyn Gems — เว็บสมาชิก (ลูกค้าใช้เอง) · แบบ A ตามไฟล์ออกแบบ ui/A-cust-*-m
// main.jsx = โครงหน้า + เข้าสู่ระบบด้วย LINE + สมัคร/ผูกเบอร์ · หน้าของสมาชิกอยู่ใน screens.jsx
// ═══════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, session, setExpiredHandler } from './api';
import { Btn, Card, Field, Alert, Spinner, Sheet, go, useRoute, useLoad, fmt, SOON } from './ui';
import { Home, Rewards, RewardDetail, Services, Account, History, MemberCard, Policy } from './screens';

const rand = () => Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');

// พาไปหน้าเข้าสู่ระบบของ LINE — state กันคนอื่นส่งลิงก์ปลอมมาให้กด · nonce ให้ระบบหลังบ้านตรวจว่าคำตอบเป็นของรอบนี้
function toLine(cfg) {
  const state = rand(), nonce = rand();
  session.set('line_state', state); session.set('line_nonce', nonce);
  const q = new URLSearchParams({ response_type: 'code', client_id: cfg.line_client_id, redirect_uri: cfg.redirect_uri, state, scope: 'profile openid', nonce, bot_prompt: 'normal' });
  window.location.href = `https://access.line.me/oauth2/v2.1/authorize?${q}`;
}

function Login({ cfg, note }) {
  const [sheet, setSheet] = useState(false);
  const ready = cfg && cfg.line_ready;
  return (
    <div className="login">
      <div className="lang"><button type="button" className="on">TH</button><button type="button" disabled title={SOON}>EN</button></div>
      <div className="card login-card">
        <div className="logo"><b>ANAKYN</b><span>GEMS</span></div>
        <Alert kind="info">{note}</Alert>
        {cfg && !ready && <Alert kind="info">ยังไม่เปิดให้เข้าสู่ระบบด้วย LINE</Alert>}
        <Btn kind="line" block disabled={!ready} onClick={() => toLine(cfg)}>เข้าสู่ระบบผ่าน LINE</Btn>
        <div className="or"><span>หรือ</span></div>
        <Btn kind="ghost" block disabled={!ready} onClick={() => setSheet(true)}>สมาชิกใหม่ สมัครสมาชิกที่นี่</Btn>
      </div>
      <p className="foot">ANAKYN GEMS · Membership</p>
      {sheet && (
        <Sheet title="เลือกช่องทางการสมัครสมาชิก" onClose={() => setSheet(false)}>
          <Btn kind="line" block onClick={() => toLine(cfg)}>สมัครสมาชิกผ่าน LINE</Btn>
          <p className="hint">ระบบจะพาไปเข้าสู่ระบบ LINE ก่อน แล้วกลับมากรอกข้อมูลส่วนตัว</p>
        </Sheet>
      )}
    </div>
  );
}

// สมัครสมาชิก / ผูกสมาชิกเดิม — หลังล็อกอิน LINE แล้ว · ต้องยืนยันเบอร์ด้วยรหัส SMS ก่อนเสมอ
function Register({ cfg, lineName, onDone, onCancel }) {
  const [f, setF] = useState({ phone: '', first_name: '', last_name: '', gender: '', birth_date: '', accept_terms: false, marketing_consent: false });
  const [step, setStep] = useState('form');   // form → otp
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const digits = f.phone.replace(/\D/g, '');
  const sendOtp = async () => {
    setError(''); setInfo('');
    if (!/^0[689]\d{8}$/.test(digits)) return setError('กรุณากรอกเบอร์มือถือ 10 หลักให้ถูกต้อง');
    if (!f.first_name.trim() || !f.last_name.trim()) return setError('กรุณากรอกชื่อและนามสกุล');
    if (!f.birth_date) return setError('กรุณากรอกวันเกิด');
    if (!f.accept_terms) return setError('กรุณาอ่านและรับทราบประกาศความเป็นส่วนตัวก่อน');
    setBusy(true);
    try { await api.otpRequest(digits); setStep('otp'); setOtp(''); setInfo(`ส่งรหัสยืนยัน 6 หลักไปที่ ${digits.slice(0, 3)}-xxx-${digits.slice(6)} แล้ว (ใช้ได้ 5 นาที)`); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const submit = async () => {
    setError('');
    if (!/^\d{6}$/.test(otp)) return setError('กรุณากรอกรหัสยืนยัน 6 หลัก');
    setBusy(true);
    try { const r = await api.register({ ...f, phone: digits, otp }); session.setPending(null); session.setToken(r.token); onDone(r.linked ? 'ผูกบัญชี LINE กับสมาชิกเดิมแล้ว แต้มเดิมของคุณอยู่ครบ' : 'สมัครสมาชิกสำเร็จ ยินดีต้อนรับ'); }
    catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <div className="page">
      <Card title="สมัครสมาชิก">
        <p className="center muted">เลือกช่องทางการสมัครสมาชิก</p>
        <div className="line-ok">เข้าสู่ระบบ LINE แล้ว{lineName ? `: ${lineName}` : ''}</div>
      </Card>
      {step === 'form' ? (
        <Card title="ข้อมูลส่วนตัว">
          <Field label="เบอร์โทรศัพท์ *"><input className="input" inputMode="tel" autoComplete="tel" placeholder="เบอร์โทรศัพท์" value={f.phone} onChange={set('phone')} /></Field>
          <div className="grid2">
            <Field label="ชื่อจริง *"><input className="input" placeholder="ระบุข้อมูล" autoComplete="given-name" value={f.first_name} onChange={set('first_name')} maxLength={80} /></Field>
            <Field label="นามสกุล *"><input className="input" placeholder="ระบุข้อมูล" autoComplete="family-name" value={f.last_name} onChange={set('last_name')} maxLength={80} /></Field>
          </div>
          <Field label="เพศ *"><select className="input" value={f.gender} onChange={set('gender')}><option value="">ไม่ระบุ</option><option value="female">หญิง</option><option value="male">ชาย</option><option value="unspecified">ไม่ต้องการระบุ</option></select></Field>
          <Field label="วัน/เดือน/ปีเกิด *"><input className="input" type="date" value={f.birth_date} onChange={set('birth_date')} max={new Date().toISOString().slice(0, 10)} /></Field>
          <label className="check"><input type="checkbox" checked={f.accept_terms} onChange={set('accept_terms')} /><span>ข้าพเจ้าได้อ่านและรับทราบประกาศความเป็นส่วนตัวสำหรับสมาชิก *</span></label>
          <label className="check"><input type="checkbox" checked={f.marketing_consent} onChange={set('marketing_consent')} /><span>ยินยอมรับข่าวสาร โปรโมชัน และสิทธิพิเศษ (ไม่บังคับ)</span></label>
          <p className="hint">{cfg && cfg.welcome_points ? `สมัครครั้งแรกรับ ${fmt(cfg.welcome_points)} แต้มต้อนรับ · ` : ''}ถ้าเคยสมัครที่หน้าร้านด้วยเบอร์นี้ ระบบจะผูกแต้มเดิมให้อัตโนมัติ · ระบบจะส่งรหัสยืนยันทาง SMS ไปที่เบอร์นี้</p>
          <Alert>{error}</Alert>
          <div className="btn-row">
            <Btn kind="ghost" grow onClick={() => window.open('#/policy', '_blank', 'noopener')}>อ่านนโยบายความเป็นส่วนตัว</Btn>
            <Btn grow onClick={sendOtp} disabled={busy}>{busy ? 'กำลังส่งรหัส...' : 'ลงทะเบียน'}</Btn>
          </div>
        </Card>
      ) : (
        <Card title="ยืนยันเบอร์โทร">
          <Alert kind="ok">{info}</Alert>
          <Field label="รหัสยืนยัน 6 หลัก"><input className="input otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} /></Field>
          <Alert>{error}</Alert>
          <div className="btn-row">
            <Btn kind="ghost" grow onClick={() => { setStep('form'); setError(''); setInfo(''); }} disabled={busy}>แก้ไขข้อมูล</Btn>
            <Btn grow onClick={submit} disabled={busy}>{busy ? 'กำลังตรวจสอบ...' : 'ยืนยัน'}</Btn>
          </div>
          <button type="button" className="link" onClick={sendOtp} disabled={busy}>ขอรหัสใหม่</button>
        </Card>
      )}
      <Btn kind="ghost" block onClick={onCancel}>กลับ</Btn>
    </div>
  );
}

// ── โครงหน้าของสมาชิก: หัว + เนื้อหา + แถบเมนูล่าง 4 ส่วน (ตาม ChocoCRM) ──
const NAV = [['home', 'หน้าหลัก', '/'], ['rewards', 'สิทธิพิเศษ', '/rewards'], ['services', 'แพ็กเกจ', '/services'], ['account', 'โปรไฟล์', '/account']];
function Shell({ label, nav, children }) {
  return (
    <div className="shell">
      <header className="top"><b>ANAKYN GEMS</b><span>{label}</span></header>
      <main className="page">{children}</main>
      <nav className="tabbar" aria-label="เมนูหลัก">
        {NAV.map(([k, l, to]) => <button key={k} type="button" data-nav={k} className={nav === k ? 'on' : ''} onClick={() => go(to)}>{l}</button>)}
      </nav>
    </div>
  );
}

function Member({ seg, flash, clearFlash, onLogout }) {
  const me = useLoad(() => api.me(), []);
  // เปลี่ยนหน้า หรือกลับมาเปิดแท็บนี้ → โหลดแต้มและข้อมูลใหม่ (ลูกค้าอาจเพิ่งได้แต้มที่ร้านขณะเปิดเว็บค้างไว้)
  const key = seg.join('/'); const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } me.reload(); clearFlash(); }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = () => { if (document.visibilityState === 'visible') me.reload(); };
    document.addEventListener('visibilitychange', h); return () => document.removeEventListener('visibilitychange', h);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  if (me.loading && !me.data) return <div className="center-screen"><Spinner /></div>;
  if (!me.data) return <div className="center-screen"><Alert>{me.error}</Alert><Btn kind="ghost" onClick={me.reload}>ลองใหม่</Btn></div>;
  const p = { me: me.data, reload: me.reload };
  const PAGES = {
    '': ['home', `สวัสดี ${me.data.member.full_name}`, <Home {...p} />],
    rewards: ['rewards', 'สิทธิพิเศษ', <Rewards {...p} tab={seg[1]} />],
    reward: ['rewards', 'รายละเอียดสิทธิ์', <RewardDetail {...p} kind={seg[1]} id={seg[2]} key={seg.join('/')} />],
    services: ['services', 'แพ็กเกจ', <Services {...p} />],
    account: ['account', 'โปรไฟล์', <Account {...p} onLogout={onLogout} />],
    history: ['account', 'ประวัติแต้มทั้งหมด', <History {...p} />],
    card: ['account', 'บัตรสมาชิก', <MemberCard {...p} />],
    policy: ['account', 'นโยบายความเป็นส่วนตัว', <Policy />],
  };
  const [nav, label, screen] = PAGES[seg[0] || ''] || PAGES[''];
  return (
    <Shell label={label} nav={nav}>
      {flash && <div className="alert alert-ok" role="status" onClick={clearFlash}>{flash}</div>}
      {screen}
    </Shell>
  );
}

function App() {
  const cfg = useLoad(() => api.config(), []);
  const [authed, setAuthed] = useState(() => !!session.token());
  const [pending, setPending] = useState(() => !!session.pending());
  const [note, setNote] = useState('');
  const [flash, setFlash] = useState('');
  const [busy, setBusy] = useState(() => new URLSearchParams(window.location.search).has('code') || new URLSearchParams(window.location.search).has('error'));
  const path = useRoute();
  const seg = path.split('?')[0].split('/').filter(Boolean);

  useEffect(() => { setExpiredHandler((msg) => { setNote(msg); setAuthed(false); }); }, []);
  // กลับมาจาก LINE พร้อม ?code=...&state=... → ตรวจ state แล้วส่ง code ให้ระบบหลังบ้านแลกเป็นตัวตน
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!q.has('code') && !q.has('error')) return;
    const code = q.get('code'), state = q.get('state'), want = session.get('line_state'), nonce = session.get('line_nonce');
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);   // เอา code ออกจากที่อยู่ทันที
    session.set('line_state', null); session.set('line_nonce', null);
    if (!code || !state || !want || state !== want || !nonce) { setNote(q.has('error') ? 'ยกเลิกการเข้าสู่ระบบด้วย LINE' : 'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่'); setBusy(false); return; }
    api.lineLogin(code, nonce).then((r) => {
      if (r.token) { session.setToken(r.token); session.setPending(null); setPending(false); setAuthed(true); go('/'); }
      else { session.setPending(r.pending); session.set('line_name', r.name || ''); setPending(true); }
    }).catch((e) => setNote(e.message)).finally(() => setBusy(false));
  }, []);

  if (seg[0] === 'policy' && !authed) return <div className="page solo"><Policy /></div>;   // เปิดอ่านได้โดยไม่ต้องล็อกอิน (ลิงก์จากหน้าสมัคร)
  if (busy || (cfg.loading && !cfg.data)) return <div className="center-screen"><Spinner label="กำลังเข้าสู่ระบบ..." /></div>;
  if (cfg.error && !cfg.data) return <div className="center-screen"><div className="card login-card"><div className="logo"><b>ANAKYN</b><span>GEMS</span></div><Alert kind="info">{cfg.error === 'เว็บสมาชิกยังไม่เปิดใช้' ? 'เว็บสมาชิกยังไม่เปิดใช้' : cfg.error}</Alert></div></div>;
  const logout = () => { session.setToken(null); session.setPending(null); setAuthed(false); setPending(false); setNote(''); setFlash(''); go('/'); };
  if (authed) return <Member seg={seg} flash={flash} clearFlash={() => setFlash('')} onLogout={logout} />;
  if (pending) return <Register cfg={cfg.data} lineName={session.get('line_name')} onDone={(msg) => { setPending(false); setAuthed(true); setFlash(msg); go('/'); }} onCancel={logout} />;
  return <Login cfg={cfg.data} note={note} />;
}

createRoot(document.getElementById('root')).render(<App />);
