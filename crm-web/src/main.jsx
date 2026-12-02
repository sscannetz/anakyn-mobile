// ═══════════════════════════════════════════════════════════════
// Anakyn CRM — หน้าบ้านพนักงาน (เปิดที่ /crm/)
// โครงหน้าและลำดับการใช้งานตาม ChocoCRM ที่พนักงานใช้อยู่ (แบบ A)
// ═══════════════════════════════════════════════════════════════
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, getToken, getRole, saveSession, clearSession, setUnauthorizedHandler } from './api';
import { Icon, Btn, Field, Alert, go, useRoute } from './ui';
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

const NAV = [
  ['/', 'search', 'ทำรายการ'],
  ['/overview', 'chart', 'ภาพรวม'],
];

function Shell({ path, children, onLogout }) {
  const active = (p) => (p === '/' ? !path.startsWith('/overview') : path.startsWith(p));
  return (
    <div className="shell">
      <aside className="side">
        <div className="side-brand"><span>ANAKYN</span><small>CRM</small></div>
        <nav className="side-nav">
          {NAV.map(([p, icon, label]) => (
            <button key={p} type="button" className={`side-item${active(p) ? ' on' : ''}`} onClick={() => go(p)}>
              <Icon name={icon} size={22} /><span>{label}</span>
            </button>
          ))}
          <a className="side-item" href="/" title="กลับเว็บหลังบ้าน"><Icon name="home" size={22} /><span>หลังบ้าน</span></a>
        </nav>
        <button type="button" className="side-item side-out" onClick={onLogout}><Icon name="logout" size={22} /><span>ออกจากระบบ</span></button>
      </aside>
      <main className="main">{children}</main>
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

  const logout = () => { clearSession(); setNote(''); setAuthed(false); go('/'); };
  const seg = path.split('?')[0].split('/').filter(Boolean);   // ['m', id, 'earn']
  const query = new URLSearchParams(path.split('?')[1] || '');

  let screen;
  if (seg[0] === 'register') screen = <RegisterScreen phone={query.get('phone') || ''} />;
  else if (seg[0] === 'm' && seg[1]) screen = <MemberRoot key={seg[1]} id={seg[1]} sub={seg[2] || ''} />;
  else if (seg[0] === 'qr') screen = <QrScreen />;
  else if (seg[0] === 'scan') screen = <ScanScreen />;
  else if (seg[0] === 'overview') screen = <OverviewScreen />;
  else screen = <SearchScreen />;

  return <Shell path={path} onLogout={logout}>{screen}</Shell>;
}

createRoot(document.getElementById('root')).render(<App />);
