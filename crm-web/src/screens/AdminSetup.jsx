// เมนู "แต้มและระดับ" และ "สิทธิพิเศษ" ฝั่งจัดการ (แอดมิน) — กติกาแต้ม / ระดับสมาชิก / แต้มต้อนรับ / ของรางวัล-คูปอง / แพ็กเกจ
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Cols, Col, Tabs, Alert, Spinner, Badge, Modal, Confirm, AutoForm, Table, useLoad, go, fmt, baht, fmtDate, fmtDateTime, num } from '../ui';
import { ReportView } from './AdminMisc';

const YESNO = (v) => <Badge tone={v ? 'green' : 'gray'}>{v ? 'ใช้งานอยู่' : 'ปิดอยู่'}</Badge>;
const blank = (v) => (v === null || v === undefined ? '' : v);
const pickFields = (fields, src) => Object.fromEntries(fields.map((f) => [f.k, f.type === 'check' ? !!src[f.k] : f.type === 'date' ? String(blank(src[f.k])).slice(0, 10) : f.type === 'number' && src[f.k] !== null && src[f.k] !== undefined ? String(num(src[f.k])) : blank(src[f.k])]));

// หน้าต่างแก้ไข (ใช้กับระดับสมาชิก): ฟอร์มจากรายการช่อง + ส่วนเสริม (เช่น รายการสิทธิ์) + ปุ่มบันทึก
function EditModal({ title, fields, init, extra, onSave, onClose }) {
  const [v, setV] = useState(init);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try { await onSave(v); onClose(true); } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Modal wide title={title} onClose={busy ? undefined : () => onClose(false)}
      footer={<><Btn kind="ghost" onClick={() => onClose(false)} disabled={busy}>ยกเลิก</Btn><Btn onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</Btn></>}>
      <AutoForm fields={fields} value={v} onChange={(k, x) => setV((s) => ({ ...s, [k]: x }))} />
      {extra && extra(v, setV)}
      <Alert>{error}</Alert>
    </Modal>
  );
}

// รายการ "สิทธิพิเศษ × จำนวน" (ใช้กับสิทธิ์ที่แจกเมื่อขึ้นระดับ และของในแพ็กเกจ)
function ItemsEditor({ label, items, rewards, onChange }) {
  const set = (i, k, x) => onChange(items.map((it, j) => (j === i ? { ...it, [k]: x } : it)));
  return (
    <div className="items-ed">
      <b>{label}</b>
      {items.map((it, i) => (
        <div key={i} className="items-row">
          <select className="input" value={it.reward_id} aria-label="สิทธิพิเศษ" onChange={(e) => set(i, 'reward_id', e.target.value)}>
            <option value="">เลือกสิทธิพิเศษ...</option>{rewards.map((w) => <option key={w.id} value={w.id}>{w.name_th}{w.is_active ? '' : ' (ปิดอยู่)'}</option>)}
          </select>
          <input className="input items-qty" inputMode="numeric" value={it.qty} aria-label="จำนวนครั้ง" onChange={(e) => set(i, 'qty', e.target.value.replace(/[^0-9]/g, '').slice(0, 3))} />
          <Btn kind="ghost" small onClick={() => onChange(items.filter((_, j) => j !== i))}>ลบ</Btn>
        </div>
      ))}
      <div className="btn-row"><Btn kind="ghost" small onClick={() => onChange([...items, { reward_id: '', qty: '1' }])}>+ เพิ่มรายการ</Btn><span className="hint">จำนวน 999 = ไม่จำกัดครั้ง</span></div>
    </div>
  );
}
// valid_days (อายุสิทธิ์ของระดับ) ส่งกลับตามเดิมถ้ามี — ถ้าไม่ส่ง ระบบหลังบ้านจะตั้งเป็น 365 วัน
const cleanItems = (items) => items.filter((it) => it.reward_id && parseInt(it.qty, 10) > 0)
  .map((it) => ({ reward_id: Number(it.reward_id), qty: parseInt(it.qty, 10), ...('valid_days' in it ? { valid_days: it.valid_days } : {}) }));

