// หน้าสมาชิก (หลังค้นเจอ) — การ์ดสมาชิกด้านซ้าย + ปุ่มงาน 5 อย่างด้านขวา แบบ ChocoCRM
import { useState } from 'react';
import { api } from '../api';
import { Icon, Btn, Card, Tabs, Alert, Empty, Spinner, Badge, useLoad, go, fmt, baht, fmtDate, fmtDateTime, fmtPhone, fmtBirth, num, tierImg } from '../ui';
import EarnScreen from './Earn';
import RewardsScreen from './Rewards';
import PackagesScreen from './Packages';
import TierScreen from './Tier';
import InfoScreen from './Info';

export const LEDGER_LABEL = {
  earn: 'สะสมแต้ม', bonus: 'แต้มพิเศษ', welcome: 'แต้มต้อนรับ', game: 'แต้มจากเกม', redeem: 'แลกสิทธิพิเศษ',
  package: 'เปิดแพ็กเกจ', refund: 'คืนแต้ม', adjust: 'ปรับแต้ม', cancel: 'ยกเลิกรายการ', expire: 'แต้มหมดอายุ',
};

export function LedgerList({ rows }) {
  if (!rows.length) return <Empty>ยังไม่มีรายการ</Empty>;
  return (
    <ul className="rows">
      {rows.map((l) => (
        <li key={l.id} className="row">
          <div className="row-main">
            <b>{LEDGER_LABEL[l.type] || l.type}{l.cancelled && <Badge tone="red">ถูกยกเลิก</Badge>}</b>
            <span>{fmtDateTime(l.created_at)}{l.amount_baht !== null && l.amount_baht !== undefined ? ` · ยอด ${baht(l.amount_baht)}` : ''}
              {l.receipt_ref ? ` · ${l.receipt_ref}` : ''}{l.reason ? ` · ${l.reason}` : ''}{l.by_name ? ` · โดย ${l.by_name}` : ''}</span>
          </div>
          <div className={`row-pts ${l.points >= 0 ? 'plus' : 'minus'}`}>{l.points > 0 ? '+' : ''}{fmt(l.points)}</div>
        </li>
      ))}
    </ul>
  );
}

const ACT_LABEL = { issue: 'รับสิทธิ์', use: 'ใช้สิทธิ์', cancel: 'ยกเลิกสิทธิ์', open: 'เปิดแพ็กเกจ' };
function ActivityList({ id }) {
  const a = useLoad(async () => {
    const [r, p] = await Promise.all([api.activity(id, 'rewards', 3650), api.activity(id, 'packages', 3650)]);
    return [...r, ...p].sort((x, y) => new Date(y.at) - new Date(x.at));
  }, [id]);
  if (a.loading) return <Spinner />;
  if (a.error) return <Alert>{a.error}</Alert>;
  if (!a.data.length) return <Empty>ยังไม่มีประวัติการใช้งาน</Empty>;
  return (
    <ul className="rows">
      {a.data.map((x, i) => (
        <li key={i} className="row">
          <div className="row-main"><b>{ACT_LABEL[x.action] || x.action} · {x.title}</b><span>{fmtDateTime(x.at)}{x.qty > 1 && x.qty < 999 ? ` · ${x.qty} สิทธิ์` : ''}</span></div>
          {x.points !== 0 && <div className={`row-pts ${x.points > 0 ? 'plus' : 'minus'}`}>{x.points > 0 ? '+' : ''}{fmt(x.points)}</div>}
        </li>
      ))}
    </ul>
  );
}

const TILES = [
  ['earn', 'coins', 'สะสมแต้ม', 'ให้แต้มจากยอดซื้อ / แต้มพิเศษ'],
  ['rewards', 'gift', 'สิทธิพิเศษ', 'ใช้สิทธิ์ / แลกรับสิทธิ์'],
  ['packages', 'box', 'แพ็กเกจ', 'ใช้แพ็กเกจ / เปิดแพ็กเกจ'],
  ['tier', 'crown', 'ระบบสมาชิก', 'ระดับและความคืบหน้า'],
  ['info', 'idCard', 'ข้อมูลสมาชิก', 'แก้ไขโปรไฟล์ / PDPA / ประวัติแต้ม'],
];

