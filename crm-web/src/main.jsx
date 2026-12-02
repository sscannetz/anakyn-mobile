// ═══════════════════════════════════════════════════════════════
// Anakyn CRM — หน้าบ้านพนักงาน
//   /crm/    = แบบ A  เว็บแยก (หัวเว็บ + เมนูแนวนอน · เทา-เหลือง) ตามไฟล์ออกแบบ ui/A-staff-*
//   /crm-d/  = แบบ D  อยู่ในเว็บหลังบ้าน (แถบเมนูแดงเข้ม + กลุ่ม CRM) ตามไฟล์ออกแบบ ui/D-s-*
// หน้าจอข้างในเป็นโค้ดชุดเดียวกัน ต่างกันแค่โครง (Shell) กับสี (app.css)
// ═══════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, getToken, getRole, saveSession, clearSession, setUnauthorizedHandler } from './api';
import { Btn, Field, Alert, go, useRoute, SKIN, setCurrentMember, getCurrentMember } from './ui';
import SearchScreen from './screens/Search';
import RegisterScreen from './screens/Register';
import MemberRoot from './screens/Member';
import QrScreen from './screens/Qr';
import ScanScreen from './screens/Scan';
import OverviewScreen from './screens/Overview';

function Login({ onDone, note }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) { setError('กรุณากรอกอีเมลและรหัสผ่าน'); return; }
    setBusy(true); setError('');
    try {
      const r = await api.login(email.trim().toLowerCase(), password);
      if (!['admin', 'staff'].includes(r.user.role)) throw new Error('บัญชีนี้ไม่มีสิทธิ์ใช้ CRM');
      saveSession(r.token, r.user.role);
      onDone();
    } catch (err) { setError(err.message || 'เข้าสู่ระบบไม่สำเร็จ'); }
    finally { setBusy(false); }
  };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="brand-lg">ANAKYN GEMS</div>
        <div className="brand-sub">CRM · ระบบสมาชิก</div>
        <Alert kind="info">{note}</Alert>
        <Field label="อีเมล"><input className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="รหัสผ่าน"><input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <Alert>{error}</Alert>
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}</button>
        <p className="login-foot">ใช้บัญชีเดียวกับเว็บหลังบ้านของร้าน</p>
      </form>
    </div>
  );
}

// ── แต่ละเส้นทาง: หัวข้อ คำอธิบาย เมนูที่ไฮไลท์ และปุ่มย้อนกลับ ──
const MEMBER_SUBS = {
  rewards:  { nav: 'rewards',  title: 'สิทธิพิเศษ',    sub: 'ใช้สิทธิ์ที่ลูกค้าถืออยู่ หรือแลกรับสิทธิ์ใหม่ด้วยแต้ม' },
  packages: { nav: 'packages', title: 'แพ็กเกจ',       sub: 'ใช้สิทธิ์จากแพ็กเกจที่เปิดไว้ หรือเปิดแพ็กเกจใหม่' },
  tier:     { nav: 'member',   title: 'ระบบสมาชิก',    sub: 'ระดับปัจจุบัน ความคืบหน้า และสิทธิ์ของระดับ' },
  info:     { nav: 'member',   title: 'ข้อมูลสมาชิก',   sub: 'แก้ไขโปรไฟล์ ความยินยอม PDPA และประวัติแต้ม' },
};
function routeMeta(seg) {
  if (seg[0] === 'register') return { nav: 'search', title: 'สมัครสมาชิก', sub: 'กรอกข้อมูลลูกค้าใหม่และขอความยินยอม', back: '/' };
  if (seg[0] === 'm' && seg[1]) {
    const base = `/m/${seg[1]}`; const s = MEMBER_SUBS[seg[2]];
    return s ? { ...s, back: base, memberId: seg[1] }
      : { nav: 'member', title: 'ลูกค้า', sub: 'ให้แต้ม ดูประวัติ และข้อมูลเครื่องประดับ', back: '/', memberId: seg[1] };
  }
  if (seg[0] === 'qr') return { nav: 'qr', title: 'สร้าง QR Code', sub: 'QR สะสมแต้มจากยอดใช้จ่าย หรือแต้มพิเศษ' };
  if (seg[0] === 'scan') return { nav: 'scan', title: 'ใช้โค้ดสิทธิพิเศษ', sub: 'กรอกโค้ดคูปอง / ของรางวัล โดยไม่ต้องค้นหาสมาชิกก่อน' };
  if (seg[0] === 'overview') return { nav: 'overview', title: 'ภาพรวม CRM', sub: 'ตัวเลขสรุปสมาชิกและแต้มตามช่วงวัน' };
  return { nav: 'search', title: 'ค้นหาสมาชิก', sub: 'กรอกเบอร์โทร รหัสสมาชิก หรือชื่อ · หรือสมัครสมาชิกใหม่' };
}
const roleLabel = () => (getRole() === 'admin' ? 'แอดมิน' : 'พนักงาน');

