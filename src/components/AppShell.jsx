// ══════════════════════════════════════════════════════════════
// AppShell.jsx — โครงหน้าจอที่ครอบทุกหน้า
//
//   จอกว้าง (>= 1024)  → แถบเมนูสีแดงค้างอยู่ซ้ายมือตลอด
//   จอแคบ / มือถือ     → ลิ้นชักเมนู ปัดจากขอบซ้ายเข้ามา หรือกดปุ่มขีดสามขีด
//
// วางไว้ครอบ Navigator ใน App.js จึงไม่ต้องแก้หน้าจอทั้ง 11 หน้า
// หน้า Login ไม่แสดงโครงนี้
// ══════════════════════════════════════════════════════════════
import { useEffect, useRef, useState } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, Image, Animated,
  Platform, useWindowDimensions,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { navRef, goTo, onDrawer, setDrawer, isDrawerOpen } from '../navRef';
import { clearSession, getRole } from '../storage';
import { LOGO_LIGHT_URI } from '../logoBase64';
import { useTheme } from '../theme';

export const SHELL_BP = 1024;      // ต่ำกว่านี้ใช้ลิ้นชักแทนแถบซ้าย
export const SIDE_W = 242;   // ShellModal ใช้ค่านี้เว้นที่ให้แถบเมนู
const DRAWER_W = 278;
const EDGE     = 26;               // ระยะจากขอบซ้ายที่เริ่มปัดได้
// เว็บต้องใช้ JS driver — ระหว่างลากนิ้วเราสั่ง setValue() เองตลอด
// ถ้าใช้ native driver จะชนกันแล้วโยน error
const NATIVE_DRIVER = Platform.OS !== 'web';

const MENUS = [
  { grp: 'ภาพรวม' },
  { key: 'Home',          icon: 'view-dashboard-outline', label: 'หน้าหลัก' },
  { key: 'Sale',          icon: 'shopping-outline',       label: 'บันทึกขาย' },
  { key: 'Inventory',     icon: 'tag-outline',            label: 'สต๊อกสินค้า' },
  { key: 'Stock',         icon: 'diamond-outline',        label: 'เพิ่มสต๊อกสินค้า' },
  { grp: 'เอกสาร' },
  { key: 'Invoice',       icon: 'receipt',                label: 'Invoice' },
  { key: 'Quotation',     icon: 'file-document-outline',  label: 'ใบเสนอราคา' },
  { key: 'PurchaseOrder', icon: 'truck-outline',          label: 'ใบสั่งซื้อ' },
  { key: 'WorkOrder',     icon: 'hammer-wrench',          label: 'ใบสั่งทำ' },
  { key: 'ServiceOrder',  icon: 'wrench-outline',         label: 'ใบสั่งซ่อม' },
  { key: 'Receipt',       icon: 'cash-multiple',          label: 'ใบเสร็จรับเงิน' },
  // ── CRM (ระบบสมาชิก) ── เป็นหน้าเว็บแยกที่ /crm-d/ หน้าตาเดียวกับเว็บนี้ (โค้ดอยู่ใน crm-web/)
  //    web = ลิงก์ที่จะเปิด · มีเฉพาะบนเว็บ และไม่แสดงให้บัญชี Partner
  //    ★ แก้รายการเมนูที่นี่แล้ว ต้องแก้ CRM_MENUS / D_MENUS ใน crm-web/src/main.jsx ให้ตรงกันด้วย
  { grp: 'CRM', crm: true },
  { key: 'CrmOverview',   icon: 'chart-donut',            label: 'ภาพรวม CRM',     crm: true, web: '/crm-d/#/overview' },
  { key: 'CrmFront',      icon: 'account-search-outline', label: 'ลูกค้าหน้าร้าน',  crm: true, web: '/crm-d/#/' },
  { key: 'CrmMembers',    icon: 'account-group-outline',  label: 'สมาชิก',         crm: true, web: '/crm-d/#/members' },
  { key: 'CrmPoints',     icon: 'star-circle-outline',    label: 'แต้มและระดับ',    crm: true, web: '/crm-d/#/points',   adminOnly: true },
  { key: 'CrmRewards',    icon: 'gift-outline',           label: 'สิทธิพิเศษ',      crm: true, web: '/crm-d/#/rewards',  adminOnly: true },
  { key: 'CrmNotify',     icon: 'bell-outline',           label: 'การแจ้งเตือน',    crm: true, web: '/crm-d/#/notify',   adminOnly: true },
  { key: 'CrmBooking',    icon: 'calendar-clock-outline', label: 'การจอง',         crm: true, web: 'https://reserve.anakyngems.com/admin', newTab: true },
  { key: 'CrmReports',    icon: 'chart-line',             label: 'รายงาน CRM',     crm: true, web: '/crm-d/#/reports',  adminOnly: true },
  { key: 'CrmSettings',   icon: 'cog-outline',            label: 'ตั้งค่า CRM',      crm: true, web: '/crm-d/#/settings', adminOnly: true },
  { grp: 'อื่น ๆ' },
  { key: 'Summary',       icon: 'chart-box-outline',      label: 'สรุปรายงาน' },
  { key: 'AddUser',       icon: 'account-cog-outline',    label: 'จัดการผู้ใช้', adminOnly: true },
];

