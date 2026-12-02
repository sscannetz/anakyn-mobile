// หน้าค้นหาสมาชิก — 3 คอลัมน์ตามแบบ: ช่องค้นหา | แป้นตัวเลข | ผลการค้นหา
import { useState } from 'react';
import { api } from '../api';
import { Icon, Btn, Card, Cols, Col, Field, Alert, Empty, fmtPhone, fmt, go } from '../ui';

const MODES = [
  ['phone', 'เบอร์โทร', 'กรอกเบอร์โทรสมาชิก', 'แตะแป้นตัวเลขเพื่อกรอกเบอร์โทร แล้วกดค้นหา'],
  ['code', 'รหัสสมาชิก', 'เช่น AK-0001', 'พิมพ์รหัสสมาชิก แล้วกดค้นหา'],
  ['name', 'ชื่อ', 'พิมพ์ชื่อสมาชิก', 'พิมพ์ชื่อหรือบางส่วนของชื่อ แล้วกดค้นหา'],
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
    <Cols className="search-cols">
      <Col>
        <Card title="ค้นหาสมาชิก" className="search-card">
          <form className="form-col" onSubmit={(e) => { e.preventDefault(); search(); }}>
            <Field label="ค้นหาด้วย">
              <select className="input" value={mode} aria-label="ค้นหาด้วย" onChange={(e) => { setMode(e.target.value); setText(''); reset(); }}>
                {MODES.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </Field>
            <div className="search-input">
              <input autoFocus value={text} onChange={(e) => change(e.target.value)} placeholder={cur[2]}
                inputMode={mode === 'phone' ? 'numeric' : 'text'} aria-label={cur[1]} />
            </div>
            <p className="hint">{cur[3]}</p>
            <Alert>{error}</Alert>
            <div className="btn-row"><button type="submit" className="btn btn-primary btn-grow" disabled={busy}>{busy ? 'กำลังค้นหา...' : 'ค้นหา'}</button></div>
          </form>
        </Card>
        <div className="btn-row">
          <Btn kind="ghost" className="btn-grow" onClick={() => go('/register')}>สมัครสมาชิกใหม่</Btn>
          <Btn kind="ghost" className="btn-grow" onClick={() => go('/qr')}>สร้าง QR สะสมแต้ม</Btn>
        </div>
      </Col>

      {mode === 'phone' && (
        <Col>
          <Card>
            <div className="keypad" aria-hidden="true">
              {KEYS.map((k) => (
                <button key={k} type="button" tabIndex={-1} className={`key${k === 'C' || k === '⌫' ? ' key-fn' : ''}`} onClick={() => press(k)}>
                  {k === '⌫' ? <Icon name="del" size={26} /> : k}
                </button>
              ))}
            </div>
          </Card>
        </Col>
      )}

      <Col>
        <Card title="ผลการค้นหา">
          {notFound ? (
            <div className="alert alert-warn">
              <div>ไม่พบสมาชิก “{mode === 'phone' ? fmtPhone(notFound) : notFound}”</div>
              {mode === 'phone' && <Btn small onClick={() => go(`/register?phone=${notFound}`)}>สมัครสมาชิกด้วยเบอร์นี้</Btn>}
            </div>
          ) : results ? (
            results.length === 0 ? <Empty>ไม่พบสมาชิกที่ชื่อตรงกับ “{text.trim()}”</Empty> : (
              <ul className="rows">
                {results.map((m) => (
                  <li key={m.id} className="row result-row">
                    <div className="row-main"><b>{m.full_name}</b><span>{fmtPhone(m.phone)} · {m.member_code} · {m.tier_name || '—'}</span></div>
                    <div className="row-num">{fmt(m.points_available)} แต้ม</div>
                    <Btn kind="ghost" small onClick={() => go(`/m/${m.id}`)}>เปิด</Btn>
                  </li>
                ))}
              </ul>
            )
          ) : <Empty>{busy ? 'กำลังค้นหา...' : 'เจอสมาชิกคนเดียวจะเปิดหน้าลูกค้าให้เลย ถ้าเจอหลายคนหรือไม่พบ จะแสดงตรงนี้'}</Empty>}
        </Card>
      </Col>
    </Cols>
  );
}
