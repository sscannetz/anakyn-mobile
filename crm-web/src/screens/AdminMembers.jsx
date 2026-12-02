// เมนู "สมาชิก" — รายชื่อสมาชิก / นำเข้า-ส่งออก / PDPA  (+ กล่องจัดการของแอดมินในหน้าลูกค้า)
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Cols, Col, Field, Alert, Empty, Spinner, Badge, Confirm, Table, useLoad, go, fmt, baht, fmtDate, fmtPhone, downloadCsv, isAdmin } from '../ui';
import { Notice } from './Register';
import { ReportView } from './AdminMisc';

const TIERS = [['', 'ทุกระดับ'], [1, 'ESSENCE'], [2, 'SIGNATURE'], [3, 'PRESTIGE'], [4, 'LEGACY']];

// ── รายชื่อสมาชิก ──
export function MembersList() {
  const [text, setText] = useState('');
  const [f, setF] = useState({ search: '', tier: '', page: 1 });
  const list = useLoad(() => api.listMembers({ ...f, limit: 20 }), [f.search, f.tier, f.page]);
  const d = list.data; const pages = d ? Math.max(1, Math.ceil(d.total / d.limit)) : 1;
  return (
    <>
      <Card>
        <form className="filter-row" onSubmit={(e) => { e.preventDefault(); setF({ ...f, search: text.trim(), page: 1 }); }}>
          <Field label="ค้นหา"><input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="ชื่อ เบอร์โทร รหัสสมาชิก" /></Field>
          <Field label="ระดับ"><select className="input" value={f.tier} onChange={(e) => setF({ ...f, tier: e.target.value, page: 1 })}>{TIERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <button type="submit" className="btn btn-primary">ค้นหา</button>
        </form>
      </Card>
      <Card title={d ? `ทั้งหมด ${fmt(d.total)} รายการ` : 'รายชื่อสมาชิก'}>
        <Alert>{list.error}</Alert>
        {list.loading && !d ? <Spinner /> : d && (
          <>
            <Table empty="ไม่พบสมาชิก" rows={d.members} columns={[
              ['member_code', 'รหัส'],
              ['full_name', 'ชื่อ', (m) => <button type="button" className="link" onClick={() => go(`/members/v/${m.id}`)}>{m.full_name}</button>],
              ['phone', 'เบอร์โทร', (m) => fmtPhone(m.phone)],
              ['tier_name', 'ระดับ'],
              ['crm_last_visit_at', 'มาครั้งล่าสุด', (m) => fmtDate(m.crm_last_visit_at)],
              ['crm_total_spend', 'ยอดซื้อสะสม', (m) => baht(m.crm_total_spend)],
              ['points_available', 'แต้ม', (m) => <b>{fmt(m.points_available)}</b>],
              ['line_linked', 'LINE', (m) => (m.line_linked ? 'เชื่อมแล้ว' : 'ยังไม่เชื่อม')],
              ['marketing_consent', 'รับข่าวสาร', (m) => (m.marketing_consent ? 'ยินยอม' : 'ไม่รับ')],
              ['member_status', 'สถานะ', (m) => <Badge tone={m.member_status === 'suspended' ? 'red' : 'green'}>{m.member_status === 'suspended' ? 'ระงับ' : 'ใช้งานอยู่'}</Badge>],
            ]} />
            <div className="pager">
              <span className="hint">หน้า {fmt(d.page)} / {fmt(pages)}</span>
              <Btn kind="ghost" small disabled={d.page <= 1} onClick={() => setF({ ...f, page: d.page - 1 })}>‹ ก่อนหน้า</Btn>
              <Btn kind="ghost" small disabled={d.page >= pages} onClick={() => setF({ ...f, page: d.page + 1 })}>ถัดไป ›</Btn>
            </div>
          </>
        )}
      </Card>
    </>
  );
}

// ── นำเข้า / ส่งออก (ไฟล์ CSV) ──
// อ่าน CSV แบบง่าย: รองรับเครื่องหมายคำพูดคร่อมค่า และตัด BOM ที่ Excel ใส่มา
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  const s = text.replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some((x) => x.trim())) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
const HEAD = { phone: ['phone', 'เบอร์โทร', 'เบอร์โทรศัพท์', 'เบอร์'], full_name: ['full_name', 'name', 'ชื่อ', 'ชื่อ–นามสกุล', 'ชื่อ-นามสกุล'], birth_date: ['birth_date', 'วันเกิด'],
  gender: ['gender', 'เพศ'], email: ['email', 'อีเมล'], points: ['points', 'แต้ม', 'จำนวนแต้ม'], reason: ['reason', 'เหตุผล'] };
