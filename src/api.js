// ══════════════════════════════════════════════════════
// api.js — ตัวกลางเรียก Backend API
// แก้ BASE_URL ให้ตรงกับ server ของคุณ
// ══════════════════════════════════════════════════════
import { getToken, clearSession } from './storage';
import { navRef } from './navRef';

// ── token หมดอายุ → ล้าง session แล้วเด้งกลับหน้าเข้าสู่ระบบ ──
// ถ้าไม่ทำ ทุกหน้าจะโชว์ 0 หรือ "ยังไม่มีข้อมูล" เงียบ ๆ เหมือนข้อมูลหาย
// กันเด้งซ้ำด้วย flag เพราะหนึ่งหน้าเรียก API หลายตัวพร้อมกัน
let kickingOut = false;
async function kickToLogin() {
  if (kickingOut) return;
  kickingOut = true;
  try { await clearSession(); } catch (_) {}
  if (navRef.isReady() && navRef.getCurrentRoute()?.name !== 'Login') {
    navRef.reset({ index: 0, routes: [{ name: 'Login' }] });
  }
  setTimeout(() => { kickingOut = false; }, 1500);
}

// ★ แก้ URL ให้ตรงกับ backend server ของคุณ
// ถ้ารันบนเครื่องเดียวกัน และใช้ Expo Go:
//   - Android emulator: http://10.0.2.2:4000/api
//   - iOS simulator:    http://localhost:4000/api
//   - อุปกรณ์จริง:      http://<IP ของเครื่อง>:4000/api
// ย้ายจาก Oregon มา Singapore (2 พ.ย. 2569) ให้อยู่ภูมิภาคเดียวกับ Supabase — เร็วขึ้น 4–7 เท่า
export const BASE_URL = 'https://anakyn-backend-sg.onrender.com/api';

async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = await getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && auth) kickToLogin();
    throw new Error(data.error || `เกิดข้อผิดพลาด (${res.status})`);
  }
  return data;
}

// ส่งไฟล์วิดีโอไปตามลิงก์อัปโหลด พร้อมรายงานความคืบหน้า 0–100
// ใช้ XMLHttpRequest เพราะ fetch บอกความคืบหน้าตอนส่งไม่ได้
export function uploadVideoFile(uploadUrl, blob, type, onProgress) {
  return new Promise((resolve, reject) => {
    const fail = (msg) => reject(new Error(msg || 'อัปโหลดวิดีโอไม่สำเร็จ ลองใหม่อีกครั้ง'));
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', uploadUrl);
    xhr.setRequestHeader('Content-Type', type);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('cache-control', 'max-age=2592000');   // ลูกค้าดูซ้ำไม่ต้องโหลดใหม่ (30 วัน)
    if (xhr.upload && onProgress) {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) onProgress(Math.min(99, Math.floor((e.loaded / e.total) * 100)));
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      if (xhr.status === 413) return fail('ไฟล์ใหญ่เกิน 100 MB — ตัดคลิปให้สั้นลงแล้วลองใหม่');
      if (xhr.status === 415) return fail('รองรับเฉพาะไฟล์วิดีโอ .mp4 .mov .webm');
      fail();
    };
    xhr.onerror = () => fail('อัปโหลดวิดีโอไม่สำเร็จ — เช็คอินเทอร์เน็ตแล้วลองใหม่');
    xhr.ontimeout = xhr.onerror;
    xhr.send(blob);
  });
}