// เปิดหน้าเว็บแยก (เมนูกลุ่ม CRM) — ออกจากแอปนี้ไปทั้งหน้า
function openWeb(url, newTab) {
  setDrawer(false);
  if (typeof window === 'undefined') return;
  if (newTab) window.open(url, '_blank', 'noopener');   // เว็บจองเดิม — เปิดแท็บใหม่ ไม่ออกจากเว็บนี้
  else window.location.href = url;
}

function NavList({ active, role, onPick, onLogout }) {
  const { t: th } = useTheme();
  const S = makeS(th);
  const items = MENUS.filter(m => (!m.adminOnly || role === 'admin')
    && (!m.crm || (Platform.OS === 'web' && role !== 'partner')));
  return (
    <>
      <View style={S.sideTop}>
        <Image source={{ uri: LOGO_LIGHT_URI }} style={S.logo} resizeMode="contain" />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={S.navList} showsVerticalScrollIndicator={false}>
        {items.map((m, i) => {
          if (m.grp) return <Text key={'g' + i} style={S.grp}>{m.grp}</Text>;
          const on = active === m.key;
          return (
            <TouchableOpacity
              key={m.key}
              dataSet={{ hov: 'nav', on: on ? '1' : '0' }}
              onPress={() => (m.web ? openWeb(m.web, m.newTab) : onPick(m.key))}
              style={[S.navItem, on && S.navItemOn]}
              activeOpacity={0.75}
            >
              <MaterialCommunityIcons name={m.icon} size={17} color={on ? th.brand : th.faint} />
              <Text style={[S.navText, on && S.navTextOn]}>{m.label}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={S.sideFoot}>
        <View style={S.av}><Text style={S.avText}>{role === 'admin' ? 'A' : 'S'}</Text></View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={S.whoName} numberOfLines={1}>
            {role === 'admin' ? 'แอดมิน' : 'พนักงาน'}
          </Text>
          <Text style={S.whoSub} numberOfLines={1}>Anakyn Gems</Text>
        </View>
        <TouchableOpacity dataSet={{ hov: 'btn' }} onPress={onLogout} style={S.outBtn}>
          <MaterialCommunityIcons name="logout" size={14} color={th.brandOn} />
        </TouchableOpacity>
      </View>
    </>
  );
}

export default function AppShell({ routeName, children }) {
  const { t: th } = useTheme();
  const S = makeS(th);
  const { width } = useWindowDimensions();
  const hasSide = Platform.OS === 'web' && width >= SHELL_BP;
  const show    = !!routeName && routeName !== 'Login';

  const [role, setRole] = useState('staff');
  const [open, setOpen] = useState(false);
  const pos = useRef(new Animated.Value(0)).current;   // 0 = ปิด, 1 = เปิด

  useEffect(() => {
    getRole().then(r => setRole(r || 'staff')).catch(() => {});
  }, [routeName]);

  // ── ผูกกับร้านเก็บสถานะ (ปุ่มขีดสามขีดใน Header เรียกมาทางนี้) ──
  useEffect(() => onDrawer(v => {
    setOpen(v);
    Animated.timing(pos, { toValue: v ? 1 : 0, duration: 190, useNativeDriver: NATIVE_DRIVER }).start();
  }), []);

  // จอกว้างแล้วไม่ต้องมีลิ้นชักค้างไว้
  useEffect(() => { if (hasSide && isDrawerOpen()) setDrawer(false); }, [hasSide]);

  // ล็อกไม่ให้หน้าข้างหลังเลื่อนตอนลิ้นชักเปิด (เว็บ)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.body.style.overflow = open ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [open]);

  // ── ปัดนิ้ว / ลากเมาส์จากขอบซ้าย (เว็บเท่านั้น) ──
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    if (hasSide || !show) return;

    let drag = null;
    const clamp = v => Math.max(0, Math.min(1, v));

    const down = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const opened = isDrawerOpen();
      if (!opened && e.clientX > EDGE) return;
      drag = { x0: e.clientX, base: opened ? 1 : 0, moved: false };
    };
    const move = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x0;
      if (Math.abs(dx) > 4) drag.moved = true;
      if (!drag.moved) return;
      pos.setValue(clamp(drag.base + dx / DRAWER_W));
      if (e.cancelable) e.preventDefault();
    };
    const up = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x0;
      const v  = clamp(drag.base + dx / DRAWER_W);
      const wasMoved = drag.moved;
      drag = null;
      if (!wasMoved) return;
      setDrawer(v > 0.4);
      Animated.timing(pos, { toValue: v > 0.4 ? 1 : 0, duration: 150, useNativeDriver: NATIVE_DRIVER }).start();
    };

    document.addEventListener('pointerdown', down, { passive: true });
    document.addEventListener('pointermove', move, { passive: false });
    document.addEventListener('pointerup', up, { passive: true });
    document.addEventListener('pointercancel', up, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
    };
  }, [hasSide, show]);

  const logout = async () => {
    setDrawer(false);
    try { await clearSession(); } catch (_) {}
    if (navRef.isReady()) navRef.reset({ index: 0, routes: [{ name: 'Login' }] });
  };

  // ── โครงเดียว ใช้ได้ทุกขนาดจอ / ทุกหน้า ──
  // ⚠ ห้ามแยก return ตามความกว้างจอหรือตามหน้า เด็ดขาด
  //   ถ้าแยก ตำแหน่งของ {children} ในต้นไม้จะย้าย React จะถือว่าเป็นคนละต้นไม้
  //   แล้วถอด Stack.Navigator ทิ้งสร้างใหม่ = ทุกหน้า mount ใหม่ ยิง API ซ้ำ
  //   ฟอร์มที่กรอกค้างหาย — อาการคือ "ลากขอบเบราว์เซอร์ข้าม 1024 แล้วหน้าโหลดใหม่"
  //   ที่นี่จึงสลับแค่ว่า "โชว์อะไร" ไม่สลับว่า "children อยู่ตรงไหน"
  const tx       = pos.interpolate({ inputRange: [0, 1], outputRange: [-DRAWER_W, 0] });
  const sideOn   = show && hasSide;    // แถบเมนูค้างซ้าย (จอกว้าง)
  const drawerOn = show && !hasSide;   // ลิ้นชัก (จอแคบ / มือถือ)

  return (
    <View style={{ flex: 1 }}>
      {sideOn ? (
        <View style={[S.side, S.sideFixed]}>
          <NavList active={routeName} role={role} onPick={goTo} onLogout={logout} />
        </View>
      ) : null}

      <View style={{ flex: 1, paddingLeft: sideOn ? SIDE_W : 0 }}>{children}</View>

      <Animated.View
        pointerEvents={drawerOn && open ? 'auto' : 'none'}
        style={[S.scrim, { opacity: pos, display: drawerOn ? 'flex' : 'none' }]}
      >
        <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setDrawer(false)} />
      </Animated.View>

      <Animated.View
        pointerEvents={drawerOn && open ? 'auto' : 'none'}
        style={[S.side, S.drawer, { transform: [{ translateX: tx }], display: drawerOn ? 'flex' : 'none' }]}
      >
        {drawerOn ? <NavList active={routeName} role={role} onPick={goTo} onLogout={logout} /> : null}
      </Animated.View>
    </View>
  );
}

