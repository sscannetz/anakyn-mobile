// ui.jsx — ชิ้นส่วนที่ใช้ร่วมกันทุกหน้า + ตัวช่วยจัดรูปแบบ
import { useEffect, useState, useCallback } from 'react';

export const SOON = 'ยังไม่เปิดใช้';
export const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
export const fmt = (v) => Math.round(num(v)).toLocaleString('th-TH');
export const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtPhone = (p) => { const s = String(p || ''); return s.length === 10 ? `${s.slice(0, 3)}-${s.slice(3, 6)}-${s.slice(6)}` : s || '—'; };
// วันเกิดเก็บเป็นวันที่ล้วน → ตัด YYYY-MM-DD ไม่ให้เพี้ยนตามเขตเวลา
export const fmtBirth = (v) => { const s = v ? String(v).slice(0, 10) : ''; if (!s) return '—'; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString('th-TH', { day: 'numeric', month: 'long', year: 'numeric' }); };

export function Btn({ kind = 'primary', block, grow, small, className = '', children, ...rest }) {
  return <button type="button" className={`btn btn-${kind}${block ? ' btn-block' : ''}${grow ? ' btn-grow' : ''}${small ? ' btn-sm' : ''}${className ? ` ${className}` : ''}`} {...rest}>{children}</button>;
}
export const Card = ({ title, right, children, className = '' }) => (
  <section className={`card ${className}`}>
    {(title || right) && <header className="card-head"><h2>{title}</h2>{right}</header>}
    <div className="card-body">{children}</div>
  </section>
);
export const Field = ({ label, children }) => <label className="field"><span className="field-label">{label}</span>{children}</label>;
export const Alert = ({ kind = 'err', children }) => (children ? <div className={`alert alert-${kind}`} role={kind === 'err' ? 'alert' : 'status'}>{children}</div> : null);
export const Empty = ({ children }) => <div className="empty">{children}</div>;
export const Spinner = ({ label = 'กำลังโหลด...' }) => <div className="spinner"><span className="spin" />{label}</div>;
export function Tabs({ items, value, onChange, small }) {
  return <div className={`tabs${small ? ' tabs-sm' : ''}`} role="tablist">{items.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={value === k} className={`tab${value === k ? ' on' : ''}`} onClick={() => onChange(k)}>{l}</button>)}</div>;
}
// แผ่นเลื่อนขึ้นจากล่าง (ใช้เป็นหน้าต่างยืนยัน / ฟอร์มแก้ไข)
export function Sheet({ title, onClose, children }) {
  useEffect(() => { const h = (e) => { if (e.key === 'Escape' && onClose) onClose(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onClose]);
  return (
    <div className="sheet-back" onMouseDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <header className="sheet-head"><h3>{title}</h3>{onClose && <button type="button" className="sheet-x" onClick={onClose} aria-label="ปิด">×</button>}</header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}
export function useLoad(fn, deps) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const run = useCallback(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: '' }));
    fn().then((data) => live && setState({ data, error: '', loading: false })).catch((e) => live && setState((s) => ({ data: s.data, error: e.message || 'โหลดข้อมูลไม่สำเร็จ', loading: false })));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => run(), [run]);
  return { ...state, reload: run };
}
export const go = (path) => { window.location.hash = path; };
export function useRoute() {
  const read = () => (window.location.hash.replace(/^#/, '') || '/');
  const [path, setPath] = useState(read);
  useEffect(() => { const h = () => { setPath(read()); window.scrollTo(0, 0); }; window.addEventListener('hashchange', h); return () => window.removeEventListener('hashchange', h); }, []);
  return path;
}
