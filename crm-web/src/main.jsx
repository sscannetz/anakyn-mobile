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
import { MembersList, MembersIO, PdpaAdmin } from './screens/AdminMembers';
import MemberDetail from './screens/AdminMember';
import { PointsScreen, WelcomeScreen, RewardsAdmin, RewardEdit, PackagesAdmin } from './screens/AdminSetup';
import { ReportsScreen, AuditScreen, FollowupScreen, ClosedScreen } from './screens/AdminMisc';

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

// ── แต่ละเส้นทาง: หัวข้อ คำอธิบาย เมนูที่ไฮไลท์ แท็บย่อย และปุ่มย้อนกลับ ──
//   area  = 'front' หน้าพนักงาน / 'admin' หลังบ้าน CRM   (แบบ A ใช้เลือกแถบเมนู)
//   nav   = เมนูของหน้าพนักงานแบบ A ที่ไฮไลท์          menu = เมนูกลุ่ม CRM ที่ไฮไลท์ (แบบ D และหลังบ้านแบบ A)
const TABS = {
  front: [['/', 'ค้นหาสมาชิก'], ['/register', 'สมัครสมาชิก'], ['/followup', 'ติดตามลูกค้า'], ['/qr', 'สร้าง QR Code'], ['/scan', 'ใช้โค้ดสิทธิพิเศษ']],
  members: [['/members', 'รายชื่อสมาชิก'], ['/members/import', 'นำเข้าข้อมูล', 1], ['/members/pdpa', 'แบบฟอร์มและ PDPA', 1]],
  points: [['/points', 'แต้มและระดับสมาชิก'], ['/points/welcome', 'แต้มต้อนรับและ QR']],
  rewards: [['/rewards', 'สิทธิพิเศษ'], ['/rewards/packages', 'แพ็กเกจ'], ['/rewards/promos', 'โปรโมชัน']],
  reports: [['/reports', 'รายงาน'], ['/reports/ai', 'ผู้ช่วย AI']],
  settings: [['/settings', 'การเชื่อมต่อ'], ['/settings/memberapp', 'เว็บสมาชิก'], ['/settings/audit', 'สิทธิ์และประวัติการใช้งาน'], ['/settings/commission', 'คอมมิชชัน']],
};
// หน้าหลังบ้าน CRM: เส้นทาง → [เมนู, หัวข้อ, คำอธิบาย, เฉพาะแอดมิน, หน้าจอ, แท็บที่ไฮไลท์และปุ่มย้อนกลับ (เฉพาะหน้าย่อยที่เปิดจากหน้ารายการ)]
const ADMIN_PAGES = {
  members: ['members', 'รายชื่อสมาชิก', 'ค้นหา กรอง และเปิดดูสมาชิก', 0, () => <MembersList />],
  'members/v': ['members', 'ข้อมูลสมาชิกแบบละเอียด', 'โปรไฟล์ กิจกรรม และการปรับแต้ม', 0, (seg) => <MemberDetail key={seg[2]} id={seg[2]} />, '/members'],   // #/members/v/<id>
  'members/import': ['members', 'นำเข้าข้อมูล', 'นำเข้าสมาชิกและแต้มจากไฟล์ และส่งออกรายชื่อสมาชิก', 1, () => <MembersIO />],
  'members/pdpa': ['members', 'แบบฟอร์มและ PDPA', 'ประกาศความเป็นส่วนตัวและจำนวนผู้รับทราบ', 1, () => <PdpaAdmin />],
  points: ['points', 'แต้มและระดับสมาชิก', 'กติกาการได้แต้ม และเกณฑ์ของระดับสมาชิก', 1, () => <PointsScreen />],
  'points/welcome': ['points', 'แต้มต้อนรับและ QR', 'กิจกรรมต้อนรับ และ QR สะสมแต้ม', 1, () => <WelcomeScreen />],
  rewards: ['rewards', 'สิทธิพิเศษ', 'ของรางวัล คูปอง และสมาร์ทโค้ด', 1, () => <RewardsAdmin />],
  'rewards/edit': ['rewards', 'สร้าง / แก้ไขสิทธิพิเศษ', 'ข้อมูล การแลก และวันหมดอายุ', 1, (seg) => <RewardEdit key={seg[2]} id={seg[2]} />, '/rewards'],   // #/rewards/edit/new หรือ <id>
  'rewards/packages': ['rewards', 'แพ็กเกจ', 'แพ็กเกจบริการแบบนับครั้ง', 1, () => <PackagesAdmin />],
  'rewards/promos': ['rewards', 'โปรโมชัน', 'ส่วนลดทั้งบิลและโปรโมชันอัตโนมัติ', 1, () => <ClosedScreen k="promos" />],
  notify: ['notify', 'การแจ้งเตือน', 'แจ้งเตือนอัตโนมัติและส่งข้อความถึงกลุ่มลูกค้า', 1, () => <ClosedScreen k="notify" />],
  reports: ['reports', 'รายงาน CRM', 'รายงานสำเร็จรูปและตัวสร้างกราฟ', 1, () => <ReportsScreen />],
  'reports/ai': ['reports', 'ผู้ช่วย AI', 'ถามข้อมูลลูกค้าเป็นภาษาไทย', 1, () => <ClosedScreen k="ai" />],
  settings: ['settings', 'การเชื่อมต่อ', 'LINE SMS อีเมล Marketplace และระบบร้าน', 1, () => <ClosedScreen k="integrations" />],
  'settings/memberapp': ['settings', 'เว็บสมาชิก', 'ปรับหน้าตาเว็บที่ลูกค้าใช้', 1, () => <ClosedScreen k="memberapp" />],
  'settings/audit': ['settings', 'พนักงานและสิทธิ์', 'สิทธิ์ของแต่ละบทบาท และประวัติการตั้งค่า', 1, () => <AuditScreen />],
  'settings/commission': ['settings', 'คอมมิชชัน', 'ชุดคอมมิชชันและสรุปยอด', 1, () => <ClosedScreen k="commission" />],
  'settings/shop': ['settings', 'ตั้งค่าร้าน', 'ข้อมูลร้าน สาขา ใบเสร็จ และช่องทางชำระเงิน', 1, () => <ClosedScreen k="shop" />],   // มีเฉพาะในแบบ A
};
// ── แบบ A: หลังบ้านจัดเมนู 13 อันตามไฟล์ออกแบบ ui/A-back-* (หน้าจอชุดเดียวกับแบบ D แต่จัดกลุ่มคนละแบบ) ──
//   [คีย์, ชื่อ, เป้าหมาย, เฉพาะแอดมิน] · เป้าหมาย = เส้นทางในหน้านี้ / 'bo:ชื่อหน้า' = หน้าของเว็บหลังบ้านร้าน / null = เว็บจอง
const A_MENUS = [
  ['overview', 'ภาพรวม', '/overview', 0], ['members', 'ข้อมูลสมาชิก', '/members', 0], ['account', 'บัญชี', '/points', 1], ['created', 'รายการที่สร้าง', '/rewards', 1],
  ['app', 'แอปพลิเคชัน', '/settings/memberapp', 1], ['reports', 'รายงาน', '/reports', 1], ['activity', 'กิจกรรม', '/points/welcome', 1], ['stock', 'คลัง', 'bo:Inventory', 0],
  ['notify', 'การแจ้งเตือน', '/notify', 1], ['promos', 'โปรโมชัน', '/rewards/promos', 1], ['sales', 'การขาย', 'bo:Receipt', 0], ['booking', 'การจอง', null, 0], ['ai', 'ผู้ช่วย AI', '/reports/ai', 1],
];
const A_TABS = {
  members: TABS.members,
  account: [['/points', 'แต้มและระดับสมาชิก'], ['/settings/audit', 'พนักงานและสิทธิ์'], ['/settings/commission', 'คอมมิชชัน'], ['/settings/shop', 'ตั้งค่าร้าน'], ['/settings', 'การเชื่อมต่อ']],
  created: [['/rewards', 'สิทธิพิเศษ'], ['/rewards/packages', 'แพ็กเกจ'], ['bo:Inventory', 'สินค้า']],
};
const A_OF = { members: 'members', 'members/v': 'members', 'rewards/edit': 'created', 'members/import': 'members', 'members/pdpa': 'members', points: 'account', 'settings/audit': 'account', 'settings/commission': 'account',
  'settings/shop': 'account', settings: 'account', rewards: 'created', 'rewards/packages': 'created', 'settings/memberapp': 'app', reports: 'reports', 'points/welcome': 'activity',
  notify: 'notify', 'rewards/promos': 'promos', 'reports/ai': 'ai' };
