// ═══════════════════════════════════════════════════════════════
// ui.jsx — ชิ้นส่วนที่ใช้ร่วมกันทุกหน้า + ตัวช่วยจัดรูปแบบ
// ═══════════════════════════════════════════════════════════════
import { useEffect, useState, useCallback } from 'react';
import { getRole } from './api';

// ── จัดรูปแบบ ──
export const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
export const fmt = (v) => Math.round(num(v)).toLocaleString('th-TH');
export const baht = (v) => `฿${fmt(v)}`;
export const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (v) => (v ? new Date(v).toLocaleString('th-TH', { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—');
export const fmtPhone = (p) => { const s = String(p || ''); return s.length === 10 ? `${s.slice(0, 3)}-${s.slice(3, 6)}-${s.slice(6)}` : s || '—'; };
// วันเกิดเก็บเป็น date → ตัดเอา YYYY-MM-DD ไม่ให้เพี้ยนตามเขตเวลา
export const ymd = (v) => (v ? String(v).slice(0, 10) : '');
export const fmtBirth = (v) => {
  const s = ymd(v); if (!s) return '—';
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' });
};

// หน้าตา 2 แบบจากโค้ดชุดเดียว: 'a' = เว็บแยก /crm (เมนูบน เทา-เหลือง) · 'd' = ในเว็บหลังบ้าน /crm-d (แถบเมนูแดงเข้ม)
export const SKIN = (typeof window !== 'undefined' && window.CRM_SKIN === 'd') ? 'd' : 'a';

// สมาชิกที่กำลังทำรายการอยู่ — ให้เมนู ลูกค้า / สิทธิพิเศษ / แพ็กเกจ กลับมาหาคนเดิมได้ จนกว่าจะกด "จบรายการ"
let currentMember = null;
export const setCurrentMember = (id) => { currentMember = id || null; };
export const getCurrentMember = () => currentMember;

export const TIER_KEYS = { 1: 'essence', 2: 'signature', 3: 'prestige', 4: 'legacy' };
export const tierImg = (level) => `img/tier-${TIER_KEYS[level] || 'essence'}.jpg`;

// ── ไอคอน (เส้น) ──
const P = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zm9 16-4.3-4.3',
  userPlus: 'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M8.5 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6m3-3h-6',
  qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z',
  ticket: 'M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4zM14 6v12',
  coins: 'M9 14a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM15.5 9.1A6 6 0 1 1 9.9 20M7 6h1.5v4',
  gift: 'M4 12v8h16v-8M2 8h20v4H2zM12 8v12M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5zM12 8s1.5-5 4-5a2.5 2.5 0 0 1 0 5z',
  box: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  crown: 'M3 18h18M4 15 3 6l5 4 4-6 4 6 5-4-1 9z',
  idCard: 'M3 5h18v14H3zM7.5 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM5 16c.5-1.5 1.5-2 2.5-2s2 .5 2.5 2M14 9h4M14 13h4',
  logout: 'M9 4H5v16h4M16 8l4 4-4 4M10 12h10',
  back: 'M15 5l-7 7 7 7',
  home: 'M3 11 12 4l9 7M5 10v10h14V10',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  check: 'M5 12.5 10 17.5 19 7',
  x: 'M6 6l12 12M18 6 6 18',
  external: 'M14 4h6v6M20 4 10 14M18 14v6H4V6h6',
  del: 'M21 5H9l-6 7 6 7h12zM12 9l6 6M18 9l-6 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
};
export function Icon({ name, size = 20, stroke = 1.8, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" style={style} aria-hidden="true">
      <path d={P[name] || ''} />
    </svg>
  );
}

// ── พื้นฐาน ──
export function Btn({ kind = 'primary', icon, children, block, small, className = '', ...rest }) {
  return (
    <button type="button" className={`btn btn-${kind}${block ? ' btn-block' : ''}${small ? ' btn-sm' : ''}${className ? ` ${className}` : ''}`} {...rest}>
      {icon && <Icon name={icon} size={small ? 16 : 18} />}{children}
    </button>
  );
}
export const Card = ({ title, right, children, className = '', pad = true }) => (
  <section className={`card ${className}`}>
    {(title || right) && <header className="card-head"><h2>{title}</h2>{right}</header>}
    <div className={pad ? 'card-body' : ''}>{children}</div>
  </section>
);
// แถวคอลัมน์ (จอกว้างเรียงข้างกัน จอแคบเรียงลงมา) — grow = สัดส่วนความกว้าง
export const Cols = ({ children, className = '' }) => <div className={`cols ${className}`}>{children}</div>;
export const Col = ({ children, grow, className = '' }) => <div className={`col ${className}`} style={grow ? { flexGrow: grow } : undefined}>{children}</div>;
export const Field = ({ label, hint, children }) => (
  <label className="field"><span className="field-label">{label}</span>{children}{hint && <span className="field-hint">{hint}</span>}</label>
);
export function Tabs({ items, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {items.map(([k, label]) => (
        <button key={k} type="button" role="tab" aria-selected={value === k} className={`tab${value === k ? ' on' : ''}`} onClick={() => onChange(k)}>{label}</button>
      ))}
    </div>
  );
}
export const Alert = ({ kind = 'err', children }) => (children ? <div className={`alert alert-${kind}`} role={kind === 'err' ? 'alert' : 'status'}>{children}</div> : null);
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const Spinner = ({ label = 'กำลังโหลด...' }) => <div className="spinner"><span className="spin" />{label}</div>;
export const Badge = ({ tone = 'gray', children }) => <span className={`badge badge-${tone}`}>{children}</span>;

export function Modal({ title, onClose, children, footer, wide }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose && onClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={`modal${wide ? ' modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <header className="modal-head"><h3>{title}</h3>
          {onClose && <button type="button" className="icon-btn" onClick={onClose} aria-label="ปิด"><Icon name="x" /></button>}
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

// กล่องยืนยันก่อนทำรายการที่ย้อนไม่ได้ง่าย
export function Confirm({ title, children, okLabel = 'ยืนยัน', busy, onOk, onCancel, error }) {
  return (
    <Modal title={title} onClose={busy ? undefined : onCancel}
      footer={<><Btn kind="ghost" onClick={onCancel} disabled={busy}>ยกเลิก</Btn><Btn onClick={onOk} disabled={busy}>{busy ? 'กำลังทำรายการ...' : okLabel}</Btn></>}>
      {children}
      <Alert>{error}</Alert>
    </Modal>
  );
}

export const isAdmin = () => getRole() === 'admin';

// ฟอร์มจากรายการช่อง: fields = [{ k, label, type: 'text' | 'number' | 'date' | 'textarea' | 'select' | 'check', opts: [[ค่า, ป้าย]], hint, span, placeholder }]
export function AutoForm({ fields, value, onChange }) {
  return (
    <div className="form-grid">
      {fields.map((f) => {
        const v = value[f.k];
        if (f.type === 'check') return (
          <label key={f.k} className={`check${f.span ? ' span-2' : ''}`}><input type="checkbox" checked={!!v} onChange={(e) => onChange(f.k, e.target.checked)} /><span>{f.label}</span></label>
        );
        const common = { className: 'input', value: v === null || v === undefined ? '' : v, placeholder: f.placeholder, 'aria-label': f.label };
        return (
          <div key={f.k} className={f.span ? 'span-2' : undefined}>
            <Field label={f.label} hint={f.hint}>
              {f.type === 'select' ? <select {...common} onChange={(e) => onChange(f.k, e.target.value)}>{f.opts.map(([ov, ol]) => <option key={ov} value={ov}>{ol}</option>)}</select>
                : f.type === 'textarea' ? <textarea {...common} rows={3} onChange={(e) => onChange(f.k, e.target.value)} />
                : <input {...common} type={f.type === 'date' ? 'date' : 'text'} inputMode={f.type === 'number' ? 'decimal' : undefined}
                    onChange={(e) => onChange(f.k, f.type === 'number' ? e.target.value.replace(/[^0-9.]/g, '') : e.target.value)} />}
            </Field>
          </div>
        );
      })}
    </div>
  );
}

// ตารางข้อมูล: columns = [[key, หัวตาราง, ตัวแปลงค่า?]] · เลื่อนแนวนอนได้เมื่อจอแคบ
export function Table({ columns, rows, empty = 'ไม่มีข้อมูล' }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="table-wrap"><table className="table">
      <thead><tr>{columns.map(([k, label]) => <th key={k}>{label}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={r.id || i}>{columns.map(([k, , render]) => <td key={k}>{render ? render(r) : (r[k] === null || r[k] === undefined || r[k] === '' ? '—' : typeof r[k] === 'number' ? fmt(r[k]) : String(r[k]))}</td>)}</tr>)}</tbody>
    </table></div>
  );
}

// ส่งออกเป็นไฟล์ CSV (เปิดใน Excel ได้ ภาษาไทยไม่เพี้ยน) · กันสูตรแฝงในเซลล์ด้วย ' นำหน้า
export function downloadCsv(name, columns, rows) {
  const cell = (v) => { let t = v === null || v === undefined ? '' : String(v); if (/^[=+\-@]/.test(t) && !/^-?[0-9.,]+$/.test(t)) t = `'${t}`; return `"${t.replace(/"/g, '""')}"`; };
  const text = [columns.map(([, label]) => cell(label)).join(','), ...rows.map((r) => columns.map(([k]) => cell(r[k])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// โหลดข้อมูลแบบมีสถานะ: { data, error, loading, reload }
export function useLoad(fn, deps) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const run = useCallback(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    fn().then((data) => live && setState({ data, error: '', loading: false }))
      .catch((e) => live && setState({ data: null, error: e.message || 'โหลดข้อมูลไม่สำเร็จ', loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => run(), [run]);
  return { ...state, reload: run };
}

// ── นำทางด้วย hash (#/m/xxx/earn) ──
export const go = (path) => { window.location.hash = path; };
export function useRoute() {
  const read = () => (window.location.hash.replace(/^#/, '') || '/');
  const [path, setPath] = useState(read);
  useEffect(() => {
    const h = () => { setPath(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h);
  }, []);
  return path;
}
