// ทดสอบเว็บสมาชิกทั้งเส้นด้วยเบราว์เซอร์จริง กับเซิร์ฟเวอร์ทดสอบ (LINE/SMS ปลอม) — รีเซ็ตฐานจำลอง + เปิด member_devserver ก่อนรัน
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const B = 'http://127.0.0.1:' + (process.argv[2] || 4600), WEB = B + '/member/';
let pass = 0, fail = 0;
const ok = (n, c, x) => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + n + (c ? '' : ' → ' + JSON.stringify(x === undefined ? null : x).slice(0, 400))); };
const call = async (m, p, body, tok) => { const r = await fetch(B + p, { method: m, headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: body ? JSON.stringify(body) : undefined }); return r.json().catch(() => null); };
const otpOf = async (to) => { const all = (await call('GET', '/__test/sms')).filter((x) => x.to === to); return (all[all.length - 1].text.match(/(\d{6})/) || [])[1]; };

(async () => {
  const admin = (await call('POST', '/api/auth/login', { email: 'admin@test.local', password: 'test-pass-1' })).token;
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(() => { window.MEMBER_API_BASE = '/api'; });
  let who = 'e1', lineUrl = '';
  await ctx.route('https://fonts.googleapis.com/**', (r) => r.abort()); await ctx.route('https://fonts.gstatic.com/**', (r) => r.abort());
  // LINE ปลอม: พากลับมาที่เว็บสมาชิกพร้อม code ของผู้ใช้ทดสอบ (เหมือนลูกค้ากดอนุญาตใน LINE)
  await ctx.route('https://access.line.me/**', (r) => { lineUrl = r.request().url(); const u = new URL(lineUrl); r.fulfill({ status: 302, headers: { location: `${u.searchParams.get('redirect_uri')}?code=ok-${who}&state=${u.searchParams.get('state')}` } }); });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED/.test(m.text())) errors.push('console: ' + m.text()); });
  const txt = () => page.locator('#root').innerText();
  const to = async (h) => { await page.goto(WEB + '#' + h); await page.waitForLoadState('networkidle'); await page.waitForTimeout(150); };
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

  // ── เข้าสู่ระบบ ──
  await page.goto(WEB); await page.waitForSelector('.login-card');
  ok('หน้าเข้าสู่ระบบตามแบบ: โลโก้ · LINE · หรือ · สมาชิกใหม่ · TH/EN (EN ยังไม่เปิดใช้)', (await txt()).includes('เข้าสู่ระบบผ่าน LINE') && (await txt()).includes('หรือ') && (await txt()).includes('สมาชิกใหม่ สมัครสมาชิกที่นี่') && await page.locator('.lang button:has-text("EN")').isDisabled() && await page.locator('.logo').count() === 1);
  await page.click('button:has-text("สมาชิกใหม่")'); await page.waitForSelector('.sheet');
  ok('แผ่นเลือกช่องทางการสมัคร', (await page.locator('.sheet').innerText()).includes('เลือกช่องทางการสมัครสมาชิก') && (await page.locator('.sheet').innerText()).includes('สมัครสมาชิกผ่าน LINE'));
  await page.click('.sheet button:has-text("สมัครสมาชิกผ่าน LINE")'); await page.waitForSelector('.line-ok');
  const lu = new URL(lineUrl);
  ok('ลิงก์ไป LINE ถูกต้อง: ไม่มีความลับ · มี state/nonce · ขอแค่ profile openid', lu.pathname === '/oauth2/v2.1/authorize' && lu.searchParams.get('client_id') === 'test-cid' && lu.searchParams.get('redirect_uri') === WEB && lu.searchParams.get('state').length >= 32 && lu.searchParams.get('nonce').length >= 32 && lu.searchParams.get('scope') === 'profile openid' && !lineUrl.includes('secret'), lineUrl);
  ok('กลับจาก LINE → หน้าสมัคร · เอา code ออกจากที่อยู่แล้ว', (await txt()).includes('เข้าสู่ระบบ LINE แล้ว: ไลน์ e1') && !page.url().includes('code='), page.url());
  await page.click('button:has-text("ลงทะเบียน")'); ok('ไม่กรอก → เตือน ไม่ส่ง SMS', (await txt()).includes('กรุณากรอกเบอร์มือถือ') && (await call('GET', '/__test/sms')).length === 0);
  await page.fill('input[inputmode=tel]', '081-555-0001'); await page.fill('input[autocomplete=given-name]', 'พิมพ์ชนก'); await page.fill('input[autocomplete=family-name]', 'ศรีวัฒนา');
  await page.selectOption('select', 'female'); await page.fill('input[type=date]', '1990-03-12');
  await page.click('button:has-text("ลงทะเบียน")'); ok('ไม่ติ๊กรับทราบประกาศ → เตือน (ระบบไม่ติ๊กให้ก่อน)', (await txt()).includes('กรุณาอ่านและรับทราบประกาศ'));
  await page.check('.check >> nth=0'); await page.click('button:has-text("ลงทะเบียน")'); await page.waitForSelector('.otp');
  ok('ขั้นยืนยันเบอร์: บอกว่าส่งรหัสไปเบอร์ไหน (ปิดเลขกลาง)', (await txt()).includes('081-xxx-0001') && (await txt()).includes('ยืนยันเบอร์โทร'));
  const code = await otpOf('0815550001');
  await page.fill('.otp', code === '111111' ? '222222' : '111111'); await page.click('button:has-text("ยืนยัน")'); await page.waitForSelector('.alert-err');
  ok('รหัสผิด → เตือน', (await txt()).includes('รหัสไม่ถูกต้อง'));
  await page.fill('.otp', code); await page.click('button:has-text("ยืนยัน")'); await page.waitForSelector('.mcard');
  let t = await txt();
  ok('สมัครสำเร็จ → หน้าหลักตามแบบ: บัตร ระดับ แต้มต้อนรับ 10 ความคืบหน้า ทางลัด สิทธิพิเศษ', t.includes('สมัครสมาชิกสำเร็จ') && t.includes('ESSENCE MEMBER') && t.includes('พิมพ์ชนก ศรีวัฒนา') && (await page.locator('.mcard .pts b').innerText()) === '10' && t.includes('ซื้อเพิ่มอีก 100,000 บาท เพื่อเลื่อนเป็น SIGNATURE') && t.includes('ประวัติแต้ม') && t.includes('แพ็กเกจ / จอง') && t.includes('สิทธิพิเศษสำหรับคุณ') && t.includes('ล่าสุด: แต้มต้อนรับ'), t);
  ok('ปุ่มเล่นเกมรับแต้ม: ยังไม่เปิดใช้ กดไม่ได้', await page.locator('.short button:has-text("เล่นเกมรับแต้ม")').isDisabled() && (await page.locator('.short').innerText()).includes('ยังไม่เปิดใช้'));
  ok('แถบเมนูล่าง 4 ส่วนตามแบบ', (await page.locator('.tabbar button').allInnerTexts()).join('|') === 'หน้าหลัก|สิทธิพิเศษ|แพ็กเกจ|โปรไฟล์' && (await page.locator('.tabbar .on').innerText()) === 'หน้าหลัก');
  const keys = await page.evaluate(() => Object.keys(localStorage));
  ok('เก็บ token แยกจากของพนักงาน', keys.includes('anakyn_member_token') && !keys.includes('anakyn_token'), keys);

  // ── ร้านเตรียมของ: สิทธิพิเศษ 5 แต้ม + ให้แต้ม + เปิดแพ็กเกจ ──
  const mem = (await call('GET', '/api/crm/members?search=0815550001', null, admin)).members[0];
  await call('POST', '/api/crm/rewards', { kind: 'reward', name_th: 'ส่วนลด 1,000 บาท', points_cost: 5, detail: 'ใช้ได้ 1 สิทธิ์ต่อใบเสร็จ', min_spend: 5000 }, admin);
  await call('POST', '/api/crm/rewards', { kind: 'coupon', name_th: 'Private Event Invitation', points_cost: 100 }, admin);
  await call('POST', `/api/crm/members/${mem.id}/earn`, { amount: 45000, receipt_ref: 'INV-2569-0031' }, admin);
  const pk = (await call('GET', '/api/crm/packages', null, admin))[0]; await call('POST', `/api/crm/members/${mem.id}/packages`, { package_id: pk.id }, admin);

  // ── สิทธิพิเศษ ──
  await to('/rewards'); await page.waitForSelector('.rcard');
  t = await txt();
  ok('หน้าสิทธิพิเศษตามแบบ: แท็บ 5 · แท็บย่อย 3 · แต้มของคุณ · การ์ด 2 คอลัมน์', (await page.locator('.tabs >> nth=0').locator('.tab').allInnerTexts()).join('|') === 'ของรางวัลสำหรับคุณ|พร้อมใช้|ใช้แล้ว|หมดอายุ|ยกเลิก' && (await page.locator('.tabs-sm .tab').allInnerTexts()).join('|') === 'ทั้งหมด|ของรางวัล|คูปอง' && t.includes('แต้มของคุณ: 55 แต้ม') && await page.locator('.rcard').count() === 2 && t.includes('5 แต้ม · แลกได้') && t.includes('100 แต้ม · ขาดอีก 45 แต้ม'), t);
  await page.click('.tabs-sm .tab:has-text("คูปอง")'); ok('กรองคูปอง', await page.locator('.rcard').count() === 1 && (await txt()).includes('Private Event Invitation'));
  await page.click('.rcard button'); await page.waitForSelector('.rimg.big');
  ok('แต้มไม่พอ → ปุ่มแลกกดไม่ได้ บอกว่าขาดเท่าไร', await page.locator('button:has-text("แต้มไม่พอ ขาดอีก 45 แต้ม")').isDisabled());
  await to('/rewards'); await page.click('.rcard:has-text("ส่วนลด 1,000 บาท") button'); await page.waitForSelector('.rimg.big');
  t = await txt(); ok('รายละเอียดสิทธิ์: ชื่อ ประเภท แต้ม เงื่อนไข ยอดขั้นต่ำ', t.includes('ส่วนลด 1,000 บาท') && t.includes('ของรางวัล · ใช้ 5 แต้ม') && t.includes('ใช้ได้ 1 สิทธิ์ต่อใบเสร็จ') && t.includes('ซื้อขั้นต่ำ 5,000 บาท'), t);
  await page.click('button:has-text("แลกด้วย 5 แต้ม")'); await page.waitForSelector('.sheet');
  ok('ยืนยันก่อนแลก: บอกแต้มที่ใช้และที่เหลือ', (await page.locator('.sheet').innerText()).includes('ใช้ 5 แต้ม จากที่มี 55 แต้ม · เหลือ 50 แต้ม'));
  await page.click('.sheet button:has-text("ยืนยัน")'); await page.waitForSelector('.qr-box svg');
  t = await txt(); const mcode = (t.match(/AKG-[A-Z0-9]{4}-[A-Z0-9]{4}/) || [])[0];
  ok('แลกแล้ว → QR + รหัสให้พนักงาน + ปุ่มยกเลิกและคืนแต้ม', !!mcode && t.includes('แสดง QR นี้ให้พนักงาน') && t.includes('ยกเลิกและคืนแต้ม') && page.url().includes('#/reward/r/'), t);
  await to('/'); ok('หน้าหลัก: แต้มเหลือ 50 · สิทธิ์ที่แลกขึ้นปุ่ม "ใช้"', (await page.locator('.mcard .pts b').innerText()) === '50' && await page.locator('.row:has-text("ส่วนลด 1,000 บาท") button:has-text("ใช้")').count() === 1);
  await to('/rewards/issued'); await page.waitForSelector('.row');
  ok('แท็บพร้อมใช้: มีสิทธิ์ที่แลก (ไม่ปนสิทธิ์ของแพ็กเกจ)', await page.locator('.row').count() === 1 && (await txt()).includes('ส่วนลด 1,000 บาท'));
  await page.click('.row button'); await page.waitForSelector('.qr-box svg'); await page.click('button:has-text("ยกเลิกและคืนแต้ม")'); await page.waitForSelector('.sheet');
  await page.click('.sheet button:has-text("ยืนยัน")'); await page.waitForFunction(() => location.hash === '#/rewards/cancelled'); await page.waitForSelector('.row');
  ok('ยกเลิกและคืนแต้ม → ไปแท็บยกเลิก', (await txt()).includes('ส่วนลด 1,000 บาท'));
  await to('/'); ok('แต้มคืนเป็น 55', (await page.locator('.mcard .pts b').innerText()) === '55');
  const use = await call('POST', '/api/crm/redemptions/use', { code: mcode }, admin); ok('โค้ดที่ยกเลิกแล้ว พนักงานใช้ไม่ได้', !!use.error, use);

  // ── แพ็กเกจ ──
  await to('/services'); await page.waitForSelector('.row');
  t = await txt(); ok('หน้าแพ็กเกจตามแบบ: แท็บ 4 · แพ็กเกจของฉัน เหลือ 3 / 3 · นัดหมาย = ลิงก์เว็บจองคิว', (await page.locator('.tab').allInnerTexts()).join('|') === 'พร้อมใช้|ใช้แล้ว|หมดอายุ|ยกเลิก' && t.includes('เหลือ 3 / 3') && t.includes('นัดหมายของฉัน') && (await page.locator('a.btn').getAttribute('href')) === 'https://reserve.anakyngems.com' && (await page.locator('a.btn').getAttribute('rel')).includes('noopener'), t);
  await page.click('.tab:has-text("ใช้แล้ว")'); ok('แท็บใช้แล้ว: ยังไม่มี', (await txt()).includes('ไม่มีแพ็กเกจในกลุ่มนี้'));

  // ── โปรไฟล์ ──
  await to('/account'); await page.waitForSelector('.kv');
  t = await txt(); ok('หน้าโปรไฟล์ตามแบบ: ข้อมูลสมาชิก 6 แถว · ข้อมูลส่วนตัว · ความยินยอม · ออกจากระบบ', await page.locator('.card >> nth=0').locator('.row').count() === 6 && t.includes('ESSENCE · AK-0001') && t.includes('แต้มของร้านไม่มีวันหมดอายุ') && t.includes('081-555-0001') && t.includes('12 มีนาคม 2533') && t.includes('หญิง') && t.includes('รับทราบประกาศเวอร์ชัน') && t.includes('ออกจากระบบ') && t.includes('แต้มสะสมทั้งหมด 55 แต้ม'), t);
  ok('ปิดบัญชีสมาชิก: ยังไม่เปิดใช้ + บอกให้ติดต่อร้าน', await page.locator('button:has-text("ปิดบัญชีสมาชิก")').isDisabled() && t.includes('กรุณาติดต่อร้าน'));
  await page.click('button:has-text("แก้ไข")'); await page.waitForSelector('.sheet');
  ok('แก้ไขข้อมูล: เบอร์โทรและวันเกิดแก้เองไม่ได้', await page.locator('.sheet input[disabled]').count() === 2);
  await page.locator('.sheet .grid2 input').first().fill('54'); await page.click('.sheet button:has-text("บันทึก")'); await page.waitForFunction(() => !document.querySelector('.sheet'));
  await page.waitForFunction(() => document.querySelector('.kv').innerText.includes('54'), null, { timeout: 5000 }).catch(() => {});
  ok('บันทึกไซส์แหวน', (await page.locator('.kv').innerText()).includes('54'));
  const before = await page.isChecked('.check input'); await page.click('.check input'); await page.waitForFunction((b) => document.querySelector('.check input').checked !== b && !document.querySelector('.check input').disabled, before);
  const cons = (await call('GET', `/api/crm/members/${mem.id}`, null, admin)).consents.find((c) => c.kind === 'marketing');
  ok('สลับการรับข่าวสาร → ร้านเห็นความยินยอมใหม่จากเว็บสมาชิก', cons.granted === !before && cons.channel === 'member_web', cons);
  await page.click('button:has-text("ดูนโยบายความเป็นส่วนตัว")'); await page.waitForSelector('.notice');
  ok('นโยบายความเป็นส่วนตัว', (await txt()).includes('ผู้ควบคุมข้อมูลส่วนบุคคล'));

  // ── ประวัติแต้ม / บัตร ──
  await to('/history'); await page.waitForSelector('.row');
  t = await txt(); ok('ประวัติแต้ม แท็บได้รับ: ซื้อสินค้า 45,000 บาท +45 · แต้มต้อนรับ +10 · จัดกลุ่มตามเดือน', (await page.locator('.tab').allInnerTexts()).join('|') === 'ได้รับ|ใช้แล้ว|หมดอายุ|ยกเลิก' && t.includes('ซื้อสินค้า · 45,000 บาท') && t.includes('INV-2569-0031') && t.includes('+45') && t.includes('แต้มต้อนรับ') && t.includes('+10') && /256\d/.test(await page.locator('.card-head h2').first().innerText()) && t.includes('แต้มสะสมทั้งหมด 55 · ใช้ไป 0 · คงเหลือ 55'), t);
  await page.click('.tab:has-text("ใช้แล้ว")'); ok('แท็บใช้แล้ว: แลกสิทธิพิเศษ −5', (await txt()).includes('แลกสิทธิพิเศษ · ส่วนลด 1,000 บาท') && (await txt()).includes('−5'));
  await page.click('.tab:has-text("ยกเลิก")'); ok('แท็บยกเลิก: คืนแต้ม +5', (await txt()).includes('คืนแต้ม') && (await txt()).includes('+5'));
  await page.click('.tab:has-text("หมดอายุ")'); ok('แท็บหมดอายุ: ไม่มี', (await txt()).includes('ไม่มีรายการ'));
  await to('/card'); await page.waitForSelector('.qr-box svg'); await page.waitForSelector('.tier');
  t = await txt(); ok('บัตรสมาชิกตามแบบ: QR สมาชิก · รหัส · สิทธิ์ของระดับ · ตารางระดับ 4', t.includes('QR สมาชิก') && t.includes('AK-0001') && t.includes('สิทธิ์ของระดับ ESSENCE') && await page.locator('.tier').count() === 4 && t.includes('ESSENCE (ระดับของคุณ)') && t.includes('ซื้อสะสม 100,000 บาท ใน 365 วัน') && t.includes('20,000 บาท') && (await page.locator('.tabbar .on').innerText()) === 'โปรไฟล์', t);

  // ── ขนาดจอ ──
  let fit = true; const bad = [];
  for (const w of [390, 320]) { await page.setViewportSize({ width: w, height: 700 }); for (const h of ['/', '/rewards', '/rewards/issued', '/services', '/account', '/history', '/card', '/policy']) { await to(h); if (!(await fits())) { fit = false; bad.push(w + h); } } }
  ok('ไม่ล้นแนวนอนทุกหน้า (จอ 390 และ 320)', fit, bad);
  await page.setViewportSize({ width: 1280, height: 800 }); await to('/');
  const box = await page.locator('#root').boundingBox(); ok('จอคอม: แสดงเป็นคอลัมน์กลางจอ กว้างไม่เกิน 480', box.width <= 480 && Math.abs(box.x - (1280 - box.width) / 2) < 2, box);
  await page.setViewportSize({ width: 390, height: 800 });

  // ── ออก / เข้าใหม่ / กันลิงก์ปลอม ──
  await to('/account'); await page.click('button:has-text("ออกจากระบบ")'); await page.waitForSelector('.login-card');
  ok('ออกจากระบบ → ลบ token', !(await page.evaluate(() => Object.keys(localStorage))).includes('anakyn_member_token'));
  await page.goto(WEB + '?code=ok-e1&state=' + 'f'.repeat(48)); await page.waitForSelector('.login-card');
  ok('ลิงก์ที่มี code แต่ state ไม่ตรง (ลิงก์ปลอม) → ไม่ล็อกอิน', (await txt()).includes('เข้าสู่ระบบไม่สำเร็จ') && !(await page.evaluate(() => Object.keys(localStorage))).includes('anakyn_member_token'));
  await page.click('button:has-text("เข้าสู่ระบบผ่าน LINE")'); await page.waitForSelector('.mcard');
  ok('เข้าสู่ระบบด้วย LINE เดิม → เข้าหน้าหลักเลย ไม่ต้องสมัครซ้ำ', (await page.locator('.mcard .pts b').innerText()) === '55');
  await page.click('button:has-text("QR ของฉัน")'); await page.waitForSelector('.qr-box'); ok('ปุ่ม QR ของฉัน → หน้าบัตร', page.url().endsWith('#/card'));
  await to('/account'); await page.click('button:has-text("ออกจากระบบ")'); await page.waitForSelector('.login-card');

  // ── สมาชิกเดิมจากหน้าร้าน ผูก LINE ──
  const st = await call('POST', '/api/crm/members', { phone: '0815550002', full_name: 'ลูกค้า หน้าร้าน', accept_terms: true }, admin);
  await call('POST', `/api/crm/members/${st.member.id}/earn`, { amount: 20000 }, admin);
  who = 'e2'; await page.click('button:has-text("เข้าสู่ระบบผ่าน LINE")'); await page.waitForSelector('.line-ok');
  await page.fill('input[inputmode=tel]', '0815550002'); await page.fill('input[autocomplete=given-name]', 'ก'); await page.fill('input[autocomplete=family-name]', 'ข'); await page.fill('input[type=date]', '1991-01-01');
  await page.check('.check >> nth=0'); await page.click('button:has-text("ลงทะเบียน")'); await page.waitForSelector('.otp');
  await page.fill('.otp', await otpOf('0815550002')); await page.click('button:has-text("ยืนยัน")'); await page.waitForSelector('.mcard');
  t = await txt(); ok('สมาชิกเดิมผูก LINE: แต้มเดิมอยู่ครบ 30 · ชื่อเดิม · แจ้งว่าผูกแล้ว', t.includes('ผูกบัญชี LINE กับสมาชิกเดิมแล้ว') && (await page.locator('.mcard .pts b').innerText()) === '30' && t.includes('ลูกค้า หน้าร้าน'), t);
  await page.click('.alert-ok'); ok('กดข้อความแจ้งแล้วหายไป', await page.locator('.alert-ok').count() === 0);
  who = 'e3'; await to('/account'); await page.click('button:has-text("ออกจากระบบ")'); await page.waitForSelector('.login-card');
  await page.click('button:has-text("เข้าสู่ระบบผ่าน LINE")'); await page.waitForSelector('.line-ok'); await page.click('button:has-text("กลับ")'); await page.waitForSelector('.login-card');
  ok('หน้าสมัคร กดกลับ → กลับหน้าเข้าสู่ระบบ ไม่ค้างสถานะ', !(await page.evaluate(() => Object.keys(sessionStorage))).includes('anakyn_member_pending'));

  ok('ไม่มี error ใน console', errors.length === 0, errors.slice(0, 5));
  console.log(`\n${pass} ผ่าน / ${fail} ไม่ผ่าน`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH', e.message.split('\n').slice(0, 6).join('\n')); console.log(`\n${pass} ผ่าน / ${fail} ไม่ผ่าน (หยุดกลางทาง)`); process.exit(2); });