export function MemberCard({ m, compact }) {
  return (
    <div className={`mcard${compact ? ' mcard-compact' : ''}`}>
      <div className="mcard-img"><img src={tierImg(m.tier_level)} alt={`บัตรสมาชิกระดับ ${m.tier_name || ''}`} />
        <span className="mcard-tier">{m.tier_name || 'สมาชิก'}</span></div>
      <div className="mcard-info">
        <h2>{m.full_name}{m.member_status === 'suspended' && <Badge tone="red">ระงับการใช้งาน</Badge>}</h2>
        <div className="mcard-meta"><span>{m.member_code}</span><span>{fmtPhone(m.phone)}</span></div>
        {!compact && (
          <dl className="kv">
            <div><dt>วันเกิด</dt><dd>{fmtBirth(m.birth_date)}</dd></div>
            <div><dt>มาครั้งล่าสุด</dt><dd>{fmtDate(m.crm_last_visit_at)}</dd></div>
            <div><dt>สมาชิกตั้งแต่</dt><dd>{fmtDate(m.member_since)}</dd></div>
            <div><dt>LINE</dt><dd>{m.line_linked ? 'เชื่อมแล้ว' : 'ยังไม่เชื่อม'}</dd></div>
          </dl>
        )}
      </div>
      <div className="mcard-pts"><small>แต้มคงเหลือ</small><b>{fmt(m.points_available)}</b></div>
    </div>
  );
}

function MemberHome({ data, id, isNew }) {
  const m = data.member;
  const [tab, setTab] = useState('points');
  const visits = num(m.crm_visit_count);
  const stats = [
    ['แต้มคงเหลือ', fmt(m.points_available)],
    ['จำนวนครั้งที่มา', fmt(visits)],
    ['ยอดสะสม', baht(m.crm_total_spend)],
    ['ยอดเฉลี่ยต่อครั้ง', baht(visits ? num(m.crm_total_spend) / visits : 0)],
  ];
  return (
    <div className="member-grid">
      <div className="member-left">
        {isNew && <Alert kind="ok">สมัครสมาชิกสำเร็จ — รหัสสมาชิก {m.member_code}</Alert>}
        <Card pad={false}><MemberCard m={m} /></Card>
        <div className="stats">{stats.map(([l, v]) => <div key={l} className="stat"><small>{l}</small><b>{v}</b></div>)}</div>
        <Card pad={false}>
          <div className="card-tabs"><Tabs value={tab} onChange={setTab} items={[['points', 'ประวัติการสะสมแต้ม'], ['use', 'ประวัติการใช้งาน']]} /></div>
          <div className="card-body">{tab === 'points' ? <LedgerList rows={data.ledger} /> : <ActivityList id={id} />}</div>
        </Card>
      </div>
      <div className="member-right">
        <div className="tiles">
          {TILES.map(([k, icon, label, sub]) => (
            <button key={k} type="button" className="tile" onClick={() => go(`/m/${id}/${k}`)}>
              <span className="tile-ic"><Icon name={icon} size={30} /></span><b>{label}</b><small>{sub}</small>
            </button>
          ))}
        </div>
        <Btn kind="dark" block icon="check" onClick={() => go('/')}>จบรายการ</Btn>
      </div>
    </div>
  );
}

export default function MemberRoot({ id, sub }) {
  const m = useLoad(() => api.member(id), [id]);
  const isNew = /[?&]new=1/.test(window.location.hash);
  if (m.loading && !m.data) return <div className="page"><Spinner label="กำลังโหลดข้อมูลสมาชิก..." /></div>;
  if (m.error) return (
    <div className="page page-narrow"><Alert>{m.error}</Alert><Btn kind="ghost" onClick={() => go('/')}>กลับหน้าค้นหา</Btn></div>
  );
  const props = { id, data: m.data, reload: m.reload };
  const SUBS = { earn: EarnScreen, rewards: RewardsScreen, packages: PackagesScreen, tier: TierScreen, info: InfoScreen };
  const Sub = SUBS[sub];
  const title = (TILES.find((t) => t[0] === sub) || [])[2];
  return (
    <div className="page">
      {Sub ? (
        <>
          <button type="button" className="back-link" onClick={() => go(`/m/${id}`)}>‹ กลับหน้าสมาชิก</button>
          <Card pad={false} className="sub-head"><MemberCard m={m.data.member} compact /></Card>
          <h1 className="page-title">{title}</h1>
          <Sub {...props} />
        </>
      ) : (
        <>
          <button type="button" className="back-link" onClick={() => go('/')}>‹ กลับหน้าค้นหา</button>
          <MemberHome {...props} isNew={isNew} />
        </>
      )}
    </div>
  );
}