// ── แต้มและระดับสมาชิก ──
const RULE_FIELDS = [
  { k: 'name', label: 'ชื่อกติกา', span: true, placeholder: 'เช่น 1,000 บาท = 1 แต้ม' },
  { k: 'baht_per_unit', label: 'ยอดใช้จ่าย (บาท)', type: 'number' },
  { k: 'points_per_unit', label: 'แต้มที่ได้รับ', type: 'number' },
  { k: 'carry', label: 'เศษที่ไม่ถึงเกณฑ์', type: 'select', span: true, opts: [['0', 'ไม่ทบยอด (เศษไม่นับ)'], ['1', 'ทบไปบิลถัดไป']] },
];
const TIER_FIELDS = [
  { k: 'name_th', label: 'ชื่อระดับ' }, { k: 'tagline_th', label: 'คำโปรย' },
  { k: 'benefits', label: 'สิทธิประโยชน์ (ข้อความที่โชว์)', type: 'textarea', span: true },
  { k: 'up_spend', label: 'ขึ้นระดับถัดไป: ยอดสะสม (บาท)', type: 'number', hint: 'เว้นว่าง = ระดับสูงสุด' }, { k: 'up_window_days', label: 'ภายในกี่วัน', type: 'number' },
  { k: 'keep_spend', label: 'รักษาระดับ: ยอดขั้นต่ำ (บาท)', type: 'number', hint: 'ตั้งได้เมื่อระดับมีวันหมดอายุ' }, { k: 'keep_window_days', label: 'ภายในกี่วัน', type: 'number' },
  { k: 'valid_days', label: 'อายุของระดับ (วัน)', type: 'number', hint: 'เว้นว่าง = ไม่หมดอายุ' },
];

