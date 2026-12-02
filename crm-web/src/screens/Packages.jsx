// แพ็กเกจ — ใช้สิทธิ์จากแพ็กเกจที่เปิดไว้ / เปิดแพ็กเกจใหม่
import { useState } from 'react';
import { api } from '../api';
import { Btn, Card, Tabs, Alert, Empty, Spinner, Badge, Confirm, Modal, useLoad, fmt, baht } from '../ui';
import { HeldList } from './Rewards';

function OpenList({ id, member, reload }) {
  const pk = useLoad(() => api.packages(), []);
  const [ask, setAsk] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [got, setGot] = useState(null);
  if (pk.loading) return <Spinner />;
  if (pk.error) return <Alert>{pk.error}</Alert>;
  if (!pk.data.length) return <Empty>ยังไม่มีแพ็กเกจที่เปิดขาย</Empty>;
  const have = member.points_available;

  const run = async () => {
    setBusy(true); setError('');
    try { const r = await api.openPackage(id, ask.id); setGot({ ...r, name_th: ask.name_th }); setAsk(null); reload(); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  };
  return (
    <>
      <div className="cards">
        {pk.data.map((k) => {
          const short = k.points_cost - have;
          return (
            <div key={k.id} className="rcard">
              <div className="rcard-top"><Badge tone="gold">แพ็กเกจ</Badge>
                <b className="cost">{k.points_cost > 0 ? `${fmt(k.points_cost)} แต้ม` : k.price_baht ? baht(k.price_baht) : 'ฟรี'}</b></div>
              <h3>{k.name_th}</h3>
              {k.detail && <p className="muted">{k.detail}</p>}
              <ul className="pk-items">{k.items.map((it) => <li key={it.reward_id}>{it.name_th} × {fmt(it.qty)}</li>)}</ul>
              <p className="muted">{k.valid_days ? `ใช้ได้ ${k.valid_days} วันหลังเปิด` : 'ไม่มีวันหมดอายุ'}{k.open_limit_member ? ` · เปิดได้ ${k.open_limit_member} ครั้ง/คน` : ''}</p>
              {short > 0 ? <Badge tone="red">ขาดอีก {fmt(short)} แต้ม</Badge>
                : <div className="rcard-actions"><Btn small onClick={() => { setError(''); setAsk(k); }}>เปิดแพ็กเกจ</Btn></div>}
            </div>
          );
        })}
      </div>
      {ask && (
        <Confirm title="ยืนยันเปิดแพ็กเกจ" okLabel="เปิดแพ็กเกจ" busy={busy} error={error} onOk={run} onCancel={() => setAsk(null)}>
          <p><b>{ask.name_th}</b></p>
          <p className="muted">{ask.points_cost > 0 ? `ใช้ ${fmt(ask.points_cost)} แต้ม` : ask.price_baht ? `ราคา ${baht(ask.price_baht)} — รับชำระเงินที่ระบบขายของร้านตามปกติ` : 'แพ็กเกจฟรี ไม่ใช้แต้ม'}</p>
        </Confirm>
      )}
      {got && (
        <Modal title="เปิดแพ็กเกจสำเร็จ" onClose={() => setGot(null)} footer={<Btn onClick={() => setGot(null)}>ตกลง</Btn>}>
          <div className="done"><p className="done-big">{got.name_th}</p>
            {(got.redemptions || []).map((r) => <p key={r.id}>{r.name_th} × {fmt(r.qty_total)} <span className="mono">({r.code})</span></p>)}
            <p className="muted">กดใช้สิทธิ์ได้ที่แท็บ “ใช้แพ็กเกจ”</p></div>
        </Modal>
      )}
    </>
  );
}

export default function PackagesScreen({ id, data, reload }) {
  const [tab, setTab] = useState('use');
  const held = data.redemptions.filter((r) => r.source === 'package');
  return (
    <Card pad={false}>
      <div className="card-tabs"><Tabs value={tab} onChange={setTab} items={[['use', 'ใช้แพ็กเกจ'], ['open', 'เปิดแพ็กเกจ']]} /></div>
      <div className="card-body">
        {tab === 'use'
          ? <HeldList rows={held} reload={reload} emptyText="ไม่มีสิทธิ์จากแพ็กเกจในสถานะนี้" />
          : <OpenList id={id} member={data.member} reload={reload} />}
      </div>
    </Card>
  );
}
