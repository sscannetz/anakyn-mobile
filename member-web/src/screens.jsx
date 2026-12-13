// หน้าของสมาชิก (หลังเข้าสู่ระบบ) — ตามไฟล์ออกแบบ ui/A-cust-{home,rewards,reward,services,account,history,card}-m
// ส่วนที่ระบบยังไม่มี วางไว้ตามแบบและบอกว่า "ยังไม่เปิดใช้" (เล่นเกมรับแต้ม · ปิดบัญชี · ภาษา EN) · จองคิว = ลิงก์ไปเว็บจองคิวของร้าน
import { useState } from 'react';
import { api } from './api';
import { qrSvg } from './qr';
import { Btn, Card, Field, Alert, Empty, Spinner, Tabs, Sheet, go, useLoad, fmt, fmtDate, fmtPhone, fmtBirth, num, SOON } from './ui';

const KIND = { reward: 'ของรางวัล', coupon: 'คูปอง', smartcode: 'สมาร์ทโค้ด' };
const GENDER = { female: 'หญิง', male: 'ชาย', unspecified: 'ไม่ต้องการระบุ' };
const RED = { issued: 'พร้อมใช้', used: 'ใช้แล้ว', expired: 'หมดอายุ', cancelled: 'ยกเลิก' };
const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const left = (r) => (r.qty_total >= 999 ? 'ไม่จำกัด' : fmt(r.qty_total - r.qty_used));
const Wait = ({ q, children }) => (q.loading && !q.data ? <Spinner /> : q.error && !q.data ? <Alert>{q.error}</Alert> : children(q.data));

// บัตรสีเหลือง: ระดับ ชื่อ แต้ม และความคืบหน้าสู่ระดับถัดไป (ใช้ทั้งหน้าหลักและหน้าบัตรสมาชิก)
function YellowCard({ me }) {
  const m = me.member, t = me.tier;
  const need = t && t.up_spend !== null && t.up_spent !== null ? Math.max(0, t.up_spend - t.up_spent) : null;
  return (
    <section className="mcard">
      <div className="mcard-top">
        <div><small>{m.tier_name || 'MEMBER'} MEMBER</small><h2>{m.full_name}</h2></div>
        <button type="button" className="qr-btn" onClick={() => go('/card')}>QR ของฉัน</button>
      </div>
      <div className="pts"><b>{fmt(m.points_available)}</b><span>แต้ม</span></div>
      {need !== null && (
        <>
          <div className="bar-bg"><div className="bar-fg" style={{ width: `${Math.min(100, Math.round((t.up_spent / t.up_spend) * 100))}%` }} /></div>
          <p>{need > 0 ? `ซื้อเพิ่มอีก ${fmt(need)} บาท เพื่อเลื่อนเป็น ${t.next_name}` : `ยอดถึงเกณฑ์ ${t.next_name} แล้ว`}</p>
        </>
      )}
      {t && need === null && <p>ระดับสูงสุดของสมาชิก</p>}
    </section>
  );
}

const LEDGER = { earn: 'ซื้อสินค้า', bonus: 'แต้มพิเศษ', welcome: 'แต้มต้อนรับ', game: 'แต้มจากเกม', redeem: 'แลกสิทธิพิเศษ', package: 'เปิดแพ็กเกจ', refund: 'คืนแต้ม', adjust: 'ปรับแต้มโดยร้าน', cancel: 'ยกเลิกรายการ', expire: 'แต้มหมดอายุ' };
const ledgerTitle = (l) => (l.type === 'earn' && l.amount_baht !== null ? `ซื้อสินค้า · ${fmt(l.amount_baht)} บาท` : l.title && l.type !== 'welcome' ? `${LEDGER[l.type] || l.type} · ${l.title}` : LEDGER[l.type] || l.type);
const signed = (p) => (p === 0 ? '—' : `${p > 0 ? '+' : '−'}${fmt(Math.abs(p))}`);