const BOOKING_URL = 'https://reserve.anakyngems.com/admin';   // หลังบ้านของเว็บจองเดิม (เมนู "การจอง" เปิดหน้านี้ในแท็บใหม่)
const openBooking = () => window.open(BOOKING_URL, '_blank', 'noopener');

const MEMBER_SUBS = {
  rewards:  { nav: 'rewards',  title: 'สิทธิพิเศษ',    sub: 'ใช้สิทธิ์ที่ลูกค้าถืออยู่ หรือแลกรับสิทธิ์ใหม่ด้วยแต้ม' },
  packages: { nav: 'packages', title: 'แพ็กเกจ',       sub: 'ใช้สิทธิ์จากแพ็กเกจที่เปิดไว้ หรือเปิดแพ็กเกจใหม่' },
  tier:     { nav: 'member',   title: 'ระบบสมาชิก',    sub: 'ระดับปัจจุบัน ความคืบหน้า และสิทธิ์ของระดับ' },
  info:     { nav: 'member',   title: 'ข้อมูลสมาชิก',   sub: 'แก้ไขโปรไฟล์ ความยินยอม PDPA และประวัติแต้ม' },
};
function routeMeta(seg) {
  const front = (m) => ({ area: 'front', menu: 'front', ...m });
  const key = seg.slice(0, 2).join('/');
  const ap = ADMIN_PAGES[key] || ADMIN_PAGES[seg[0]];
  if (ap) {
    const k = ADMIN_PAGES[key] ? key : seg[0]; const am = A_OF[k];
    return { area: 'admin', menu: SKIN === 'a' ? am : ap[0], title: ap[1], sub: ap[2], adminOnly: !!ap[3], screen: ap[4], tabs: SKIN === 'a' ? A_TABS[am] : TABS[ap[0]], tab: ap[5] || `/${k}`, back: ap[5] };
  }
  if (seg[0] === 'overview') return { area: 'admin', menu: 'overview', title: 'ภาพรวม CRM', sub: 'ตัวเลขสรุปสมาชิกและแต้มตามช่วงวัน' };
  if (seg[0] === 'register') return front({ nav: 'search', title: 'สมัครสมาชิก', sub: 'กรอกข้อมูลลูกค้าใหม่และขอความยินยอม', back: '/', tabs: TABS.front, tab: '/register' });
  if (seg[0] === 'm' && seg[1]) {
    const base = `/m/${seg[1]}`; const s = MEMBER_SUBS[seg[2]];
    return front(s ? { ...s, back: base, memberId: seg[1] }
      : { nav: 'member', title: 'ลูกค้า', sub: 'ให้แต้ม ดูประวัติ และข้อมูลเครื่องประดับ', back: '/', memberId: seg[1] });
  }
  if (seg[0] === 'followup') return front({ nav: 'followup', title: 'ติดตามลูกค้า', sub: 'ลูกค้าที่ควรติดต่อ: วันเกิด วันครบรอบ หายไปนาน สิทธิ์หรือระดับใกล้หมดอายุ', tabs: TABS.front, tab: '/followup' });
  if (seg[0] === 'qr') return front({ nav: 'qr', title: 'สร้าง QR Code', sub: 'QR สะสมแต้มจากยอดใช้จ่าย หรือแต้มพิเศษ', tabs: TABS.front, tab: '/qr' });
  if (seg[0] === 'scan') return front({ nav: 'scan', title: 'ใช้โค้ดสิทธิพิเศษ', sub: 'กรอกโค้ดคูปอง / ของรางวัล โดยไม่ต้องค้นหาสมาชิกก่อน', tabs: TABS.front, tab: '/scan' });
  return front({ nav: 'search', title: 'ค้นหาสมาชิก', sub: 'กรอกเบอร์โทร รหัสสมาชิก หรือชื่อ · หรือสมัครสมาชิกใหม่', tabs: TABS.front, tab: '/' });
}
// แท็บย่อยของหน้า (แอดมินเห็นครบ · พนักงานไม่เห็นแท็บที่เป็นของแอดมิน)
function PageTabs({ meta }) {
  if (!meta.tabs) return null;
  const tabs = meta.tabs.filter((t) => !t[2] || getRole() === 'admin');
  if (tabs.length < 2) return null;
  return <div className="tabs page-tabs">{tabs.map(([p, label]) => <button key={p} type="button" className={`tab${meta.tab === p ? ' on' : ''}`} onClick={() => goTarget(p)}>{label}</button>)}</div>;
}
// เมนูกลุ่ม CRM ของหลังบ้าน (ใช้ทั้งแถบซ้ายแบบ D และแถบบนของหลังบ้านแบบ A) — [คีย์, ชื่อ, เส้นทาง, เฉพาะแอดมิน, ไอคอน]
const CRM_MENUS = [
  ['overview', 'ภาพรวม CRM', '/overview', 0, 'f07af'], ['front', 'ลูกค้าหน้าร้าน', '/', 0, 'f0935'], ['members', 'สมาชิก', '/members', 0, 'f0b58'],
  ['points', 'แต้มและระดับ', '/points', 1, 'f09a4'], ['rewards', 'สิทธิพิเศษ', '/rewards', 1, 'f02a1'], ['notify', 'การแจ้งเตือน', '/notify', 1, 'f009c'],
  ['booking', 'การจอง', null, 0, 'f16e1'], ['reports', 'รายงาน CRM', '/reports', 1, 'f012a'], ['settings', 'ตั้งค่า CRM', '/settings', 1, 'f08bb'],
];
const crmMenus = () => CRM_MENUS.filter((m) => !m[3] || getRole() === 'admin');
// ไปตามเป้าหมายของเมนู/แท็บ: เส้นทางในหน้านี้ · 'bo:ชื่อหน้า' = กลับไปเปิดหน้านั้นในเว็บหลังบ้านร้าน · ว่าง = เว็บจอง
const goTarget = (t) => { if (!t) openBooking(); else if (t.startsWith('bo:')) openBackOffice(t.slice(3)); else go(t); };
const pickMenu = (m) => goTarget(m[2]);
const aMenus = () => A_MENUS.filter((m) => !m[3] || getRole() === 'admin');
const roleLabel = () => (getRole() === 'admin' ? 'แอดมิน' : 'พนักงาน');

