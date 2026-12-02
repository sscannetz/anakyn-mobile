// สิทธิพิเศษ — ใช้สิทธิ์ที่สมาชิกถืออยู่ / แลกรับสิทธิ์ใหม่ด้วยแต้ม
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Tabs, Alert, Empty, Spinner, Badge, Confirm, Modal, useLoad, fmt, fmtDate } from '../ui';

const KIND = { reward: 'ของรางวัล', coupon: 'คูปอง', smartcode: 'สมาร์ทโค้ด' };
const UNLIMITED = 999;   // จำนวน 999 = ไม่จำกัด (แบบเดียวกับ ChocoCRM)

// สถานะที่โชว์ให้พนักงานเห็น: ใช้ได้ / ใช้แล้ว / หมดอายุ / ยกเลิก
export function redemptionState(r) {
  if (r.status === 'cancelled') return 'cancelled';
  if (r.status === 'used') return 'used';
  if (r.status === 'expired' || (r.expires_at && new Date(r.expires_at) <= new Date())) return 'expired';
  return 'usable';
}
const STATE_BADGE = { usable: ['green', 'ใช้ได้'], used: ['gray', 'ใช้แล้ว'], expired: ['red', 'หมดอายุ'], cancelled: ['red', 'ยกเลิก'] };
export const leftText = (r) => (r.qty_total >= UNLIMITED ? 'ไม่จำกัดจำนวนครั้ง' : `เหลือ ${fmt(r.qty_total - r.qty_used)} / ${fmt(r.qty_total)} ครั้ง`);