// ── หน้าหลัก ──
export function Home({ me }) {
  const cat = useLoad(() => api.rewards(), []);
  const mine = useLoad(() => api.redemptions(), []);
  const pts = me.member.points_available;
  const ready = (mine.data || []).filter((r) => r.status === 'issued' && !r.from_package).slice(0, 3);
  const offers = (cat.data || []).filter((w) => !w.sold_out).slice(0, Math.max(0, 3 - ready.length));
  const l = me.latest;
  return (
    <>
      <YellowCard me={me} />
      <div className="short">
        <button type="button" onClick={() => go('/history')}>ประวัติแต้ม</button>
        <button type="button" onClick={() => go('/services')}>แพ็กเกจ / จอง</button>
        <button type="button" disabled title={SOON}>เล่นเกมรับแต้ม<small>{SOON}</small></button>
      </div>
      <Card title="สิทธิพิเศษสำหรับคุณ" right={<Btn kind="ghost" small onClick={() => go('/rewards')}>ดูทั้งหมด</Btn>}>
        {(cat.loading && !cat.data) || (mine.loading && !mine.data) ? <Spinner /> : ready.length + offers.length === 0 ? <Empty>ยังไม่มีสิทธิพิเศษในตอนนี้</Empty> : (
          <ul className="rows">
            {ready.map((r) => (
              <li key={`r${r.id}`} className="row"><div className="row-main"><b>{r.name_th}</b><span>{KIND[r.kind] || r.kind} · สิทธิ์ของคุณ · เหลือ {left(r)}</span></div>
                <Btn small onClick={() => go(`/reward/r/${r.id}`)}>ใช้</Btn></li>
            ))}
            {offers.map((w) => (
              <li key={`w${w.id}`} className="row"><div className="row-main"><b>{w.name_th}</b><span>ใช้ {fmt(w.points_cost)} แต้ม{pts < w.points_cost ? ` · ขาดอีก ${fmt(w.points_cost - pts)} แต้ม` : ''}</span></div>
                <Btn small kind={pts >= w.points_cost ? 'primary' : 'ghost'} onClick={() => go(`/reward/c/${w.id}`)}>แลก</Btn></li>
            ))}
          </ul>
        )}
      </Card>
      {l && <p className="hint">ล่าสุด: {ledgerTitle(l)} · {signed(l.points)} แต้ม · {fmtDate(l.created_at)}</p>}
    </>
  );
}

// ── สิทธิพิเศษ ──
const R_TABS = [['for', 'ของรางวัลสำหรับคุณ'], ['issued', 'พร้อมใช้'], ['used', 'ใช้แล้ว'], ['expired', 'หมดอายุ'], ['cancelled', 'ยกเลิก']];
export function Rewards({ me, tab }) {
  const cur = R_TABS.some(([k]) => k === tab) ? tab : 'for';
  const [kind, setKind] = useState('');
  const cat = useLoad(() => api.rewards(), []);
  const mine = useLoad(() => api.redemptions(), []);
  const pts = me.member.points_available;
  return (
    <>
      <Tabs items={R_TABS} value={cur} onChange={(k) => go(k === 'for' ? '/rewards' : `/rewards/${k}`)} />
      {cur === 'for' ? (
        <>
          <Tabs small items={[['', 'ทั้งหมด'], ['reward', 'ของรางวัล'], ['coupon', 'คูปอง']]} value={kind} onChange={setKind} />
          <p className="row-right">แต้มของคุณ: {fmt(pts)} แต้ม</p>
          <Wait q={cat}>{(rows) => {
            const list = rows.filter((w) => !kind || w.kind === kind);
            return list.length === 0 ? <Empty>ยังไม่มีสิทธิพิเศษให้แลกในตอนนี้</Empty> : (
              <div className="rgrid">
                {list.map((w) => (
                  <div key={w.id} className="rcard">
                    <div className="rimg">ANAKYN</div><h3>{w.name_th}</h3>
                    <span className="muted">{KIND[w.kind] || w.kind} · {w.ends_at ? `ถึง ${fmtDate(w.ends_at)}` : 'ตลอดไป'}</span>
                    <span className={w.sold_out || pts < w.points_cost ? 'bad-text' : 'ok-text'}>{w.sold_out ? 'สิทธิ์หมดแล้ว' : pts >= w.points_cost ? `${fmt(w.points_cost)} แต้ม · แลกได้` : `${fmt(w.points_cost)} แต้ม · ขาดอีก ${fmt(w.points_cost - pts)} แต้ม`}</span>
                    <Btn kind={!w.sold_out && pts >= w.points_cost ? 'primary' : 'ghost'} onClick={() => go(`/reward/c/${w.id}`)}>ดูรายละเอียด</Btn>
                  </div>
                ))}
              </div>
            );
          }}</Wait>
        </>
      ) : (
        <Card>
          <Wait q={mine}>{(rows) => {
            const list = rows.filter((r) => r.status === cur && !r.from_package);
            return list.length === 0 ? <Empty>ไม่มีรายการ</Empty> : (
              <ul className="rows">
                {list.map((r) => (
                  <li key={r.id} className="row">
                    <div className="row-main"><b>{r.name_th}</b><span>รับเมื่อ {fmtDate(r.issued_at)}{r.source === 'tier' ? ' · สิทธิ์จากระดับสมาชิก' : ''}{cur === 'issued' ? ` · เหลือ ${left(r)}${r.expires_at ? ` · หมดอายุ ${fmtDate(r.expires_at)}` : ''}` : ''}</span></div>
                    <Btn small kind={cur === 'issued' ? 'primary' : 'ghost'} onClick={() => go(`/reward/r/${r.id}`)}>{cur === 'issued' ? 'ใช้' : 'ดู'}</Btn>
                  </li>
                ))}
              </ul>
            );
          }}</Wait>
        </Card>
      )}
    </>
  );
}