// ═══ แบบ A — เว็บแยก: หัวเว็บ + เมนูแนวนอนด้านบน (หน้าพนักงาน กับ หลังบ้าน CRM สลับกันด้วยปุ่มในหัวเว็บ) ═══
const A_NAV = [
  ['search', 'ค้นหา', () => '/'],
  ['member', 'ลูกค้า', (m) => m && `/m/${m}`],
  ['sale', 'ขาย', () => 'bo:Sale'],
  ['rewards', 'สิทธิพิเศษ', (m) => m && `/m/${m}/rewards`],
  ['packages', 'แพ็กเกจ', (m) => m && `/m/${m}/packages`],
  ['booking', 'การจอง', () => ''],
  ['followup', 'ติดตาม', () => '/followup'],
  ['qr', 'สร้าง QR', () => '/qr'],
  ['scan', 'ใช้โค้ด', () => '/scan'],
];
function ShellA({ meta, member, children, onLogout }) {
  const admin = meta.area === 'admin';
  return (
    <div className="shell-a">
      <header className="top">
        <span className="top-brand">ANAKYN CRM{!admin && <small> · สำนักงานใหญ่</small>}</span>
        <div className="top-right">
          <span className="top-who">ผู้ใช้งาน: {roleLabel()}</span>
          {admin
            ? <button type="button" className="btn btn-primary" data-act="to-front" onClick={() => go('/')}>ไปหน้าพนักงาน</button>
            : <button type="button" className="btn btn-primary" data-act="to-admin" onClick={() => go('/overview')}>ไปหลังบ้าน</button>}
          <a className="btn btn-ghost" href="/" title="เว็บหลังบ้านของร้าน (ขาย สต๊อก เอกสาร)">เว็บร้าน</a>
          <button type="button" className="btn btn-ghost" data-act="logout" onClick={onLogout}>ออกจากระบบ</button>
        </div>
      </header>
      <nav className="topnav" aria-label="เมนูหลัก">
        {admin ? aMenus().map((m) => (
          <button key={m[0]} type="button" data-nav={m[0]} className={`topnav-item${meta.menu === m[0] ? ' on' : ''}`} onClick={() => pickMenu(m)}>{m[1]}</button>
        )) : A_NAV.map(([k, label, to]) => {
          const target = to(member);
          return (
            <button key={k} type="button" data-nav={k} className={`topnav-item${meta.nav === k ? ' on' : ''}`} disabled={target === null || target === undefined}
              title={target === null || target === undefined ? 'ค้นหาสมาชิกก่อน' : undefined} onClick={() => goTarget(target)}>{label}</button>
          );
        })}
      </nav>
      <main className="main">
        <div className="page">
          <div className="page-head"><h1>{meta.title}</h1><p>{meta.sub}</p></div>
          {admin && <PageTabs meta={meta} />}
          {children}
        </div>
      </main>
    </div>
  );
}

