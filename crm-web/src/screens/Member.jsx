// หน้าลูกค้า (หลังค้นเจอ) — การ์ดหัว (ชื่อ แต้ม ปุ่มงาน) + 3 คอลัมน์: ให้แต้ม | ประวัติ | บัตร/ข้อมูลเครื่องประดับ/โน้ต
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Cols, Col, Tabs, Alert, Empty, Spinner, Badge, useLoad, go, fmt, baht, fmtDate, fmtDateTime, fmtPhone, fmtBirth, num, tierImg, setCurrentMember } from '../ui';
import EarnPanel from './Earn';
import RewardsScreen from './Rewards';
import PackagesScreen from './Packages';
import TierScreen from './Tier';
import InfoScreen from './Info';
import { MemberAdminBox } from './AdminMembers';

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

const MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const ACTIONS = [['rewards', 'สิทธิพิเศษ'], ['packages', 'แพ็กเกจ'], ['tier', 'ระบบสมาชิก'], ['info', 'ข้อมูลสมาชิก']];

// การ์ดหัวของลูกค้า — ใช้ทุกหน้าที่เปิดสมาชิกอยู่ (หน้าย่อยไม่มีแถวปุ่ม · children = แถวปุ่มที่หน้านั้นกำหนดเอง)
export function MemberHead({ data, id, actions, children }) {
  const m = data.member;
  const visits = num(m.crm_visit_count);
  const termsOk = (data.consents || []).some((c) => c.kind === 'terms' && c.granted);
  return (
    <section className="card mhead">
      <div className="card-body">
        <div className="mhead-top">
          <div className="mhead-info">
            <div className="pills">
              <span className="pill pill-on mcard-tier">{m.tier_name || 'สมาชิก'}</span>
              <span className="pill">{m.line_linked ? 'เชื่อม LINE แล้ว' : 'ยังไม่เชื่อม LINE'}</span>
              <span className="pill">{termsOk ? 'PDPA รับทราบแล้ว' : 'ยังไม่มีบันทึก PDPA'}</span>
              {m.member_status === 'suspended' && <span className="pill pill-red">ระงับการใช้งาน</span>}
            </div>
            <h2>{m.full_name}</h2>
            <p className="mhead-meta">{fmtPhone(m.phone)} · {m.member_code} · วันเกิด {fmtBirth(m.birth_date)} · มาครั้งล่าสุด {fmtDate(m.crm_last_visit_at)}</p>
          </div>
          <div className="mcard-pts">
            <small>แต้มคงเหลือ</small><b>{fmt(m.points_available)}</b>
            <span>ยอดซื้อสะสม {baht(m.crm_total_spend)} · {fmt(visits)} ครั้ง{visits ? ` · เฉลี่ย ${baht(num(m.crm_total_spend) / visits)}/ครั้ง` : ''}</span>
          </div>
        </div>
        {children && <div className="btn-row">{children}</div>}
        {actions && (
          <div className="btn-row">
            {ACTIONS.map(([k, label]) => <Btn key={k} kind="ghost" className="btn-grow" onClick={() => go(`/m/${id}/${k}`)}>{label}</Btn>)}
            <Btn kind="danger" className="btn-grow" data-act="finish" onClick={() => { setCurrentMember(null); go('/'); }}>จบรายการ</Btn>
          </div>
        )}
      </div>
    </section>
  );
}

function MemberHome({ data, id, reload, isNew }) {
  const m = data.member;
  const [tab, setTab] = useState('points');
  const ann = m.anniversary_day && m.anniversary_month ? `${m.anniversary_day} ${MONTHS[m.anniversary_month - 1]}` : '—';
  return (
    <>
      {isNew && <Alert kind="ok">สมัครสมาชิกสำเร็จ — รหัสสมาชิก {m.member_code}</Alert>}
      <MemberHead data={data} id={id} actions />
      <Cols className="member-grid">
        <Col><EarnPanel id={id} reload={reload} /></Col>
        <Col grow={1.4}>
          <Tabs value={tab} onChange={setTab} items={[['points', 'ประวัติการสะสมแต้ม'], ['use', 'ประวัติการใช้งาน']]} />
          <Card>{tab === 'points' ? <LedgerList rows={data.ledger} /> : <ActivityList id={id} />}</Card>
        </Col>
        <Col>
          <Card title="บัตรสมาชิก">
            <div className="mcard-img"><img src={tierImg(m.tier_level)} alt={`บัตรสมาชิกระดับ ${m.tier_name || ''}`} /></div>
            <p className="hint">ระดับ {m.tier_name || '—'} · {m.crm_tier_expires_at ? `ถึง ${fmtDate(m.crm_tier_expires_at)}` : 'ไม่หมดอายุ'} · สมาชิกตั้งแต่ {fmtDate(m.member_since)}</p>
          </Card>
          <Card title="ข้อมูลเครื่องประดับ" right={<button type="button" className="link" onClick={() => go(`/m/${id}/info`)}>แก้ไข</button>}>
            <dl className="kv">
              <div><dt>ไซซ์แหวน</dt><dd>{m.ring_size || '—'}</dd></div>
              <div><dt>โลหะที่ชอบ</dt><dd>{m.pref_metal || '—'}</dd></div>
              <div><dt>อัญมณีที่ชอบ</dt><dd>{m.pref_gems || '—'}</dd></div>
              <div><dt>วันครบรอบ</dt><dd>{ann}</dd></div>
            </dl>
          </Card>
          <Card title="โน้ตพนักงาน"><p className="note-text">{m.notes || '—'}</p></Card>
          <MemberAdminBox id={id} m={m} reload={reload} />
        </Col>
      </Cols>
    </>
  );
}

export default function MemberRoot({ id, sub }) {
  const m = useLoad(() => api.member(id), [id]);
  const isNew = /[?&]new=1/.test(window.location.hash);
  if (m.loading && !m.data) return <Spinner label="กำลังโหลดข้อมูลสมาชิก..." />;
  if (m.error) return <><Alert>{m.error}</Alert><div className="btn-row"><Btn kind="ghost" onClick={() => go('/')}>กลับหน้าค้นหา</Btn></div></>;
  const props = { id, data: m.data, reload: m.reload };
  const SUBS = { rewards: RewardsScreen, packages: PackagesScreen, tier: TierScreen, info: InfoScreen };
  const Sub = SUBS[sub];
  if (!Sub) return <MemberHome {...props} isNew={isNew} />;
  return (
    <>
      <MemberHead data={m.data} id={id} />
      <Sub {...props} />
      <div className="btn-row"><Btn kind="ghost" onClick={() => go(`/m/${id}`)}>กลับหน้าลูกค้า</Btn></div>
    </>
  );
}
