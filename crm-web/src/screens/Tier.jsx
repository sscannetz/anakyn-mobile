// ระบบสมาชิก — ระดับปัจจุบัน ความคืบหน้าขึ้นระดับ และเกณฑ์รักษาระดับ
import { api } from '../api';
import { Card, Cols, Col, Alert, Empty, Spinner, Badge, useLoad, fmt, baht, fmtDate, tierImg } from '../ui';

function Progress({ label, value, target, note }) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div className="prog">
      <div className="prog-top"><span>{label}</span><b>{baht(value)} / {baht(target)}</b></div>
      <div className="prog-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="prog-fill" style={{ width: `${pct}%` }} /></div>
      <small>{note}</small>
    </div>
  );
}

export default function TierScreen({ data }) {
  const m = data.member; const t = data.tier;
  const tiers = useLoad(() => api.tiers(), []);
  if (!t) return <Alert kind="info">สมาชิกยังไม่มีระดับ</Alert>;
  const upLeft = t.up_spend !== null && t.up_spent !== null ? Math.max(0, t.up_spend - t.up_spent) : null;
  const keepLeft = t.keep_spend !== null && t.keep_spent !== null ? Math.max(0, t.keep_spend - t.keep_spent) : null;
  const mine = (tiers.data || []).find((x) => x.level === t.level);
  return (
    <>
      <Cols>
        <Col>
          <Card title="ระดับปัจจุบัน">
            <div className="tier-now">
              <img src={tierImg(t.level)} alt={`บัตรสมาชิกระดับ ${t.name_th}`} />
              <div className="pills"><span className="pill pill-on">{t.name_th}</span>
                <span className="pill">{m.crm_tier_expires_at ? `ถึง ${fmtDate(m.crm_tier_expires_at)}` : 'ไม่หมดอายุ'}</span></div>
              {t.tagline_th && <p className="muted">{t.tagline_th}</p>}
              <p className="hint">เข้าระดับนี้เมื่อ {fmtDate(m.crm_tier_since)}</p>
            </div>
            {t.benefits && <p className="benefits">{t.benefits}</p>}
          </Card>
        </Col>
        <Col grow={1.4}>
          <Card title="ความคืบหน้า">
            {t.next_name && t.up_spend !== null ? (
              <Progress label={`ขึ้นระดับ ${t.next_name}`} value={t.up_spent || 0} target={t.up_spend}
                note={upLeft > 0 ? `ซื้อเพิ่มอีก ${baht(upLeft)}${t.up_window_days ? ` ภายใน ${fmt(t.up_window_days)} วัน` : ''} (นับเฉพาะยอดหลังเข้าระดับนี้)` : 'ยอดถึงเกณฑ์แล้ว ระบบจะปรับระดับให้เมื่อเปิดข้อมูลสมาชิกครั้งถัดไป'} />
            ) : <p className="muted">ระดับนี้เป็นระดับสูงสุดแล้ว</p>}
            {t.keep_spend !== null && m.crm_tier_expires_at && (
              <Progress label={`รักษาระดับ ${t.name_th}`} value={t.keep_spent || 0} target={t.keep_spend}
                note={keepLeft > 0 ? `ต้องมียอดอีก ${baht(keepLeft)} ก่อนวันที่ ${fmtDate(m.crm_tier_expires_at)}${t.down_name ? ` ไม่เช่นนั้นจะลดเป็น ${t.down_name}` : ''}` : `ยอดถึงเกณฑ์รักษาระดับแล้ว ระดับจะต่ออายุเมื่อครบกำหนด ${fmtDate(m.crm_tier_expires_at)}`} />
            )}
          </Card>
        </Col>
        <Col>
          <Card title={`สิทธิ์เมื่อขึ้นระดับ ${t.name_th}`}>
            {tiers.loading ? <Spinner /> : !mine || !mine.rewards || mine.rewards.length === 0 ? <Empty>ระดับนี้ไม่มีสิทธิ์ที่แจกให้อัตโนมัติ</Empty> : (
              <ul className="rows">
                {mine.rewards.map((r) => (
                  <li key={r.reward_id || r.name_th} className="row"><div className="row-main"><b>{r.name_th}</b></div>
                    <div className="row-num">{r.qty >= 999 ? 'ไม่จำกัด' : `${fmt(r.qty)} ครั้ง`}</div></li>
                ))}
              </ul>
            )}
            <p className="hint">ดูสิทธิ์ที่ลูกค้าถืออยู่และกดใช้ได้ที่หน้า “สิทธิพิเศษ”</p>
          </Card>
        </Col>
      </Cols>

      <Card title="ระดับสมาชิกทั้งหมด">
        {tiers.loading ? <Spinner /> : tiers.error ? <Alert>{tiers.error}</Alert> : (
          <div className="tier-list">
            {tiers.data.filter((x) => x.is_active).map((x) => (
              <div key={x.id} className={`tier-item${x.level === t.level ? ' on' : ''}`}>
                <img src={tierImg(x.level)} alt="" />
                <div>
                  <h4>{x.name_th} {x.level === t.level && <Badge tone="gold">ระดับปัจจุบัน</Badge>}</h4>
                  <p className="muted">
                    {x.up_spend !== null ? `ขึ้นระดับถัดไป: ยอดสะสม ${baht(x.up_spend)}${x.up_window_days ? ` ใน ${fmt(x.up_window_days)} วัน` : ''}` : 'ระดับสูงสุด'}
                    {x.keep_spend !== null ? ` · รักษาระดับ: ${baht(x.keep_spend)}${x.keep_window_days ? ` ใน ${fmt(x.keep_window_days)} วัน` : ''}` : ''}
                    {x.valid_days ? ` · อายุระดับ ${fmt(x.valid_days)} วัน` : ' · ไม่หมดอายุ'}
                  </p>
                  {x.rewards && x.rewards.length > 0 && <p className="muted">สิทธิ์เมื่อขึ้นระดับ: {x.rewards.map((r) => `${r.name_th}${r.qty >= 999 ? '' : ` ×${r.qty}`}`).join(' · ')}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