// ═══ แบบ D — อยู่ในเว็บหลังบ้าน: แถบเมนูซ้ายชุดเดียวกับเว็บหลังบ้าน + กลุ่ม CRM ═══
// key = ชื่อหน้าของเว็บหลังบ้าน (กดแล้วกลับไปเปิดหน้านั้น) · crm = เส้นทางในหน้า CRM นี้
// ★ ต้องเรียงและตั้งชื่อให้ตรงกับ MENUS ใน src/components/AppShell.jsx (กลุ่ม CRM มาจาก CRM_MENUS ข้างบน)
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
  ...CRM_MENUS.map((m) => ({ crm: m, nav: m[0], icon: m[4], label: m[1], adminOnly: !!m[3] })),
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
              <button key={m.label} type="button" data-nav={m.nav} className={`dside-item${m.crm && m.nav === meta.menu ? ' on' : ''}`}
                onClick={() => { setOpen(false); if (m.crm) pickMenu(m.crm); else openBackOffice(m.key); }}>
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
            <PageTabs meta={meta} />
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
  else if (seg[0] === 'followup') screen = <FollowupScreen />;
  else screen = <SearchScreen />;

  const meta = routeMeta(seg);
  if (meta.screen) screen = meta.adminOnly && getRole() !== 'admin' ? <Alert kind="info">เมนูนี้สำหรับบัญชีแอดมิน</Alert> : meta.screen(seg);
  if (meta.memberId) setCurrentMember(meta.memberId);
  return SKIN === 'd'
    ? <ShellD meta={meta} onLogout={logout}>{screen}</ShellD>
    : <ShellA meta={meta} member={getCurrentMember()} onLogout={logout}>{screen}</ShellA>;
}

createRoot(document.getElementById('root')).render(<App />);
