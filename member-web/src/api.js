// ═══════════════════════════════════════════════════════════════
// api.js — เรียกระบบหลังบ้านของร้าน (/api/member/...) · เก็บ token ของลูกค้าแยกจากของพนักงาน
// ═══════════════════════════════════════════════════════════════
export const BASE = (typeof window !== 'undefined' && window.MEMBER_API_BASE) || 'https://anakyn-backend-sg.onrender.com/api';
const TOKEN = 'anakyn_member_token', PENDING = 'anakyn_member_pending';
const store = (s, k, v) => { try { if (v === undefined) return s.getItem(k); if (v === null) s.removeItem(k); else s.setItem(k, v); } catch (_) {} return null; };
export const session = {
  token: () => store(localStorage, TOKEN),            // สมาชิกที่ล็อกอินแล้ว (จำไว้ในเครื่องนี้)
  setToken: (t) => store(localStorage, TOKEN, t),
  pending: () => store(sessionStorage, PENDING),      // ล็อกอิน LINE แล้วแต่ยังไม่ได้ผูกสมาชิก (หายเมื่อปิดแท็บ)
  setPending: (t) => store(sessionStorage, PENDING, t),
  get: (k) => store(sessionStorage, k), set: (k, v) => store(sessionStorage, k, v),
};
let onExpired = () => {};
export const setExpiredHandler = (fn) => { onExpired = fn; };

async function request(path, { method = 'GET', body, auth = 'member' } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const t = auth === 'member' ? session.token() : auth === 'line' ? session.pending() : null;
  if (t) headers.Authorization = `Bearer ${t}`;
  let res;
  try { res = await fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }); }
  catch (_) { throw new Error('เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่'); }
  let data = null; try { data = await res.json(); } catch (_) {}
  if ((res.status === 401 || res.status === 403) && auth === 'member') { session.setToken(null); onExpired((data && data.error) || 'กรุณาเข้าสู่ระบบใหม่'); }
  if (!res.ok) { const e = new Error((data && data.error) || `ทำรายการไม่สำเร็จ (${res.status})`); e.status = res.status; throw e; }
  return data;
}
export const api = {
  config: () => request('/member/config', { auth: null }),
  consent: () => request('/member/consent', { auth: null }),
  lineLogin: (code, nonce) => request('/member/auth/line', { method: 'POST', body: { code, nonce }, auth: null }),
  otpRequest: (phone) => request('/member/otp/request', { method: 'POST', body: { phone }, auth: 'line' }),
  register: (data) => request('/member/register', { method: 'POST', body: data, auth: 'line' }),
  me: () => request('/member/me'),
  updateMe: (data) => request('/member/me', { method: 'PATCH', body: data }),
  tiers: () => request('/member/tiers'),
  rewards: () => request('/member/rewards'),
  redeem: (id) => request(`/member/rewards/${id}/redeem`, { method: 'POST', body: {} }),
  redemptions: () => request('/member/redemptions'),
  cancelRedemption: (id) => request(`/member/redemptions/${id}/cancel`, { method: 'POST', body: {} }),
  ledger: () => request('/member/ledger'),
  packages: () => request('/member/packages'),
};