const makeS = (th) => ({
  side: {
    width: SIDE_W,
    backgroundColor: th.brandBg,
    paddingTop: 16,
    paddingBottom: 12,
  },
  sideFixed: {
    position: 'fixed',
    top: 0, left: 0, bottom: 0,
    zIndex: 40,
  },
  drawer: {
    position: Platform.OS === 'web' ? 'fixed' : 'absolute',
    top: 0, left: 0, bottom: 0,
    width: DRAWER_W,
    zIndex: 60,
    paddingTop: 24,
    shadowColor: th.shadow, shadowOpacity: 0.4, shadowRadius: 18, shadowOffset: { width: 6, height: 0 },
    elevation: 16,
  },
  scrim: {
    position: Platform.OS === 'web' ? 'fixed' : 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(26,6,11,0.5)',
    zIndex: 50,
  },
  sideTop: {
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.12)',
  },
  logo: { height: 26, width: 118 },
  navList: { paddingHorizontal: 10, paddingVertical: 8, gap: 1 },
  grp: {
    fontSize: 9,
    letterSpacing: 1.4,
    color: th.brandOn,
    paddingHorizontal: 10,
    paddingTop: 13,
    paddingBottom: 4,
  },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 9,
  },
  navItemOn: { backgroundColor: th.soft },
  navText: { fontSize: 12.5, color: th.brandOn },
  navTextOn: { color: th.brand, fontWeight: '600' },
  sideFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  av: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: th.soft,
    justifyContent: 'center', alignItems: 'center',
  },
  avText: { fontSize: 12, fontWeight: '600', color: th.brand },
  whoName: { fontSize: 11.5, color: th.brandOn, fontWeight: '600' },
  whoSub:  { fontSize: 10, color: th.brandOn },
  outBtn: {
    width: 28, height: 28, borderRadius: 8,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)',
    justifyContent: 'center', alignItems: 'center',
  },
});