// ═══ แบบ A — เว็บแยก: หัวเว็บ + เมนูแนวนอนด้านบน ═══
const A_NAV = [
  ['search', 'ค้นหา', () => '/'],
  ['member', 'ลูกค้า', (m) => m && `/m/${m}`],
  ['rewards', 'สิทธิพิเศษ', (m) => m && `/m/${m}/rewards`],
  ['packages', 'แพ็กเกจ', (m) => m && `/m/${m}/packages`],
  ['qr', 'สร้าง QR', () => '/qr'],
  ['scan', 'ใช้โค้ด', () => '/scan'],
  ['overview', 'ภาพรวม', () => '/overview'],
];
function ShellA({ meta, member, children, onLogout }) {
  return (
    <div className="shell-a">
      <header className="top">
        <span className="top-brand">ANAKYN CRM<small> · สำนักงานใหญ่</small></span>
        <div className="top-right">
          <span className="top-who">ผู้ใช้งาน: {roleLabel()}</span>
          <a className="btn btn-primary" href="/" title="กลับเว็บหลังบ้าน">ไปหลังบ้าน</a>
          <button type="button" className="btn btn-ghost" data-act="logout" onClick={onLogout}>ออกจากระบบ</button>
        </div>
      </header>
      <nav className="topnav" aria-label="เมนูหลัก">
        {A_NAV.map(([k, label, to]) => {
          const target = to(member);
          return (
            <button key={k} type="button" data-nav={k} className={`topnav-item${meta.nav === k ? ' on' : ''}`} disabled={!target}
              title={target ? undefined : 'ค้นหาสมาชิกก่อน'} onClick={() => go(target)}>{label}</button>
          );
        })}
      </nav>
      <main className="main">
        <div className="page">
          <div className="page-head"><h1>{meta.title}</h1><p>{meta.sub}</p></div>
          {children}
        </div>
      </main>
    </div>
  );
}

