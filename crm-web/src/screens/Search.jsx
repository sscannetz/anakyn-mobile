// หน้าแรก "ทำรายการ" — ค้นหาสมาชิก (เบอร์ / รหัสสมาชิก / ชื่อ) + แป้นตัวเลข
import { useState } from 'react';
import { api } from '../api';
import { Icon, Btn, Card, Alert, Badge, fmtPhone, fmt, go } from '../ui';

const MODES = [
  ['phone', 'เบอร์โทร', 'กรอกเบอร์โทรสมาชิก'],
  ['code', 'รหัสสมาชิก', 'เช่น AK-0001'],
  ['name', 'ชื่อ', 'พิมพ์ชื่อสมาชิก'],
];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];

export default function SearchScreen() {
  const [mode, setMode] = useState('phone');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState('');
  const [results, setResults] = useState(null);

  const reset = () => { setError(''); setNotFound(''); setResults(null); };
  const change = (v) => { setText(mode === 'phone' ? v.replace(/[^0-9]/g, '').slice(0, 10) : v); reset(); };
  const press = (k) => {
    if (k === 'C') return change('');
    if (k === '⌫') return change(text.slice(0, -1));
    change(text + k);
  };

  const search = async () => {
    const t = text.trim();
    if (!t) { setError(mode === 'phone' ? 'กรุณากรอกเบอร์โทร' : mode === 'code' ? 'กรุณากรอกรหัสสมาชิก' : 'กรุณาพิมพ์ชื่อ'); return; }
    if (mode === 'phone' && t.length < 9) { setError('เบอร์โทรไม่ครบ'); return; }
    setBusy(true); reset();
    try {
      if (mode === 'name') {
        const r = await api.searchMembers(t);
        if (r.members.length === 1) go(`/m/${r.members[0].id}`); else setResults(r.members);
      } else {
        const m = await api.lookup(t);
        go(`/m/${m.id}`);
      }
    } catch (e) {
      if (e.status === 404) setNotFound(t); else setError(e.message);
    } finally { setBusy(false); }
  };

  const cur = MODES.find((m) => m[0] === mode);
  return (
    <div className="page page-search">
      <div className="search-grid">
        <Card className="search-card">
          <h1 className="page-title">ค้นหาสมาชิก</h1>
          <div className="seg" role="tablist">
            {MODES.map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={mode === k} className={`seg-item${mode === k ? ' on' : ''}`}
                onClick={() => { setMode(k); setText(''); reset(); }}>{label}</button>
            ))}
          </div>
          <form onSubmit={(e) => { e.preventDefault(); search(); }}>
            <div className="search-input">
              <Icon name="search" size={22} />
              <input autoFocus value={text} onChange={(e) => change(e.target.value)} placeholder={cur[2]}
                inputMode={mode === 'phone' ? 'numeric' : 'text'} aria-label={cur[1]} />
            </div>
            {mode === 'phone' && (
              <div className="keypad" aria-hidden="true">
                {KEYS.map((k) => (
                  <button key={k} type="button" tabIndex={-1} className={`key${k === 'C' || k === '⌫' ? ' key-fn' : ''}`} onClick={() => press(k)}>
                    {k === '⌫' ? <Icon name="del" size={24} /> : k}
                  </button>
                ))}
              </div>
            )}
            <Alert>{error}</Alert>
            {notFound && (
              <div className="alert alert-warn">
                <div>ไม่พบสมาชิก “{mode === 'phone' ? fmtPhone(notFound) : notFound}”</div>
                {mode === 'phone' && <Btn small icon="userPlus" onClick={() => go(`/register?phone=${notFound}`)}>สมัครสมาชิกด้วยเบอร์นี้</Btn>}
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={busy}>{busy ? 'กำลังค้นหา...' : 'ค้นหา'}</button>
          </form>

          {results && (
            <div className="result-list">
              {results.length === 0 && <div className="empty">ไม่พบสมาชิกที่ชื่อตรงกับ “{text.trim()}”</div>}
              {results.map((m) => (
                <button key={m.id} type="button" className="result-row" onClick={() => go(`/m/${m.id}`)}>
                  <div><b>{m.full_name}</b><span>{m.member_code} · {fmtPhone(m.phone)}</span></div>
                  <div className="result-right"><Badge tone="gold">{m.tier_name || '—'}</Badge><span>{fmt(m.points_available)} แต้ม</span></div>
                </button>
              ))}
            </div>
          )}
        </Card>

        <div className="quick">
          <button type="button" className="quick-btn" onClick={() => go('/register')}>
            <span className="quick-ic"><Icon name="userPlus" size={28} /></span><b>สมัครสมาชิก</b><small>ลูกค้าใหม่ รับแต้มต้อนรับ</small>
          </button>
          <button type="button" className="quick-btn" onClick={() => go('/qr')}>
            <span className="quick-ic"><Icon name="qr" size={28} /></span><b>สร้าง QR Code</b><small>QR สะสมแต้ม / แต้มพิเศษ</small>
          </button>
          <button type="button" className="quick-btn" onClick={() => go('/scan')}>
            <span className="quick-ic"><Icon name="ticket" size={28} /></span><b>ใช้โค้ดสิทธิพิเศษ</b><small>กรอกโค้ดคูปอง / ของรางวัล</small>
          </button>
        </div>
      </div>
    </div>
  );
}