export const api = {
  // ── Auth ──
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: { email, password }, auth: false }),

  // ── Products / Stock ──
  getProducts: (params = {}) => {
    const qs = new URLSearchParams(params).toString();
    return request(`/products${qs ? `?${qs}` : ''}`);
  },
  getProduct: (id) => request(`/products/${id}`),
  createProduct: (data) => request('/products', { method: 'POST', body: data }),
  updateProduct: (id, data) => request(`/products/${id}`, { method: 'PUT', body: data }),
  // ติ๊ก Show in catalog หลายชิ้นในคำขอเดียว — ปุ่ม Show all ยิงทีละชิ้นไม่ไหว
  setProductsPublished: (ids, is_published) =>
    request('/products/publish', { method: 'PATCH', body: { ids, is_published } }),
  deleteProduct: (id) => request(`/products/${id}`, { method: 'DELETE' }),
  // วิดีโอสินค้า — ขอลิงก์อัปโหลดใช้ครั้งเดียว ตอบ { upload_url, public_url, max_bytes }
  // แล้วส่งไฟล์ด้วย uploadVideoFile() ข้างล่าง (ไฟล์ไปที่เก็บไฟล์ตรง ๆ ไม่ผ่าน backend)
  videoUploadUrl: (data) => request('/products/video-upload', { method: 'POST', body: data }),

  // ── Payment gateway (Omise) ──
  createPromptPay: (data) => request('/payments/promptpay', { method: 'POST', body: data }),
  getPayment:      (id)   => request(`/payments/${id}`),

  // ── Sales ──
  getSales: (limit) => request(`/sales${limit ? `?limit=${limit}` : ''}`),
  getSale: (id) => request(`/sales/${id}`),
  createSale: (data) => request('/sales', { method: 'POST', body: data }),

  // ── Invoices ──
  getInvoices: () => request('/invoices'),
  getInvoice: (id) => request(`/invoices/${id}`),
  createInvoice: (data) => request('/invoices', { method: 'POST', body: data }),
  updateInvoice: (id, data) => request(`/invoices/${id}`, { method: 'PATCH', body: data }),

  // ── Quotations ──
  getQuotations: () => request('/quotations'),
  getQuotation: (id) => request(`/quotations/${id}`),
  createQuotation: (data) => request('/quotations', { method: 'POST', body: data }),
  updateQuotationStatus: (id, status) =>
    request(`/quotations/${id}/status`, { method: 'PATCH', body: { status } }),
  updateQuotation: (id, data) => request(`/quotations/${id}`, { method: 'PATCH', body: data }),

  // ── Purchase Orders ──
  getPurchaseOrders: () => request('/purchase-orders'),
  getPurchaseOrder: (id) => request(`/purchase-orders/${id}`),
  createPurchaseOrder: (data) => request('/purchase-orders', { method: 'POST', body: data }),
  updatePOStatus: (id, status) =>
    request(`/purchase-orders/${id}/status`, { method: 'PATCH', body: { status } }),

  // ── Suppliers ──
  getSuppliers: () => request('/suppliers'),
  createSupplier: (data) => request('/suppliers', { method: 'POST', body: data }),

  // ── Users (admin only) ──
  getUsers: () => request('/users'),
  createUser: (data) => request('/users', { method: 'POST', body: data }),
  updateUser: (id, data) => request(`/users/${id}`, { method: 'PUT', body: data }),
  deleteUser: (id) => request(`/users/${id}`, { method: 'DELETE' }),

  // ── Service Orders ──
  getServiceOrders: () => request('/service-orders'),
  getServiceOrder: (id) => request(`/service-orders/${id}`),
  createServiceOrder: (data) => request('/service-orders', { method: 'POST', body: data }),
  updateServiceOrder: (id, data) => request(`/service-orders/${id}`, { method: 'PUT', body: data }),
  // รหัสถัดไป SERVICE#xxxxx + ชื่อคนล็อกอิน
  nextServiceNo: () => request('/service-orders/next-no'),
  updateServiceStatus: (id, status) =>
    request(`/service-orders/${id}/status`, { method: 'PATCH', body: { status } }),
  deleteServiceOrder: (id) => request(`/service-orders/${id}`, { method: 'DELETE' }),

  // ── Work Orders (ใบสั่งทำ) ──
  getWorkOrders: () => request('/work-orders'),
  getWorkOrder: (id) => request(`/work-orders/${id}`),
  createWorkOrder: (data) => request('/work-orders', { method: 'POST', body: data }),
  updateWorkOrder: (id, data) => request(`/work-orders/${id}`, { method: 'PUT', body: data }),
  // เลขที่ถัดไป — หน้าจอเอาไปโชว์ในช่องรหัสงานก่อนกดบันทึก (พิมพ์ทับได้)
  nextWorkNo: () => request('/work-orders/next-no'),
  // รหัสสินค้าถัดไปสำหรับตอนเพิ่มงานเข้าสต๊อก (คนละชุดกับรหัสงาน)
  // metal = วัสดุโลหะ (silver → SVAKYN#, platinum → PLAKYN#, อื่นๆ → ANAKYN#) · ตอบ { sku, next:{ANAKYN,SVAKYN,PLAKYN} }
  nextStockSku: (metal) => request(`/work-orders/next-sku${metal ? `?metal=${encodeURIComponent(metal)}` : ''}`),
  updateWorkOrderStatus: (id, status) =>
    request(`/work-orders/${id}/status`, { method: 'PATCH', body: { status } }),
  deleteWorkOrder: (id) => request(`/work-orders/${id}`, { method: 'DELETE' }),
  // งานที่ทำเสร็จ → สร้างสินค้าเข้าสต๊อก (กดซ้ำได้ ไม่สร้างซ้ำ)
  workItemToStock: (id, itemId, data) =>
    request(`/work-orders/${id}/items/${itemId}/to-stock`, { method: 'POST', body: data }),

  // ── Receipts (ใบเสร็จรับเงิน) ──
  getReceipts: () => request('/receipts'),
  getReceipt: (id) => request(`/receipts/${id}`),
  createReceipt: (data) => request('/receipts', { method: 'POST', body: data }),
  updateReceipt: (id, data) => request(`/receipts/${id}`, { method: 'PATCH', body: data }),
  deleteReceipt: (id) => request(`/receipts/${id}`, { method: 'DELETE' }),

  // ── Customers ──
  getCustomers: (search) => request(`/customers${search ? `?search=${search}` : ''}`),
  createCustomer: (data) => request('/customers', { method: 'POST', body: data }),

  // ── Summary ──
  // ส่ง period เป็นสตริง (today|week|month|year) หรือส่ง { from, to } = 'YYYY-MM-DD' เลือกช่วงวันที่เอง
  getSummary: (period) => {
    if (period && typeof period === 'object' && period.from && period.to) {
      return request(`/summary?from=${period.from}&to=${period.to}`);
    }
    return request(`/summary?period=${period || 'month'}`);
  },
};