export function PointsScreen() {
  const rule = useLoad(() => api.rule(), []);
  const tiers = useLoad(() => api.tiers(), []);
  const rewards = useLoad(() => api.rewardsAll(), []);
  const [rv, setRv] = useState(null);
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [edit, setEdit] = useState(null);
  const r = rule.data;
  const v = rv || (r ? { name: r.name, baht_per_unit: String(num(r.baht_per_unit)), points_per_unit: String(r.points_per_unit), carry: r.carry_remainder ? '1' : '0' } : { name: '', baht_per_unit: '', points_per_unit: '', carry: '0' });
  const saveRule = async () => {
    setBusy(true); setError('');
    try { await api.setRule({ name: v.name.trim() || undefined, baht_per_unit: Number(v.baht_per_unit), points_per_unit: Number(v.points_per_unit), carry_remainder: v.carry === '1' }); setAsk(false); setRv(null); setOk('บันทึกกติกาแต้มแล้ว ใช้กับการให้แต้มครั้งถัดไปทันที'); rule.reload(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <>
      <Cols>
        <Col>
          <Card title="กติกาแต้ม">
            {rule.loading && !r ? <Spinner /> : (
              <>
                <Alert>{rule.error}</Alert>
                <AutoForm fields={RULE_FIELDS} value={v} onChange={(k, x) => { setRv({ ...v, [k]: x }); setOk(''); }} />
                <p className="hint">แต้มไม่มีวันหมดอายุ · บันทึกแล้วระบบจะปิดกติกาเดิมและเริ่มใช้กติกาใหม่ (แต้มที่ให้ไปแล้วไม่เปลี่ยน)</p>
                {!ask && <Alert>{error}</Alert>}<Alert kind="ok">{ok}</Alert>
                <div className="btn-row"><Btn onClick={() => { setError(''); setOk(''); if (!(Number(v.baht_per_unit) > 0) || !(Number(v.points_per_unit) > 0)) return setError('ยอดเงินและแต้มต้องมากกว่า 0'); setAsk(true); }}>บันทึกกติกา</Btn></div>
              </>
            )}
          </Card>
        </Col>
        <Col grow={2}>
          <Card title="ระดับสมาชิก">
            {tiers.loading && !tiers.data ? <Spinner /> : tiers.error ? <Alert>{tiers.error}</Alert> : (
              <Table rows={tiers.data} columns={[
                ['name_th', 'ระดับ (กดเพื่อแก้ไข)', (t) => <button type="button" className="link" onClick={() => setEdit(t)}>{t.name_th}</button>],
                ['members', 'สมาชิก', (t) => `${fmt(t.members)} คน`],
                ['up_spend', 'ขึ้นระดับถัดไป', (t) => (t.up_spend === null ? 'ระดับสูงสุด' : `${baht(t.up_spend)}${t.up_window_days ? ` ใน ${fmt(t.up_window_days)} วัน` : ''}`)],
                ['keep_spend', 'รักษาระดับ', (t) => (t.keep_spend === null ? '—' : `${baht(t.keep_spend)}${t.keep_window_days ? ` ใน ${fmt(t.keep_window_days)} วัน` : ''}`)],
                ['valid_days', 'อายุระดับ', (t) => (t.valid_days ? `${fmt(t.valid_days)} วัน` : 'ไม่หมดอายุ')],
                ['rewards', 'สิทธิ์ที่แจกเมื่อขึ้นระดับ', (t) => (t.rewards.length ? t.rewards.map((x) => `${x.name_th}${x.qty >= 999 ? '' : ` ×${x.qty}`}`).join(' · ') : '—')],
              ]} />
            )}
            <p className="hint">แก้เกณฑ์แล้วมีผลกับการคิดระดับครั้งถัดไป · สิทธิ์ที่แจกไปแล้วไม่ถูกดึงคืน</p>
          </Card>
        </Col>
      </Cols>
      <ReportView k="tier_history" title="ประวัติการเปลี่ยนระดับ" />
      {ask && (
        <Confirm title="ยืนยันเปลี่ยนกติกาแต้ม" busy={busy} error={error} onOk={saveRule} onCancel={() => setAsk(false)}>
          <p><b>{fmt(v.baht_per_unit)} บาท = {fmt(v.points_per_unit)} แต้ม</b> · {v.carry === '1' ? 'เศษทบไปบิลถัดไป' : 'เศษไม่นับ'}</p>
          <p className="muted">มีผลกับการให้แต้มทุกรายการนับจากนี้</p>
        </Confirm>
      )}
      {edit && (
        <EditModal title={`แก้ไขระดับ ${edit.name_th}`} fields={TIER_FIELDS}
          init={{ ...pickFields(TIER_FIELDS, edit), items: edit.rewards.map((x) => ({ reward_id: String(x.reward_id), qty: String(x.qty), valid_days: x.valid_days })) }}
          extra={(val, setVal) => <ItemsEditor label="สิทธิ์ที่แจกให้อัตโนมัติเมื่อขึ้นระดับนี้" items={val.items} rewards={rewards.data || []} onChange={(items) => setVal((s) => ({ ...s, items }))} />}
          onSave={async (val) => { const { items, ...body } = val; await api.updateTier(edit.id, body); await api.setTierRewards(edit.id, cleanItems(items)); }}
          onClose={(saved) => { setEdit(null); if (saved) tiers.reload(); }} />
      )}
    </>
  );
}

// ── แต้มต้อนรับ และ QR ──
const WELCOME_FIELDS = [{ k: 'name', label: 'ชื่อกิจกรรม', span: true }, { k: 'points', label: 'แต้มที่ให้', type: 'number' }, { k: 'is_active', label: 'เปิดใช้งาน', type: 'check' }];
export function WelcomeScreen() {
  const w = useLoad(() => api.welcome(), []);
  const [wv, setWv] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const v = wv || (w.data ? { name: w.data.name, points: String(w.data.points), is_active: !!w.data.is_active } : { name: '', points: '', is_active: true });
  const save = async () => {
    setOk(''); if (!(Number(v.points) > 0)) return setError('แต้มต้อนรับต้องมากกว่า 0');
    setBusy(true); setError('');
    try { await api.setWelcome({ name: v.name.trim() || undefined, points: Number(v.points), is_active: v.is_active }); setWv(null); setOk('บันทึกแล้ว'); w.reload(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <Cols>
      <Col grow={1.4}>
        <Card title="กิจกรรมต้อนรับ (แต้มต้อนรับ)">
          {w.loading && !w.data ? <Spinner /> : (
            <>
              <Alert>{w.error}</Alert>
              <AutoForm fields={WELCOME_FIELDS} value={v} onChange={(k, x) => { setWv({ ...v, [k]: x }); setOk(''); }} />
              <p className="hint">ให้ครั้งเดียวต่อสมาชิก 1 คน ตอนสมัครสมาชิก · ปิดใช้งาน = สมาชิกใหม่ไม่ได้แต้มต้อนรับ</p>
              <Alert>{error}</Alert><Alert kind="ok">{ok}</Alert>
              <div className="btn-row"><Btn onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</Btn></div>
            </>
          )}
        </Card>
      </Col>
      <Col>
        <Card title="QR สะสมแต้ม">
          <p className="hint">สร้าง QR จากยอดใช้จ่ายหรือแต้มพิเศษ ดูประวัติ และยกเลิก QR ได้ที่หน้า “สร้าง QR Code” (พนักงานใช้หน้าเดียวกัน)</p>
          <div className="btn-row"><Btn kind="ghost" onClick={() => go('/qr')}>ไปหน้าสร้าง QR Code</Btn></div>
        </Card>
      </Col>
    </Cols>
  );
}

// ── สิทธิพิเศษ (ของรางวัล / คูปอง / สมาร์ทโค้ด) ── ตามไฟล์ออกแบบ ui/A-back-rewards · A-back-reward (และ D-rewards · D-reward)
const KIND = { reward: 'ของรางวัล', coupon: 'คูปอง', smartcode: 'สมาร์ทโค้ด' };
// ฟอร์มแบ่ง 2 การ์ดตามแบบ: ข้อมูลสิทธิพิเศษ | การแลกและวันหมดอายุ (เฉพาะช่องที่ระบบรองรับ — ยังไม่มีรูปภาพ)
const REWARD_INFO = [
  { k: 'kind', label: 'ประเภท', type: 'select', opts: Object.entries(KIND) }, { k: 'category', label: 'หมวดหมู่', placeholder: 'เช่น ส่วนลด' },
  { k: 'name_th', label: 'ชื่อ (ไทย) *' }, { k: 'name_en', label: 'ชื่อ (อังกฤษ)' },
  { k: 'detail', label: 'รายละเอียดและเงื่อนไข', type: 'textarea', span: true },
];
const REWARD_RULES = [
  { k: 'points_cost', label: 'ราคาแลก (แต้ม)', type: 'number', hint: '0 = แจกฟรี' }, { k: 'min_spend', label: 'ยอดซื้อขั้นต่ำ (บาท)', type: 'number' },
  { k: 'discount_kind', label: 'ส่วนลด', type: 'select', opts: [['', 'ไม่มีส่วนลด'], ['baht', 'ลดเป็นบาท'], ['percent', 'ลดเป็น %']] }, { k: 'discount_value', label: 'มูลค่าส่วนลด', type: 'number' },
  { k: 'max_discount', label: 'ลดสูงสุด (บาท)', type: 'number', hint: 'ส่วนลดแบบ % ต้องกำหนดเสมอ' }, { k: 'stock_left', label: 'จำนวนสิทธิ์คงเหลือ', type: 'number', hint: 'เว้นว่าง = ไม่จำกัด' },
  { k: 'per_member_limit', label: 'จำกัดต่อคน (ครั้ง)', type: 'number', hint: 'เว้นว่าง = ไม่จำกัด' }, { k: 'min_tier_level', label: 'ระดับที่แลกได้', type: 'select', opts: [['1', 'ทุกระดับ'], ['2', 'SIGNATURE ขึ้นไป'], ['3', 'PRESTIGE ขึ้นไป'], ['4', 'LEGACY เท่านั้น']] },
  { k: 'valid_days', label: 'ใช้ได้กี่วันหลังแลก', type: 'number', hint: 'เว้นว่าง = ไม่หมดอายุ' }, { k: 'ends_at', label: 'เลิกให้แลกวันที่', type: 'date' },
  { k: 'staff_can_issue', label: 'ให้พนักงานแลก/ออกสิทธิ์ที่หน้าร้านได้', type: 'check', span: true },
  { k: 'member_can_issue', label: 'ให้ลูกค้าแลกเองในเว็บสมาชิกได้', type: 'check', span: true },   // สร้างใหม่ = ไม่ติ๊ก (ค่าตั้งต้นในฐานข้อมูลคือเปิด จึงส่งค่าไปทุกครั้ง)
  { k: 'is_active', label: 'เปิดใช้งาน', type: 'check', span: true },
];
const REWARD_FIELDS = [...REWARD_INFO, ...REWARD_RULES];
const NEW_REWARD = { kind: 'reward', min_tier_level: 1, staff_can_issue: true, is_active: true };

function RewardList({ list }) {
  const [kind, setKind] = useState('');
  const rows = (list.data || []).filter((w) => !kind || w.kind === kind);
  return (
    <Card title={list.data ? `ทั้งหมด ${fmt(rows.length)} รายการ` : 'สิทธิพิเศษ'} right={<Btn onClick={() => go('/rewards/edit/new')}>สร้างสิทธิพิเศษ</Btn>}>
      <div className="chips">{[['', 'ทั้งหมด'], ...Object.entries(KIND)].map(([k, l]) => <button key={k} type="button" className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{l}</button>)}</div>
      {list.loading && !list.data ? <Spinner /> : list.error ? <Alert>{list.error}</Alert> : (
        <Table empty="ยังไม่มีสิทธิพิเศษ" rows={rows} columns={[
          ['name_th', 'ชื่อสิทธิพิเศษ', (w) => <button type="button" className="link" onClick={() => go(`/rewards/edit/${w.id}`)}>{w.name_th}</button>],
          ['kind', 'ประเภท', (w) => KIND[w.kind] || w.kind],
          ['points_cost', 'ราคาแลก', (w) => (w.points_cost > 0 ? `${fmt(w.points_cost)} แต้ม` : 'แจกฟรี')],
          ['stock_left', 'คงเหลือ', (w) => (w.stock_left === null ? 'ไม่จำกัด' : fmt(w.stock_left))],
          ['valid_days', 'อายุสิทธิ์', (w) => (w.valid_days ? `${fmt(w.valid_days)} วัน` : 'ไม่หมดอายุ')],
          ['ends_at', 'เลิกให้แลก', (w) => (w.ends_at ? fmtDate(w.ends_at) : 'ตลอดไป')],
          ['staff_can_issue', 'พนักงานออกได้', (w) => (w.staff_can_issue ? 'ได้' : 'ไม่ได้')],
          ['is_active', 'สถานะ', (w) => YESNO(w.is_active)],
        ]} />
      )}
      <p className="hint">สิทธิ์ที่ไม่ให้พนักงานออก ใช้สำหรับแจกอัตโนมัติเมื่อขึ้นระดับ หรือใส่ในแพ็กเกจ</p>
    </Card>
  );
}

// หมวดหมู่ — สรุปจากช่อง "หมวดหมู่" ของสิทธิพิเศษแต่ละรายการ (ดูอย่างเดียว)
function RewardCats({ list }) {
  if (list.loading && !list.data) return <Card><Spinner /></Card>;
  if (list.error) return <Card><Alert>{list.error}</Alert></Card>;
  const by = {};
  for (const w of list.data) { const k = (w.category || '').trim(); (by[k] = by[k] || []).push(w); }
  const rows = Object.entries(by).sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'th')))
    .map(([k, ws]) => ({ id: k || '-', name: k || 'ไม่ได้ระบุหมวดหมู่', total: ws.length, active: ws.filter((w) => w.is_active).length, names: ws.map((w) => w.name_th).join(' · ') }));
  return (
    <Card title={`ทั้งหมด ${fmt(rows.length)} หมวดหมู่`} className="report-card">
      <Table empty="ยังไม่มีสิทธิพิเศษ" rows={rows} columns={[['name', 'หมวดหมู่'], ['total', 'จำนวนสิทธิพิเศษ'], ['active', 'ใช้งานอยู่'], ['names', 'รายการ']]} />
      <p className="hint">หมวดหมู่มาจากช่อง “หมวดหมู่” ของสิทธิพิเศษแต่ละรายการ — เปลี่ยนได้โดยกดชื่อสิทธิพิเศษในแท็บ “สิทธิพิเศษ” แล้วแก้ไข</p>
    </Card>
  );
}

// ประวัติการแลก — ทีละรายการ (ใคร แลกอะไร เมื่อไร สถานะอะไร)
const RED_STATUS = { issued: ['ยังไม่ใช้', 'green'], used: ['ใช้แล้ว', 'gray'], cancelled: ['ยกเลิก', 'red'], expired: ['หมดอายุ', 'gray'] };
const RED_SOURCE = { redeem: 'แลก / ออกสิทธิ์', tier: 'ได้จากระดับสมาชิก', package: 'จากแพ็กเกจ' };
function RedemptionHistory() {
  const [f, setF] = useState({ status: '', page: 1 });
  const h = useLoad(() => api.redemptionsAll(f), [f.status, f.page]);
  const d = h.data; const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  return (
    <Card title={d ? `ทั้งหมด ${fmt(d.total)} รายการ` : 'ประวัติการแลก'}>
      <div className="chips">{[['', 'ทั้งหมด'], ...Object.entries(RED_STATUS).map(([k, v]) => [k, v[0]])].map(([k, l]) => <button key={k} type="button" className={`chip${f.status === k ? ' on' : ''}`} onClick={() => setF({ status: k, page: 1 })}>{l}</button>)}</div>
      <Alert>{h.error}</Alert>
      {h.loading && !d ? <Spinner /> : d && (
        <>
          <Table empty="ยังไม่มีรายการในกลุ่มนี้" rows={d.rows} columns={[
            ['issued_at', 'วันที่', (r) => fmtDateTime(r.issued_at)],
            ['full_name', 'สมาชิก', (r) => <button type="button" className="link" onClick={() => go(`/members/v/${r.customer_id}`)}>{r.full_name}</button>],
            ['member_code', 'รหัส'],
            ['name_th', 'สิทธิพิเศษ'],
            ['source', 'ที่มา', (r) => RED_SOURCE[r.source] || r.source],
            ['points_spent', 'แต้มที่ใช้', (r) => (r.points_spent > 0 ? fmt(r.points_spent) : '—')],
            ['qty_used', 'ใช้ไปแล้ว', (r) => (r.qty_total >= 999 ? `${fmt(r.qty_used)} ครั้ง (ไม่จำกัด)` : `${fmt(r.qty_used)} / ${fmt(r.qty_total)}`)],
            ['expires_at', 'หมดอายุ', (r) => (r.expires_at ? fmtDate(r.expires_at) : 'ไม่หมดอายุ')],
            ['by_name', 'ออกโดย', (r) => r.by_name || 'ระบบ'],
            ['status', 'สถานะ', (r) => { const [l, tone] = RED_STATUS[r.status] || [r.status, 'gray']; return <Badge tone={tone}>{l}</Badge>; }],
          ]} />
          <div className="pager">
            <span className="hint">หน้า {fmt(d.page)} / {fmt(pages)}</span>
            <Btn kind="ghost" small disabled={d.page <= 1} onClick={() => setF({ ...f, page: d.page - 1 })}>‹ ใหม่กว่า</Btn>
            <Btn kind="ghost" small disabled={d.page >= pages} onClick={() => setF({ ...f, page: d.page + 1 })}>เก่ากว่า ›</Btn>
          </div>
        </>
      )}
      <p className="hint">ดูอย่างเดียว · การใช้สิทธิ์หรือยกเลิกสิทธิ์ทำที่หน้าลูกค้า · ยอดสรุปแยกตามสิทธิพิเศษดูที่ รายงาน CRM</p>
    </Card>
  );
}

export function RewardsAdmin() {
  const [tab, setTab] = useState('list');
  const list = useLoad(() => api.rewardsAll(), []);
  return (
    <>
      <Tabs value={tab} onChange={setTab} items={[['list', 'สิทธิพิเศษ'], ['cats', 'หมวดหมู่'], ['history', 'ประวัติการแลก']]} />
      {tab === 'list' && <RewardList list={list} />}
      {tab === 'cats' && <RewardCats list={list} />}
      {tab === 'history' && <RedemptionHistory />}
    </>
  );
}

// หน้า "สร้าง / แก้ไขสิทธิพิเศษ" (#/rewards/edit/new หรือ #/rewards/edit/<id>) — 2 คอลัมน์ตามแบบ
function RewardForm({ src }) {
  const [v, setV] = useState(() => pickFields(REWARD_FIELDS, src));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k, x) => setV((s) => ({ ...s, [k]: x }));
  const save = async () => {
    setBusy(true); setError('');
    try {
      await api.saveReward(src.id, { ...v, points_cost: v.points_cost === '' ? 0 : v.points_cost, discount_value: v.discount_kind ? v.discount_value : '', ends_at: v.ends_at ? `${v.ends_at}T23:59:59+07:00` : '' });
      go('/rewards');
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <Cols>
      <Col><Card title="ข้อมูลสิทธิพิเศษ"><AutoForm fields={REWARD_INFO} value={v} onChange={set} /></Card></Col>
      <Col>
        <Card title="การแลกและวันหมดอายุ">
          <AutoForm fields={REWARD_RULES} value={v} onChange={set} />
          <Alert>{error}</Alert>
          <div className="btn-row">
            <Btn onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</Btn>
            <Btn kind="ghost" onClick={() => go('/rewards')} disabled={busy}>กลับ</Btn>
          </div>
        </Card>
      </Col>
    </Cols>
  );
}
export function RewardEdit({ id }) {
  const list = useLoad(() => api.rewardsAll(), []);
  if (list.loading && !list.data) return <Spinner />;
  if (list.error) return <Alert>{list.error}</Alert>;
  const src = id === 'new' ? NEW_REWARD : list.data.find((w) => String(w.id) === String(id));
  if (!src) return <><Alert>ไม่พบสิทธิพิเศษนี้</Alert><div className="btn-row"><Btn kind="ghost" onClick={() => go('/rewards')}>กลับ</Btn></div></>;
  return <RewardForm src={src} />;
}

// ── แพ็กเกจ ── ตารางทางซ้าย · ฟอร์ม "สร้าง / แก้ไขแพ็กเกจ" ทางขวา ตามไฟล์ออกแบบ ui/A-back-packages (และ D-packages)
const PKG_FIELDS = [
  { k: 'name_th', label: 'ชื่อแพ็กเกจ *', span: true }, { k: 'detail', label: 'รายละเอียด', type: 'textarea', span: true },
  { k: 'points_cost', label: 'ราคา (แต้ม)', type: 'number', hint: '0 = ไม่ใช้แต้ม' }, { k: 'price_baht', label: 'ราคา (บาท)', type: 'number', hint: 'แสดงให้พนักงานเห็น — รับเงินที่ระบบขายของร้าน' },
  { k: 'valid_days', label: 'อายุแพ็กเกจ (วัน)', type: 'number', hint: 'เว้นว่าง = ไม่หมดอายุ' }, { k: 'open_limit_member', label: 'เปิดได้กี่ครั้งต่อคน', type: 'number', hint: 'เว้นว่าง = ไม่จำกัด' },
  { k: 'is_active', label: 'เปิดใช้งาน', type: 'check', span: true },
];
const NEW_PKG = { is_active: true, items: [] };
function PackageForm({ src, rewards, onSaved }) {
  const [v, setV] = useState(() => ({ ...pickFields(PKG_FIELDS, src), items: src.items.map((x) => ({ reward_id: String(x.reward_id), qty: String(x.qty) })) }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try {
      const { items, ...body } = v;
      onSaved(await api.savePackage(src.id, { ...body, points_cost: body.points_cost === '' ? 0 : body.points_cost, items: cleanItems(items) }));
    } catch (e) { setError(e.message); setBusy(false); }
  };
  return (
    <>
      <p className="hint">{src.id ? `กำลังแก้ไข: ${src.name_th}` : 'กำลังสร้างแพ็กเกจใหม่ — กดชื่อแพ็กเกจในตารางเพื่อแก้ไขของเดิม'}</p>
      <AutoForm fields={PKG_FIELDS} value={v} onChange={(k, x) => setV((s) => ({ ...s, [k]: x }))} />
      <ItemsEditor label="สิทธิพิเศษในแพ็กเกจ (ต้องมีอย่างน้อย 1 รายการ)" items={v.items} rewards={rewards} onChange={(items) => setV((s) => ({ ...s, items }))} />
      <Alert>{error}</Alert>
      <div className="btn-row"><Btn onClick={save} disabled={busy}>{busy ? 'กำลังบันทึก...' : 'บันทึก'}</Btn></div>
    </>
  );
}
export function PackagesAdmin() {
  const list = useLoad(() => api.packagesAll(), []);
  const rewards = useLoad(() => api.rewardsAll(), []);
  const [edit, setEdit] = useState(NEW_PKG);   // แพ็กเกจที่อยู่ในฟอร์มด้านขวา (ไม่มี id = สร้างใหม่)
  const [n, setN] = useState(0);               // เปลี่ยนเพื่อล้างฟอร์มเมื่อเลือกรายการใหม่
  const [ok, setOk] = useState('');
  const pick = (k, msg = '') => {
    setEdit(k); setN((x) => x + 1); setOk(msg);
    const el = document.querySelector('.pkg-form'); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });   // จอแคบ ฟอร์มอยู่ใต้ตาราง
  };
  return (
    <Cols>
      <Col grow={1.4}>
        <Card title="แพ็กเกจ" right={<Btn onClick={() => pick(NEW_PKG)}>สร้างแพ็กเกจ</Btn>}>
          {list.loading && !list.data ? <Spinner /> : list.error ? <Alert>{list.error}</Alert> : (
            <Table empty="ยังไม่มีแพ็กเกจ" rows={list.data} columns={[
              ['name_th', 'ชื่อแพ็กเกจ', (k) => <button type="button" className="link" onClick={() => pick(k)}>{k.name_th}</button>],
              ['items', 'สิทธิ์ในแพ็กเกจ', (k) => k.items.map((x) => `${x.name_th} ×${x.qty}`).join(' · ') || '—'],
              ['points_cost', 'ราคา', (k) => (k.points_cost > 0 ? `${fmt(k.points_cost)} แต้ม` : k.price_baht ? baht(k.price_baht) : 'ฟรี')],
              ['valid_days', 'อายุ', (k) => (k.valid_days ? `${fmt(k.valid_days)} วัน` : 'ไม่หมดอายุ')],
              ['is_active', 'สถานะ', (k) => YESNO(k.is_active)],
            ]} />
          )}
          <p className="hint">จำนวนที่เปิดแล้วและสิทธิ์คงเหลือ ดูได้ที่ รายงาน CRM → แพ็กเกจที่เปิดและคงเหลือ</p>
        </Card>
      </Col>
      <Col>
        <Card title="สร้าง / แก้ไขแพ็กเกจ" className="pkg-form">
          <Alert kind="ok">{ok}</Alert>
          <PackageForm key={`${edit.id || 'new'}-${n}`} src={edit} rewards={rewards.data || []}
            onSaved={(saved) => { list.reload(); pick(saved, `บันทึกแพ็กเกจ “${saved.name_th}” แล้ว`); }} />
        </Card>
      </Col>
    </Cols>
  );
}