// รายละเอียดสิทธิ์: kind = 'c' สิทธิ์ที่แลกได้ (ปุ่มแลก) · 'r' สิทธิ์ของฉัน (QR ให้พนักงาน + ยกเลิกและคืนแต้ม)
export function RewardDetail({ me, reload, kind, id }) {
  const q = useLoad(() => (kind === 'r' ? api.redemptions() : api.rewards()), [kind]);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const back = <Btn kind="ghost" block onClick={() => go(kind === 'r' ? '/rewards/issued' : '/rewards')}>กลับ</Btn>;
  if (q.loading && !q.data) return <Spinner />;
  const w = (q.data || []).find((x) => String(x.id) === String(id));
  if (!w) return <><Alert>{q.error || 'ไม่พบสิทธิพิเศษนี้'}</Alert>{back}</>;
  const pts = me.member.points_available;
  const run = async () => {
    setBusy(true); setError('');
    try {
      if (kind === 'r') { await api.cancelRedemption(w.id); reload(); go('/rewards/cancelled'); }
      else { const r = await api.redeem(w.id); reload(); go(`/reward/r/${r.id}`); }
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <>
      <Card>
        <div className="rimg big">ANAKYN</div>
        <h2>{w.name_th}</h2>
        <p className="muted">{KIND[w.kind] || w.kind} · {kind === 'r' ? `${RED[w.status]}${w.points_spent > 0 ? ` · ใช้ ${fmt(w.points_spent)} แต้ม` : ''}${w.expires_at ? ` · หมดอายุ ${fmtDate(w.expires_at)}` : ' · ไม่มีวันหมดอายุ'}`
          : `ใช้ ${fmt(w.points_cost)} แต้ม${w.valid_days ? ` · ใช้ได้ ${fmt(w.valid_days)} วันหลังแลก` : ' · ไม่มีวันหมดอายุ'}`}</p>
        {w.detail && <p className="notice">{w.detail}</p>}
        {kind === 'c' && num(w.min_spend) > 0 && <p className="muted">ใช้ได้เมื่อซื้อขั้นต่ำ {fmt(w.min_spend)} บาท</p>}
      </Card>
      {kind === 'r' && w.code && (
        <Card>
          <div className="qr-box" dangerouslySetInnerHTML={{ __html: qrSvg(w.code, { margin: 2 }) }} />
          <h3 className="center">แสดง QR นี้ให้พนักงาน</h3>
          <p className="center muted">รหัส <span className="code">{w.code}</span> · เหลือ {left(w)} สิทธิ์</p>
        </Card>
      )}
      <Alert>{!ask && error}</Alert>
      {kind === 'c' && <Btn block disabled={w.sold_out || pts < w.points_cost} onClick={() => { setError(''); setAsk(true); }}>{w.sold_out ? 'สิทธิ์หมดแล้ว' : pts < w.points_cost ? `แต้มไม่พอ ขาดอีก ${fmt(w.points_cost - pts)} แต้ม` : `แลกด้วย ${fmt(w.points_cost)} แต้ม`}</Btn>}
      {kind === 'r' && w.can_cancel && <Btn kind="ghost" block onClick={() => { setError(''); setAsk(true); }}>ยกเลิกและคืนแต้ม</Btn>}
      {kind === 'r' && w.code && <p className="hint">แจ้งรหัสหรือให้พนักงานดู QR นี้ที่ร้าน เพื่อยืนยันการใช้สิทธิ์</p>}
      {back}
      {ask && (
        <Sheet title={kind === 'r' ? 'ยืนยันยกเลิกสิทธิ์' : 'ยืนยันแลกสิทธิพิเศษ'} onClose={busy ? undefined : () => setAsk(false)}>
          <p><b>{w.name_th}</b></p>
          <p className="muted">{kind === 'r' ? `ยกเลิกแล้วได้แต้มคืน ${fmt(w.points_spent)} แต้ม` : `ใช้ ${fmt(w.points_cost)} แต้ม จากที่มี ${fmt(pts)} แต้ม · เหลือ ${fmt(pts - w.points_cost)} แต้ม`}</p>
          <Alert>{error}</Alert>
          <div className="btn-row"><Btn kind="ghost" grow onClick={() => setAsk(false)} disabled={busy}>ไม่ใช่ตอนนี้</Btn><Btn grow onClick={run} disabled={busy}>{busy ? 'กำลังทำรายการ...' : 'ยืนยัน'}</Btn></div>
        </Sheet>
      )}
    </>
  );
}

// ── แพ็กเกจ ──
const pkgState = (k) => (k.expired ? 'expired' : k.items.length && k.items.every((i) => i.status === 'cancelled') ? 'cancelled' : k.items.some((i) => i.status === 'issued') ? 'issued' : 'used');
export function Services({ me }) {
  const [tab, setTab] = useState('issued');
  const q = useLoad(() => api.packages(), []);
  const cfg = useLoad(() => api.config(), []);
  return (
    <>
      <Tabs items={[['issued', 'พร้อมใช้'], ['used', 'ใช้แล้ว'], ['expired', 'หมดอายุ'], ['cancelled', 'ยกเลิก']]} value={tab} onChange={setTab} />
      <Card title="แพ็กเกจของฉัน">
        <Wait q={q}>{(rows) => {
          const list = rows.filter((k) => pkgState(k) === tab);
          return list.length === 0 ? <Empty>ไม่มีแพ็กเกจในกลุ่มนี้</Empty> : (
            <ul className="rows">
              {list.flatMap((k) => k.items.map((i) => (
                <li key={`${k.id}-${i.redemption_id}`} className="row">
                  <div className="row-main"><b>{k.name_th}{k.items.length > 1 ? ` · ${i.name_th}` : ''}</b><span>{k.expires_at ? `หมดอายุ ${fmtDate(k.expires_at)}` : 'ไม่มีวันหมดอายุ'}</span></div>
                  <span className="row-right">{i.qty_total >= 999 ? 'ไม่จำกัด' : `เหลือ ${fmt(i.qty_total - i.qty_used)} / ${fmt(i.qty_total)}`}</span>
                </li>
              )))}
            </ul>
          );
        }}</Wait>
        <p className="hint">ใช้สิทธิ์จากแพ็กเกจที่ร้าน โดยแจ้งเบอร์โทรหรือให้พนักงานดู QR สมาชิก</p>
      </Card>
      <Card title="นัดหมายของฉัน">
        <p className="muted">จองคิว เลื่อน หรือยกเลิกนัดหมายได้ที่เว็บจองคิวของร้าน (ร้านจะยืนยันกลับทาง LINE)</p>
        <a className="btn btn-primary btn-block" href={(cfg.data && cfg.data.booking_url) || 'https://reserve.anakyngems.com'} target="_blank" rel="noopener noreferrer">ไปเว็บจองคิว</a>
      </Card>
    </>
  );
}

// ── โปรไฟล์ ──
function EditProfile({ m, onClose, onSaved }) {
  const [f, setF] = useState({ full_name: m.full_name || '', email: m.email || '', gender: m.gender || '', birth_date: '', ring_size: m.ring_size || '', pref_metal: m.pref_metal || '', pref_gems: m.pref_gems || '', address: m.address || '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const save = async () => {
    if (!f.full_name.trim()) return setError('ชื่อห้ามว่าง');
    setBusy(true); setError('');
    const body = { ...f }; if (m.birth_date || !f.birth_date) delete body.birth_date;
    try { await api.updateMe(body); onSaved(); } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Sheet title="แก้ไขข้อมูลส่วนตัว" onClose={busy ? undefined : onClose}>
      <Field label="ชื่อ–นามสกุล *"><input className="input" value={f.full_name} onChange={set('full_name')} maxLength={160} /></Field>
      <Field label="เบอร์โทร (เปลี่ยนเบอร์กรุณาติดต่อร้าน)"><input className="input" value={fmtPhone(m.phone)} disabled /></Field>
      {m.birth_date ? <Field label="วันเกิด (แก้ไขกรุณาติดต่อร้าน)"><input className="input" value={fmtBirth(m.birth_date)} disabled /></Field>
        : <Field label="วันเกิด"><input className="input" type="date" value={f.birth_date} onChange={set('birth_date')} max={new Date().toISOString().slice(0, 10)} /></Field>}
      <Field label="เพศ"><select className="input" value={f.gender} onChange={set('gender')}><option value="">ไม่ระบุ</option><option value="female">หญิง</option><option value="male">ชาย</option><option value="unspecified">ไม่ต้องการระบุ</option></select></Field>
      <Field label="อีเมล"><input className="input" type="email" value={f.email} onChange={set('email')} maxLength={160} /></Field>
      <div className="grid2">
        <Field label="ไซส์แหวน"><input className="input" value={f.ring_size} onChange={set('ring_size')} maxLength={20} /></Field>
        <Field label="โลหะที่ชอบ"><input className="input" value={f.pref_metal} onChange={set('pref_metal')} maxLength={80} /></Field>
      </div>
      <Field label="อัญมณีที่ชอบ"><input className="input" value={f.pref_gems} onChange={set('pref_gems')} maxLength={120} /></Field>
      <Field label="ที่อยู่"><textarea className="input" rows={2} value={f.address} onChange={set('address')} maxLength={500} /></Field>
      <Alert>{error}</Alert>
      <div className="btn-row"><Btn kind="ghost" grow onClick={onClose} disabled={busy}>ยกเลิก</Btn><Btn grow onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</Btn></div>
    </Sheet>
  );
}
export function Account({ me, reload, onLogout }) {
  const m = me.member;
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const terms = me.consents.find((c) => c.kind === 'terms');
  const toggle = async () => { setBusy(true); setError(''); try { await api.updateMe({ marketing_consent: !m.marketing_consent }); reload(); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  const Row = ({ title, sub, to }) => (
    <li className="row"><div className="row-main"><b>{title}</b><span>{sub}</span></div>{to && <Btn kind="ghost" small onClick={() => go(to)}>ดู</Btn>}</li>
  );
  return (
    <>
      <p className="row-right">แต้มสะสมทั้งหมด {fmt(m.points_available)} แต้ม</p>
      <Card title="ข้อมูลสมาชิก">
        <ul className="rows">
          <Row title="บัตรสมาชิกและระดับ" sub={`${m.tier_name || '—'} · ${m.member_code}`} to="/card" />
          <Row title="สิทธิพิเศษเฉพาะสมาชิก" sub="สิทธิ์ที่ได้จากระดับสมาชิก" to="/card" />
          <Row title="ประวัติแต้มทั้งหมด" sub="ได้รับ · ใช้แล้ว · หมดอายุ · ยกเลิก" to="/history" />
          <Row title="แต้มใกล้หมดอายุ" sub="แต้มของร้านไม่มีวันหมดอายุ" />
          <Row title="ประวัติสิทธิพิเศษ" sub="พร้อมใช้ · ใช้แล้ว · หมดอายุ · ยกเลิก" to="/rewards/issued" />
          <Row title="ประวัติแพ็กเกจ" sub="พร้อมใช้ · ใช้แล้ว · หมดอายุ · ยกเลิก" to="/services" />
        </ul>
      </Card>
      <Card title="ข้อมูลส่วนตัว" right={<Btn kind="ghost" small onClick={() => setEdit(true)}>แก้ไข</Btn>}>
        <dl className="kv">
          <div><dt>ชื่อ</dt><dd>{m.full_name}</dd></div><div><dt>เบอร์โทร</dt><dd>{fmtPhone(m.phone)}</dd></div>
          <div><dt>วันเกิด</dt><dd>{fmtBirth(m.birth_date)}</dd></div><div><dt>เพศ</dt><dd>{GENDER[m.gender] || '—'}</dd></div>
          <div><dt>ไซส์แหวน</dt><dd>{m.ring_size || '—'}</dd></div><div><dt>โลหะที่ชอบ</dt><dd>{m.pref_metal || '—'}</dd></div>
        </dl>
      </Card>
      <Card title="ข้อกำหนด และการให้ความยินยอม">
        <label className="check"><input type="checkbox" checked={!!m.marketing_consent} disabled={busy} onChange={toggle} /><span>รับข่าวสารและโปรโมชันผ่าน LINE</span></label>
        <Alert>{error}</Alert>
        <p className="hint">{terms ? `รับทราบประกาศ${terms.version ? `เวอร์ชัน ${terms.version}` : ''} เมื่อ ${fmtDate(terms.created_at)}` : 'ยังไม่มีบันทึกการรับทราบประกาศ'}</p>
        <div className="btn-row">
          <Btn kind="ghost" grow onClick={() => go('/policy')}>ดูนโยบายความเป็นส่วนตัว</Btn>
          <Btn kind="ghost" grow disabled title={SOON}>ปิดบัญชีสมาชิก<small className="soon">{SOON}</small></Btn>
        </div>
        <p className="hint">ต้องการปิดบัญชีสมาชิกหรือลบข้อมูล กรุณาติดต่อร้าน</p>
      </Card>
      <Btn kind="danger" block onClick={onLogout}>ออกจากระบบ</Btn>
      {edit && <EditProfile m={m} onClose={() => setEdit(false)} onSaved={() => { setEdit(false); reload(); }} />}
    </>
  );
}

// ── ประวัติแต้มทั้งหมด ──
const H_TABS = { earned: ['ได้รับ', (l) => l.points > 0 && l.type !== 'refund'], used: ['ใช้แล้ว', (l) => l.points < 0 && l.type !== 'expire' && l.type !== 'cancel'], expired: ['หมดอายุ', (l) => l.type === 'expire'], cancelled: ['ยกเลิก', (l) => l.type === 'cancel' || l.type === 'refund'] };
export function History({ me }) {
  const [tab, setTab] = useState('earned');
  const q = useLoad(() => api.ledger(), []);
  const m = me.member;
  return (
    <>
      <Tabs items={Object.entries(H_TABS).map(([k, v]) => [k, v[0]])} value={tab} onChange={setTab} />
      <Wait q={q}>{(rows) => {
        const list = rows.filter(H_TABS[tab][1]); const groups = [];
        for (const l of list) { const d = new Date(l.created_at); const key = `${MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`; if (!groups.length || groups[groups.length - 1][0] !== key) groups.push([key, []]); groups[groups.length - 1][1].push(l); }
        return groups.length === 0 ? <Card><Empty>ไม่มีรายการ</Empty></Card> : groups.map(([key, ls]) => (
          <Card key={key} title={key}>
            <ul className="rows">
              {ls.map((l) => (
                <li key={l.id} className="row">
                  <div className="row-main"><b>{ledgerTitle(l)}</b><span>{fmtDate(l.created_at)}{l.receipt_ref ? ` · ${l.receipt_ref}` : ''}</span></div>
                  <span className={l.points > 0 ? 'plus' : l.points < 0 ? 'minus' : 'muted'}>{signed(l.points)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ));
      }}</Wait>
      <p className="hint">แต้มสะสมทั้งหมด {fmt(m.crm_points_earned)} · ใช้ไป {fmt(m.crm_points_used)} · คงเหลือ {fmt(m.points_available)}{q.data && q.data.length >= 200 ? ' · แสดง 200 รายการล่าสุด' : ''}</p>
      <Btn kind="ghost" block onClick={() => go('/account')}>กลับ</Btn>
    </>
  );
}

// ── บัตรสมาชิก ──
export function MemberCard({ me }) {
  const m = me.member;
  const mine = useLoad(() => api.redemptions(), []);
  const tiers = useLoad(() => api.tiers(), []);
  const rights = (mine.data || []).filter((r) => r.source === 'tier' && r.status === 'issued');
  return (
    <>
      <YellowCard me={me} />
      <Card>
        <div className="qr-box" dangerouslySetInnerHTML={{ __html: qrSvg(m.member_code, { margin: 2 }) }} />
        <h3 className="center">QR สมาชิก</h3>
        <p className="center muted">ให้พนักงานดูเพื่อสะสมแต้ม · <span className="code">{m.member_code}</span></p>
      </Card>
      <Card title={`สิทธิ์ของระดับ ${m.tier_name || ''}${m.crm_tier_expires_at ? ` (ถึง ${fmtDate(m.crm_tier_expires_at)})` : ''}`}>
        {mine.loading && !mine.data ? <Spinner /> : rights.length === 0 ? <Empty>ยังไม่มีสิทธิ์จากระดับสมาชิก</Empty> : (
          <ul className="rows">
            {rights.map((r) => (
              <li key={r.id} className="row"><div className="row-main"><b>{r.name_th}</b><span>{r.expires_at ? `ใช้ได้ถึง ${fmtDate(r.expires_at)}` : 'ไม่มีวันหมดอายุ'}</span></div>
                <button type="button" className="link" onClick={() => go(`/reward/r/${r.id}`)}>เหลือ {left(r)}</button></li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="ระดับสมาชิก">
        <Wait q={tiers}>{(rows) => rows.map((t) => (
          <div key={t.level} className="tier">
            <h3>{t.name_th}{t.level === m.tier_level ? ' (ระดับของคุณ)' : ''}</h3>
            <dl className="kv">
              <div><dt>ขึ้นระดับถัดไป</dt><dd>{t.up_spend === null ? '–' : `ซื้อสะสม ${fmt(t.up_spend)} บาท${t.up_window_days ? ` ใน ${fmt(t.up_window_days)} วัน` : ''}`}</dd></div>
              <div><dt>รักษาระดับ (ต่อปี)</dt><dd>{t.keep_spend === null ? '–' : `${fmt(t.keep_spend)} บาท`}</dd></div>
            </dl>
          </div>
        ))}</Wait>
      </Card>
      <Btn kind="ghost" block onClick={() => go('/account')}>กลับ</Btn>
    </>
  );
}

// ── นโยบายความเป็นส่วนตัว ──
export function Policy() {
  const q = useLoad(() => api.consent(), []);
  return (
    <Card title="ประกาศความเป็นส่วนตัวสำหรับสมาชิก">
      <Wait q={q}>{(c) => (c ? <><p className="muted">เวอร์ชัน {c.version}</p><div className="notice">{c.content_th}</div></> : <Empty>ยังไม่มีประกาศในระบบ</Empty>)}</Wait>
    </Card>
  );
}
