// ═══════════════════════════════════════════════════════════════
// api.js — เรียก backend ของร้าน (/api/crm/...)
// ใช้ token ชุดเดียวกับเว็บหลังบ้าน (localStorage: anakyn_token / anakyn_role)
// เพราะอยู่ใต้โดเมนเดียวกัน → ล็อกอินเว็บหลังบ้านแล้วเข้า CRM ได้เลย
// ═══════════════════════════════════════════════════════════════
export const BASE = (typeof window !== 'undefined' && window.CRM_API_BASE) || 'https://anakyn-backend-sg.onrender.com/api';

const TOKEN_KEY = 'anakyn_token';
const ROLE_KEY = 'anakyn_role';

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY); } catch (_) { return null; } };
export const getRole = () => { try { return localStorage.getItem(ROLE_KEY); } catch (_) { return null; } };
export function saveSession(token, role) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(ROLE_KEY, role);
}
export function clearSession() {
  try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(ROLE_KEY); } catch (_) {}
}

// ให้ App รู้เมื่อ token หมดอายุ (จะพากลับหน้าเข้าสู่ระบบ)
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) { const t = getToken(); if (t) headers.Authorization = `Bearer ${t}`; }
  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch (_) {
    throw new ApiError('เชื่อมต่อระบบไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่', 0);
  }
  let data = null;
  try { data = await res.json(); } catch (_) {}
  if (res.status === 401 && auth) { clearSession(); onUnauthorized(); throw new ApiError('กรุณาเข้าสู่ระบบใหม่', 401); }
  if (!res.ok) throw new ApiError((data && data.error) || `ทำรายการไม่สำเร็จ (${res.status})`, res.status);
  return data;
}

const q = (o) => {
  const p = Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return p.length ? '?' + p.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&') : '';
};

export const api = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password }, auth: false }),

  dashboard: (days) => request('/crm/dashboard' + q({ days })),
  consent: () => request('/crm/consent'),
  rule: () => request('/crm/rules'),
  tiers: () => request('/crm/tiers'),

  lookup: (text) => request('/crm/members/lookup' + q({ q: text })),
  searchMembers: (search) => request('/crm/members' + q({ search, limit: 20 })),
  member: (id) => request(`/crm/members/${id}`),
  register: (data) => request('/crm/members', { method: 'POST', body: data }),
  updateMember: (id, data) => request(`/crm/members/${id}`, { method: 'PATCH', body: data }),
  activity: (id, type, days) => request(`/crm/members/${id}/activity` + q({ type, days })),

  earn: (id, data) => request(`/crm/members/${id}/earn`, { method: 'POST', body: data }),
  adjust: (id, data) => request(`/crm/members/${id}/adjust`, { method: 'POST', body: data }),

  rewards: () => request('/crm/rewards'),
  redeem: (id, reward_id) => request(`/crm/members/${id}/redeem`, { method: 'POST', body: { reward_id } }),
  useCode: (code) => request('/crm/redemptions/use', { method: 'POST', body: { code } }),
  cancelRedemption: (rid) => request(`/crm/redemptions/${rid}/cancel`, { method: 'POST', body: {} }),

  packages: () => request('/crm/packages'),
  openPackage: (id, package_id) => request(`/crm/members/${id}/packages`, { method: 'POST', body: { package_id } }),

  qrList: () => request('/crm/qr' + q({ limit: 50 })),
  qrCreate: (data) => request('/crm/qr', { method: 'POST', body: data }),
  qrClaim: (code, member_id) => request('/crm/qr/claim', { method: 'POST', body: { code, member_id } }),
  qrCancel: (id) => request(`/crm/qr/${id}/cancel`, { method: 'POST', body: {} }),
  qrTemplates: () => request('/crm/qr/templates'),
  qrSaveTemplate: (data) => request('/crm/qr/templates', { method: 'POST', body: data }),

  // ── งานจัดการ CRM (ส่วนใหญ่เฉพาะแอดมิน — ระบบหลังบ้านเป็นคนกันสิทธิ์) ──
  listMembers: (o) => request('/crm/members' + q(o)),
  setStatus: (id, status) => request(`/crm/members/${id}/status`, { method: 'PATCH', body: { status } }),
  followups: () => request('/crm/followups'),
  setRule: (data) => request('/crm/rules', { method: 'POST', body: data }),
  welcome: () => request('/crm/welcome'),
  setWelcome: (data) => request('/crm/welcome', { method: 'POST', body: data }),
  updateTier: (id, data) => request(`/crm/tiers/${id}`, { method: 'PATCH', body: data }),
  setTierRewards: (id, items) => request(`/crm/tiers/${id}/rewards`, { method: 'PUT', body: { items } }),
  rewardsAll: () => request('/crm/rewards?all=1'),
  saveReward: (id, data) => request(id ? `/crm/rewards/${id}` : '/crm/rewards', { method: id ? 'PATCH' : 'POST', body: data }),
  packagesAll: () => request('/crm/packages?all=1'),
  savePackage: (id, data) => request(id ? `/crm/packages/${id}` : '/crm/packages', { method: id ? 'PATCH' : 'POST', body: data }),
  reports: () => request('/crm/reports'),
  report: (key, days) => request(`/crm/reports/${key}` + q({ days })),
  audit: (page) => request('/crm/audit' + q({ page })),
  redemptionsAll: (o) => request('/crm/redemptions' + q(o)),
  chart: (o) => request('/crm/chart' + q(o)),
};