function readTable(text) {
  const rows = parseCsv(text); if (rows.length < 2) return [];
  const idx = {}; rows[0].forEach((h, i) => { const k = Object.keys(HEAD).find((x) => HEAD[x].includes(h.trim().toLowerCase())); if (k) idx[k] = i; });
  return rows.slice(1).map((r) => Object.fromEntries(Object.entries(idx).map(([k, i]) => [k, (r[i] || '').trim().replace(/^'/, '')])));
}
const digits = (v) => String(v || '').replace(/[^0-9]/g, '');
const GENDER = { หญิง: 'female', ชาย: 'male', female: 'female', male: 'male' };

function Importer({ title, hint, sample, sampleName, need, run, warn, confirmText }) {
  const [rows, setRows] = useState(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const pick = async (e) => {
    const file = e.target.files[0]; e.target.value = ''; setDone(null); setError(''); setAgree(false);
    if (!file) return;
    const t = readTable(await file.text());
    if (!t.length || need.some((k) => t[0][k] === undefined)) { setRows(null); setError(`อ่านไฟล์ไม่ได้ หรือไม่มีคอลัมน์ที่ต้องใช้ (${need.join(', ')}) — ดูไฟล์ตัวอย่าง`); return; }
    if (t.length > 2000) { setRows(null); setError('ไฟล์มีเกิน 2,000 แถว กรุณาแบ่งไฟล์'); return; }
    setRows(t);
  };
  const start = async () => {
    setBusy(true); setProgress(0); const out = [];
    for (let i = 0; i < rows.length; i++) {
      try { out.push({ ...rows[i], result: 'สำเร็จ', note: await run(rows[i]) || '' }); }
      catch (err) { out.push({ ...rows[i], result: 'ไม่สำเร็จ', note: err.message }); if (err.status === 401) break; }
      setProgress(i + 1);
    }
    setDone(out); setRows(null); setBusy(false);
  };
  const okN = done ? done.filter((r) => r.result === 'สำเร็จ').length : 0;
  return (
    <Card title={title}>
      <p className="hint">{hint}</p>
      <div className="btn-row">
        <label className="btn btn-ghost">เลือกไฟล์ .csv<input type="file" accept=".csv,text/csv" hidden onChange={pick} disabled={busy} /></label>
        <Btn kind="ghost" onClick={() => downloadCsv(sampleName, sample[0], sample[1])}>ดาวน์โหลดไฟล์ตัวอย่าง</Btn>
      </div>
      <Alert>{error}</Alert>
      {rows && (
        <>
          <Alert kind="info">อ่านได้ {fmt(rows.length)} แถว — ตัวอย่างแถวแรก: {Object.values(rows[0]).filter(Boolean).join(' · ')}</Alert>
          <Alert kind="warn">{warn}</Alert>
          <label className="check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>{confirmText}</span></label>
          <div className="btn-row">
            <Btn onClick={start} disabled={!agree || busy}>{busy ? `กำลังนำเข้า ${fmt(progress)} / ${fmt(rows.length)}...` : `นำเข้า ${fmt(rows.length)} แถว`}</Btn>
            <Btn kind="ghost" onClick={() => setRows(null)} disabled={busy}>ยกเลิก</Btn>
          </div>
        </>
      )}
      {done && (
        <>
          <Alert kind={okN === done.length ? 'ok' : 'warn'}>นำเข้าเสร็จ: สำเร็จ {fmt(okN)} แถว · ไม่สำเร็จ {fmt(done.length - okN)} แถว</Alert>
          <Table rows={done.filter((r) => r.result !== 'สำเร็จ').slice(0, 50)} empty="ทุกแถวสำเร็จ" columns={[['phone', 'เบอร์โทร'], ['note', 'สาเหตุที่ไม่สำเร็จ']]} />
          <div className="btn-row"><Btn kind="ghost" onClick={() => downloadCsv('ผลการนำเข้า.csv', [['phone', 'เบอร์โทร'], ['result', 'ผล'], ['note', 'หมายเหตุ']], done)}>ดาวน์โหลดผลการนำเข้า</Btn></div>
        </>
      )}
    </Card>
  );
}

export function MembersIO() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const welcome = useLoad(() => api.welcome(), []);
  const w = welcome.data && welcome.data.is_active ? welcome.data.points : 0;
  const exportAll = async () => {
    setBusy(true); setError('');
    try {
      const all = []; let page = 1, total = 1;
      while (all.length < total && page <= 200) { const r = await api.listMembers({ page, limit: 100 }); total = r.total; all.push(...r.members); page++; if (!r.members.length) break; }
      downloadCsv(`สมาชิก-${new Date().toISOString().slice(0, 10)}.csv`, [['member_code', 'รหัสสมาชิก'], ['full_name', 'ชื่อ'], ['phone', 'เบอร์โทร'], ['email', 'อีเมล'], ['birth', 'วันเกิด'], ['tier_name', 'ระดับ'],
        ['points_available', 'แต้มคงเหลือ'], ['crm_total_spend', 'ยอดซื้อสะสม'], ['crm_visit_count', 'จำนวนครั้งที่มา'], ['last', 'มาครั้งล่าสุด'], ['since', 'สมาชิกตั้งแต่'], ['marketing', 'รับข่าวสาร'], ['member_status', 'สถานะ']],
      all.map((m) => ({ ...m, phone: fmtPhone(m.phone), birth: String(m.birth_date || '').slice(0, 10), last: String(m.crm_last_visit_at || '').slice(0, 10), since: String(m.member_since || '').slice(0, 10), marketing: m.marketing_consent ? 'ยินยอม' : 'ไม่รับ' })));
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <>
      <Cols>
        <Col>
          <Importer title="นำเข้าสมาชิก" need={['phone', 'full_name']} sampleName="ตัวอย่าง-นำเข้าสมาชิก.csv"
            hint="ไฟล์ CSV หัวคอลัมน์: เบอร์โทร, ชื่อ, วันเกิด (ปปปป-ดด-วว ค.ศ.), เพศ (หญิง/ชาย), อีเมล · เบอร์ที่เป็นสมาชิกอยู่แล้วจะไม่ถูกแก้ และขึ้นว่าไม่สำเร็จ"
            sample={[[['phone', 'เบอร์โทร'], ['full_name', 'ชื่อ'], ['birth_date', 'วันเกิด'], ['gender', 'เพศ'], ['email', 'อีเมล']], [{ phone: '081-234-5678', full_name: 'ตัวอย่าง นามสกุล', birth_date: '1990-03-12', gender: 'หญิง', email: '' }]]}
            warn={`สมาชิกใหม่ทุกคนจะได้${w ? `แต้มต้อนรับ ${fmt(w)} แต้ม` : 'ระดับเริ่มต้น (ตอนนี้ปิดแต้มต้อนรับอยู่)'} เหมือนสมัครหน้าร้าน · ระดับและยอดซื้อสะสมจากระบบเดิมยกมาทางนี้ไม่ได้ · ทำแล้วย้อนกลับเป็นชุดไม่ได้`}
            confirmText="ยืนยันว่าลูกค้าทุกคนในไฟล์ได้รับทราบประกาศความเป็นส่วนตัวสำหรับสมาชิกแล้ว (ระบบจะบันทึกการรับทราบในชื่อผู้นำเข้า)"
            run={async (r) => { const m = await api.register({ phone: digits(r.phone), full_name: r.full_name, birth_date: /^\d{4}-\d{2}-\d{2}$/.test(r.birth_date || '') ? r.birth_date : '', gender: GENDER[(r.gender || '').toLowerCase()] || '', email: r.email || '', accept_terms: true, marketing_consent: false }); return m.member.member_code; }} />
        </Col>
        <Col>
          <Importer title="นำเข้าแต้มสะสม" need={['phone', 'points']} sampleName="ตัวอย่าง-นำเข้าแต้ม.csv"
            hint="ไฟล์ CSV หัวคอลัมน์: เบอร์โทร, แต้ม, เหตุผล · เพิ่มแต้มให้สมาชิกที่มีอยู่แล้วตามเบอร์โทร (ใส่ได้เฉพาะจำนวนบวก)"
            sample={[[['phone', 'เบอร์โทร'], ['points', 'แต้ม'], ['reason', 'เหตุผล']], [{ phone: '081-234-5678', points: 25, reason: 'ยกแต้มจากระบบเดิม' }]]}
            warn="แต้มจะถูกบวกเพิ่มจากที่มีอยู่ (ไม่ใช่ตั้งค่าใหม่) · นำเข้าไฟล์เดิมซ้ำ = ได้แต้มซ้ำ · แก้คืนได้ทีละคนที่หน้าลูกค้า"
            confirmText="ตรวจไฟล์แล้ว ยืนยันเพิ่มแต้มตามไฟล์นี้"
            run={async (r) => { const p = parseInt(r.points, 10); if (!(p > 0)) throw new Error('จำนวนแต้มต้องมากกว่า 0'); const m = await api.lookup(digits(r.phone)); await api.adjust(m.id, { points: p, reason: r.reason || 'ยกแต้มจากระบบเดิม', type: 'adjust' }); return `+${p}`; }} />
        </Col>
      </Cols>
      <Card title="ส่งออกสมาชิกทั้งหมด">
        <p className="hint">ได้ไฟล์ CSV เปิดด้วย Excel ได้ · ไฟล์มีข้อมูลส่วนบุคคลของลูกค้า เก็บและส่งต่ออย่างระวัง</p>
        <Alert>{error}</Alert>
        <div className="btn-row"><Btn kind="ghost" onClick={exportAll} disabled={busy}>{busy ? 'กำลังเตรียมไฟล์...' : 'ส่งออกสมาชิกทั้งหมด (.csv)'}</Btn></div>
      </Card>
    </>
  );
}

// ── PDPA ──
export function PdpaAdmin() {
  const c = useLoad(() => api.consent(), []);
  return (
    <Cols>
      <Col grow={1.4}>
        <ReportView k="consents" title="ประกาศความเป็นส่วนตัวแต่ละเวอร์ชัน" />
        <Card title="ข้อความประกาศที่ใช้อยู่">
          {c.loading ? <Spinner /> : c.error ? <Alert>{c.error}</Alert> : !c.data ? <Empty>ยังไม่มีประกาศในระบบ</Empty> : <div className="scroll-box"><Notice text={c.data.content_th} /></div>}
        </Card>
      </Col>
      <Col>
        <Card title="แก้ข้อความ / สร้างเวอร์ชันใหม่">
          <Alert kind="info">ยังไม่เปิดใช้</Alert>
          <p className="hint">ข้อความปัจจุบันเป็นร่างฉบับที่ 1 ต้องให้ผู้รู้กฎหมายตรวจก่อน · เมื่อแก้ข้อความต้องออกเป็นเวอร์ชันใหม่ และสมาชิกเดิมต้องรับทราบอีกครั้ง จึงยังไม่เปิดให้แก้จากหน้าจอ</p>
        </Card>
        <Card title="ช่องในแบบฟอร์มสมัคร / ฟอร์มกำหนดเอง">
          <Alert kind="info">ยังไม่เปิดใช้</Alert>
          <p className="hint">ตอนนี้แบบฟอร์มสมัครใช้ช่องชุดเดียว: เบอร์โทร ชื่อ (บังคับ) · วันเกิด เพศ อีเมล (ไม่บังคับ)</p>
        </Card>
      </Col>
    </Cols>
  );
}

// ── กล่องจัดการสมาชิก (เฉพาะแอดมิน): ปรับแต้มด้วยมือ + ระงับ/เปิดใช้ ──
//   mode: 'both' = กล่องในหน้าลูกค้า · 'adjust' = การ์ด "ปรับแต้มด้วยมือ" · 'status' = เฉพาะปุ่มระงับ/เปิดใช้ (สองแบบหลังใช้ในหน้าข้อมูลสมาชิกแบบละเอียด)
export function MemberAdminBox({ id, m, reload, mode = 'both' }) {
  const [dir, setDir] = useState('1');
  const [points, setPoints] = useState('');
  const [reason, setReason] = useState('');
  const [ask, setAsk] = useState(null);   // 'adjust' | 'status'
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  if (!isAdmin()) return null;
  const p = parseInt(points, 10) || 0; const suspended = m.member_status === 'suspended';
  const check = () => { setOk(''); if (!(p > 0)) return setError('กรุณากรอกจำนวนแต้ม'); if (!reason.trim()) return setError('ต้องระบุเหตุผลทุกครั้ง'); setError(''); setAsk('adjust'); };
  const run = async () => {
    setBusy(true); setError('');
    try {
      if (ask === 'adjust') { await api.adjust(id, { points: p * Number(dir), reason: reason.trim(), type: 'adjust' }); setOk(`${dir === '1' ? 'เพิ่ม' : 'หัก'} ${fmt(p)} แต้มแล้ว`); setPoints(''); setReason(''); }
      else { await api.setStatus(id, suspended ? 'active' : 'suspended'); setOk(suspended ? 'เปิดใช้สมาชิกแล้ว' : 'ระงับสมาชิกแล้ว'); }
      setAsk(null); reload();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  const statusBtn = <Btn kind={suspended ? 'ghost' : 'danger'} className={mode === 'both' ? 'btn-grow' : ''} onClick={() => { setOk(''); setError(''); setAsk('status'); }}>{suspended ? 'เปิดใช้สมาชิก' : 'ระงับสมาชิก'}</Btn>;
  const confirm = ask && (
    <Confirm title={ask === 'adjust' ? 'ยืนยันปรับแต้ม' : suspended ? 'ยืนยันเปิดใช้สมาชิก' : 'ยืนยันระงับสมาชิก'} busy={busy} error={error} onOk={run} onCancel={() => setAsk(null)}>
      <p><b>{m.full_name}</b> · {m.member_code}</p>
      <p className="muted">{ask === 'adjust' ? `${dir === '1' ? 'เพิ่ม' : 'หัก'} ${fmt(p)} แต้ม — เหตุผล: ${reason.trim()}` : suspended ? 'เอาป้าย “ระงับการใช้งาน” ออก และกลับมาอยู่ในรายการติดตามลูกค้า' : 'หน้าลูกค้าจะขึ้นป้าย “ระงับการใช้งาน” และไม่อยู่ในรายการติดตามลูกค้า · ตอนนี้ระบบยังไม่ได้บล็อกการให้แต้มหรือใช้สิทธิ์ของสมาชิกที่ถูกระงับ พนักงานต้องดูป้ายเอง'}</p>
    </Confirm>
  );
  if (mode === 'status') return <>{statusBtn}{confirm}</>;
  return (
    <Card title={mode === 'adjust' ? 'ปรับแต้มด้วยมือ' : 'จัดการสมาชิก (แอดมิน)'} className="admin-box">
      <div className="form-grid">
        <Field label={mode === 'adjust' ? 'ประเภท' : 'ปรับแต้มด้วยมือ'}><select className="input" value={dir} onChange={(e) => setDir(e.target.value)} aria-label="ประเภทการปรับแต้ม"><option value="1">เพิ่มแต้ม</option><option value="-1">หักแต้ม</option></select></Field>
        <Field label="จำนวนแต้ม"><input className="input" inputMode="numeric" value={points} placeholder="0" aria-label="จำนวนแต้มที่ปรับ" onChange={(e) => setPoints(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))} /></Field>
        <div className="span-2"><Field label="เหตุผล *" hint="ทุกการปรับแต้มถูกบันทึกชื่อผู้ทำและเวลา"><input className="input" value={reason} maxLength={250} aria-label="เหตุผลการปรับแต้ม" onChange={(e) => setReason(e.target.value)} placeholder="ต้องระบุทุกครั้ง" /></Field></div>
      </div>
      {!ask && <Alert>{error}</Alert>}<Alert kind="ok">{ok}</Alert>
      <div className="btn-row">
        {mode === 'adjust' ? <Btn onClick={check}>บันทึก</Btn> : <><Btn className="btn-grow" onClick={check}>บันทึกการปรับแต้ม</Btn>{statusBtn}</>}
      </div>
      {confirm}
    </Card>
  );
}