// รายการสิทธิ์ที่สมาชิกถืออยู่ (ใช้ทั้งหน้าสิทธิพิเศษและหน้าแพ็กเกจ)
export function HeldList({ rows, reload, emptyText }) {
  const [filter, setFilter] = useState('usable');
  const [ask, setAsk] = useState(null);       // { r, action: 'use' | 'cancel' }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const list = rows.filter((r) => { const s = redemptionState(r); return filter === 'all' ? true : filter === 'expired' ? (s === 'expired' || s === 'cancelled') : s === filter; });

  const run = async () => {
    setBusy(true); setError('');
    try {
      if (ask.action === 'use') { await api.useCode(ask.r.code); setOk(`ใช้สิทธิ์ “${ask.r.name_th}” แล้ว`); }
      else { await api.cancelRedemption(ask.r.id); setOk(`ยกเลิกสิทธิ์ “${ask.r.name_th}” แล้ว${ask.r.points_spent > 0 ? ` คืน ${fmt(ask.r.points_spent)} แต้ม` : ''}`); }
      setAsk(null); reload();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <div className="chips">
        {[['usable', 'ใช้ได้'], ['used', 'ใช้แล้ว'], ['expired', 'หมดอายุ / ยกเลิก'], ['all', 'ทั้งหมด']].map(([k, l]) => (
          <button key={k} type="button" className={`chip${filter === k ? ' on' : ''}`} onClick={() => { setFilter(k); setOk(''); }}>{l}</button>
        ))}
      </div>
      <Alert kind="ok">{ok}</Alert>
      {list.length === 0 ? <Empty>{emptyText}</Empty> : (
        <div className="cards">
          {list.map((r) => {
            const st = redemptionState(r); const [tone, label] = STATE_BADGE[st];
            // ยกเลิกได้เฉพาะสิทธิ์ที่แลกเอง และยังไม่เคยใช้ (สิทธิ์จากระดับ/แพ็กเกจยกเลิกทางนี้ไม่ได้)
            const canCancel = st === 'usable' && r.qty_used === 0 && r.source === 'redeem';
            return (
              <div key={r.id} className={`rcard${st !== 'usable' ? ' off' : ''}`}>
                <div className="rcard-top"><Badge tone="gold">{KIND[r.kind] || r.kind}</Badge><Badge tone={tone}>{label}</Badge></div>
                <h3>{r.name_th}</h3>
                <p className="mono">{r.code}</p>
                <p className="muted">{leftText(r)} · {r.expires_at ? `หมดอายุ ${fmtDate(r.expires_at)}` : 'ไม่มีวันหมดอายุ'}</p>
                {st === 'usable' && (
                  <div className="rcard-actions">
                    <Btn small onClick={() => { setError(''); setOk(''); setAsk({ r, action: 'use' }); }}>ใช้สิทธิ์</Btn>
                    {canCancel && <Btn small kind="ghost" onClick={() => { setError(''); setOk(''); setAsk({ r, action: 'cancel' }); }}>ยกเลิกสิทธิ์</Btn>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
      {ask && (
        <Confirm title={ask.action === 'use' ? 'ยืนยันใช้สิทธิ์' : 'ยืนยันยกเลิกสิทธิ์'} okLabel={ask.action === 'use' ? 'ใช้สิทธิ์' : 'ยกเลิกสิทธิ์'}
          busy={busy} error={error} onOk={run} onCancel={() => setAsk(null)}>
          <p><b>{ask.r.name_th}</b></p>
          <p className="mono">{ask.r.code}</p>
          <p className="muted">{ask.action === 'use' ? 'กดแล้วจะนับว่าใช้สิทธิ์ 1 ครั้ง ย้อนกลับไม่ได้' : ask.r.points_spent > 0 ? `ระบบจะคืน ${fmt(ask.r.points_spent)} แต้มให้สมาชิก` : 'สิทธิ์นี้จะใช้ไม่ได้อีก'}</p>
        </Confirm>
      )}
    </>
  );
}

function Catalog({ id, member, reload }) {
  const rewards = useLoad(() => api.rewards(), []);
  const [kind, setKind] = useState('all');
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [got, setGot] = useState(null);
  if (rewards.loading) return <Spinner />;
  if (rewards.error) return <Alert>{rewards.error}</Alert>;
  // โชว์เฉพาะที่พนักงานออกให้ได้ (สิทธิ์ที่แจกตามระดับ ระบบแจกเองตอนขึ้นระดับ)
  const all = rewards.data.filter((w) => w.staff_can_issue);
  const list = all.filter((w) => kind === 'all' || w.kind === kind);
  const have = member.points_available;

  const run = async () => {
    setBusy(true); setError('');
    try { const r = await api.redeem(id, ask.id); setGot({ ...r, name_th: ask.name_th }); setAsk(null); reload(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <>
      <div className="chips">
        {[['all', 'ทั้งหมด'], ['reward', 'ของรางวัล'], ['coupon', 'คูปอง'], ['smartcode', 'สมาร์ทโค้ด']].map(([k, l]) => (
          <button key={k} type="button" className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{l}</button>
        ))}
      </div>
      {list.length === 0 ? <Empty>ยังไม่มีสิทธิพิเศษในหมวดนี้</Empty> : (
        <div className="cards">
          {list.map((w) => {
            const short = w.points_cost - have; const tierLock = (w.min_tier_level || 1) > (member.tier_level || 1); const out = w.stock_left === 0;
            return (
              <div key={w.id} className="rcard">
                <div className="rcard-top"><Badge tone="gold">{KIND[w.kind] || w.kind}</Badge>
                  <b className="cost">{w.points_cost > 0 ? `${fmt(w.points_cost)} แต้ม` : 'แจกฟรี'}</b></div>
                <h3>{w.name_th}</h3>
                {w.detail && <p className="muted">{w.detail}</p>}
                <p className="muted">{w.stock_left === null ? 'ไม่จำกัดจำนวน' : `คงเหลือ ${fmt(w.stock_left)} สิทธิ์`}{w.valid_days ? ` · ใช้ได้ ${w.valid_days} วันหลังแลก` : ''}</p>
                {out ? <Badge tone="red">สิทธิ์หมดแล้ว</Badge>
                  : tierLock ? <Badge tone="gray">สำหรับระดับสูงกว่านี้</Badge>
                  : short > 0 ? <Badge tone="red">ขาดอีก {fmt(short)} แต้ม</Badge>
                  : <div className="rcard-actions"><Btn small onClick={() => { setError(''); setAsk(w); }}>แลกรับสิทธิ์</Btn></div>}
              </div>
            );
          })}
        </div>
      )}
      {ask && (
        <Confirm title="ยืนยันแลกรับสิทธิ์" okLabel="แลกรับสิทธิ์" busy={busy} error={error} onOk={run} onCancel={() => setAsk(null)}>
          <p><b>{ask.name_th}</b></p>
          <p className="muted">{ask.points_cost > 0 ? `ใช้ ${fmt(ask.points_cost)} แต้ม (คงเหลือหลังแลก ${fmt(have - ask.points_cost)} แต้ม)` : 'ไม่ใช้แต้ม'}</p>
        </Confirm>
      )}
      {got && (
        <Modal title="แลกรับสิทธิ์สำเร็จ" onClose={() => setGot(null)} footer={<Btn onClick={() => setGot(null)}>ตกลง</Btn>}>
          <div className="done"><p className="done-big">{got.name_th}</p><p>โค้ดสิทธิ์</p><p className="mono code-big">{got.code}</p>
            <p className="muted">ดูและกดใช้สิทธิ์ได้ที่แท็บ “ใช้สิทธิ์”</p></div>
        </Modal>
      )}
    </>
  );
}

export default function RewardsScreen({ id, data, reload }) {
  const [tab, setTab] = useState('use');
  const held = data.redemptions.filter((r) => r.source !== 'package');
  return (
    <Card pad={false}>
      <div className="card-tabs"><Tabs value={tab} onChange={setTab} items={[['use', 'ใช้สิทธิ์'], ['get', 'แลกรับสิทธิ์']]} /></div>
      <div className="card-body">
        {tab === 'use'
          ? <HeldList rows={held} reload={reload} emptyText="ไม่มีสิทธิพิเศษในสถานะนี้" />
          : <Catalog id={id} member={data.member} reload={reload} />}
      </div>
    </Card>
  );
}