// ═══ แบบ D — อยู่ในเว็บหลังบ้าน: แถบเมนูซ้ายชุดเดียวกับเว็บหลังบ้าน + กลุ่ม CRM ═══
// key = ชื่อหน้าของเว็บหลังบ้าน (กดแล้วกลับไปเปิดหน้านั้น) · crm = เส้นทางในหน้า CRM นี้
// ★ ต้องเรียงและตั้งชื่อให้ตรงกับ MENUS ใน src/components/AppShell.jsx
const ic = (hex) => String.fromCodePoint(parseInt(hex, 16));
const D_MENUS = [
  { grp: 'ภาพรวม' },
  { key: 'Home', icon: 'f0a1d', label: 'หน้าหลัก' },
  { key: 'Sale', icon: 'f11d5', label: 'บันทึกขาย' },
  { key: 'Inventory', icon: 'f04fc', label: 'สต๊อกสินค้า' },
  { key: 'Stock', icon: 'f0b8b', label: 'เพิ่มสต๊อกสินค้า' },
  { grp: 'เอกสาร' },
  { key: 'Invoice', icon: 'f0824', label: 'Invoice' },
  { key: 'Quotation', icon: 'f09ee', label: 'ใบเสนอราคา' },
  { key: 'PurchaseOrder', icon: 'f129d', label: 'ใบสั่งซื้อ' },
  { key: 'WorkOrder', icon: 'f1323', label: 'ใบสั่งทำ' },
  { key: 'ServiceOrder', icon: 'f0be0', label: 'ใบสั่งซ่อม' },
  { key: 'Receipt', icon: 'f0116', label: 'ใบเสร็จรับเงิน' },
  { grp: 'CRM' },
  { crm: '/overview', nav: 'overview', icon: 'f07af', label: 'ภาพรวม CRM' },
  { crm: '/', nav: 'front', icon: 'f0935', label: 'ลูกค้าหน้าร้าน' },
  { crm: '/qr', nav: 'qr', icon: 'f0432', label: 'สร้าง QR Code' },
  { crm: '/scan', nav: 'scan', icon: 'f142b', label: 'ใช้โค้ดสิทธิพิเศษ' },
  { grp: 'อื่น ๆ' },
  { key: 'Summary', icon: 'f154e', label: 'สรุปรายงาน' },
  { key: 'AddUser', icon: 'f1371', label: 'จัดการผู้ใช้', adminOnly: true },
];
// กลับไปเว็บหลังบ้านแล้วเปิดหน้าที่เลือก (App.js ของเว็บหลังบ้านอ่านค่านี้ตอนเปิด)
const openBackOffice = (key) => {
  try { if (key && key !== 'Home') sessionStorage.setItem('anakyn_goto', key); } catch (_) { /* เปิดหน้าหลักแทน */ }
  window.location.href = '/';
};
function ShellD({ meta, children, onLogout }) {
  const [open, setOpen] = useState(false);
  const role = getRole();
  const front = ['search', 'member', 'rewards', 'packages'].includes(meta.nav);
  const isOn = (m) => (m.nav === 'front' ? front : m.nav === meta.nav);
  const today = new Date().toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <div className="shell-d">
      <div className={`dscrim${open ? ' open' : ''}`} onClick={() => setOpen(false)} />
      <aside className={`dside${open ? ' open' : ''}`} aria-label="เมนูหลัก">
        <div className="dside-top"><img src="img/logo-light.png" alt="ANAKYN GEMS" /></div>
        <nav className="dside-nav">
          {D_MENUS.filter((m) => !m.adminOnly || role === 'admin').map((m, i) => (m.grp
            ? <div key={`g${i}`} className="dside-grp">{m.grp}</div>
            : (
              <button key={m.label} type="button" data-nav={m.nav} className={`dside-item${m.crm && isOn(m) ? ' on' : ''}`}
                onClick={() => { setOpen(false); if (m.crm) go(m.crm); else openBackOffice(m.key); }}>
                <span className="mci" aria-hidden="true">{ic(m.icon)}</span><span>{m.label}</span>
              </button>
            )))}
        </nav>
        <div className="dside-foot">
          <div className="dside-av">{role === 'admin' ? 'A' : 'S'}</div>
          <div className="dside-who"><b>{roleLabel()}</b><span>Anakyn Gems</span></div>
          <button type="button" className="dside-out" data-act="logout" onClick={onLogout} aria-label="ออกจากระบบ" title="ออกจากระบบ"><span className="mci" aria-hidden="true">{ic('f0343')}</span></button>
        </div>
      </aside>
      <div className="dmain">
        <header className="dhead">
          <button type="button" className="dhead-btn only-narrow" onClick={() => setOpen(true)} aria-label="เมนู"><span className="mci" aria-hidden="true">{ic('f035c')}</span></button>
          {meta.back && <button type="button" className="dhead-btn" onClick={() => go(meta.back)} aria-label="ย้อนกลับ"><span className="mci" aria-hidden="true">{ic('f004d')}</span></button>}
          <div className="dhead-title"><h1>{meta.title}</h1><span>{today}</span></div>
        </header>
        <main className="main">
          <div className="page">
            {(meta.nav === 'search') && (
              <div className="tabs page-tabs">
                <button type="button" className={`tab${meta.title === 'ค้นหาสมาชิก' ? ' on' : ''}`} onClick={() => go('/')}>ค้นหาสมาชิก</button>
                <button type="button" className={`tab${meta.title === 'สมัครสมาชิก' ? ' on' : ''}`} onClick={() => go('/register')}>สมัครสมาชิก</button>
              </div>
            )}
            <p className="page-sub">{meta.sub}</p>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

function App() {
  const [authed, setAuthed] = useState(() => !!getToken());
  const [note, setNote] = useState('');
  const path = useRoute();

  useEffect(() => {
    setUnauthorizedHandler(() => { setNote('หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่'); setAuthed(false); });
  }, []);

  if (!authed) return <Login note={note} onDone={() => { setNote(''); setAuthed(true); }} />;
  if (getRole() === 'partner') {
    return <div className="login-wrap"><div className="login-card"><div className="brand-lg">ANAKYN GEMS</div>
      <Alert>บัญชี Partner ไม่มีสิทธิ์ใช้ CRM</Alert><Btn kind="ghost" block onClick={() => { clearSession(); setAuthed(false); }}>เข้าสู่ระบบด้วยบัญชีอื่น</Btn></div></div>;
  }

  const logout = () => { clearSession(); setCurrentMember(null); setNote(''); setAuthed(false); go('/'); };
  const seg = path.split('?')[0].split('/').filter(Boolean);   // ['m', id, 'earn']
  const query = new URLSearchParams(path.split('?')[1] || '');

  let screen;
  if (seg[0] === 'register') screen = <RegisterScreen phone={query.get('phone') || ''} />;
  else if (seg[0] === 'm' && seg[1]) screen = <MemberRoot key={seg[1]} id={seg[1]} sub={seg[2] || ''} />;
  else if (seg[0] === 'qr') screen = <QrScreen />;
  else if (seg[0] === 'scan') screen = <ScanScreen />;
  else if (seg[0] === 'overview') screen = <OverviewScreen />;
  else screen = <SearchScreen />;

  const meta = routeMeta(seg);
  if (meta.memberId) setCurrentMember(meta.memberId);
  return SKIN === 'd'
    ? <ShellD meta={meta} onLogout={logout}>{screen}</ShellD>
    : <ShellA meta={meta} member={getCurrentMember()} onLogout={logout}>{screen}</ShellA>;
}

createRoot(document.getElementById('root')).render(<App />);
