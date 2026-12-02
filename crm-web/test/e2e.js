// ทดสอบหน้าบ้าน CRM ทั้งเส้นด้วยเบราว์เซอร์จริง (Chromium) กับ API จริงบนฐานจำลอง
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
// รันได้ 2 หน้าตา: SKIN=a (ค่าตั้งต้น · /crm/) หรือ SKIN=d (/crm-d/)
const SKIN = process.env.SKIN === 'd' ? 'd' : 'a';
const ROOT = SKIN === 'd' ? '/crm-d/' : '/crm/';
const BASE = 'http://127.0.0.1:4599';
const SHOT = __dirname + '/shots/' + SKIN;
require('fs').mkdirSync(SHOT, { recursive: true });
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' → ' + JSON.stringify(extra))); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript(() => { window.CRM_API_BASE = '/api'; });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  const shot = (n) => page.screenshot({ path: `${SHOT}/${n}.png`, fullPage: true });
  const txt = () => page.locator('body').innerText();
  const overflow = async (n) => ok(`ไม่ล้นแนวนอน: ${n}`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));

  // ── เข้าสู่ระบบ ──
  await page.goto(BASE + ROOT);
  ok('ยังไม่ล็อกอิน → หน้าเข้าสู่ระบบ', (await txt()).includes('เข้าสู่ระบบ') && await page.locator('input[type=password]').count() === 1);
  await page.click('button[type=submit]');
  ok('ไม่กรอก → เตือน', (await txt()).includes('กรุณากรอกอีเมลและรหัสผ่าน'));
  await page.fill('input[type=email]', 'staff@test.local'); await page.fill('input[type=password]', 'wrong');
  await page.click('button[type=submit]'); await page.waitForSelector('.alert-err');
  ok('รหัสผิด → ข้อความจากระบบ', (await txt()).includes('รหัสผ่านไม่ถูกต้อง'));
  await page.fill('input[type=password]', 'test-pass-1'); await page.click('button[type=submit]');
  await page.waitForSelector('.search-card');
  ok('ล็อกอินพนักงาน → หน้าค้นหา', (await txt()).includes('ค้นหาสมาชิก'));
  ok('ใช้หน้าตาถูกแบบ', await page.evaluate((k) => document.body.classList.contains('skin-' + k), SKIN));
  if (SKIN === 'a') {
    ok('A: เมนูบน 9 รายการ (7 ตามแบบ + สร้าง QR / ใช้โค้ด) + ปุ่มไปหลังบ้าน', await page.locator('.topnav-item').count() === 9 && await page.locator('.top a[href="/"]').count() === 1);
    ok('A: ยังไม่เปิดลูกค้า → เมนู ลูกค้า/สิทธิพิเศษ/แพ็กเกจ กดไม่ได้', await page.locator('.topnav-item:disabled').count() === 3);
  } else {
    ok('D: แถบเมนูมีเมนูหลังบ้านเดิม + กลุ่ม CRM ของพนักงาน 4 รายการ', await page.locator('.dside-item').count() === 15 && await page.locator('.dside-item[data-nav]').count() === 4 && (await page.locator('.dside').innerText()).includes('บันทึกขาย'));
    ok('D: พนักงานไม่เห็นเมนูจัดการผู้ใช้', !(await page.locator('.dside').innerText()).includes('จัดการผู้ใช้'));
    ok('D: ไฮไลท์เมนู ลูกค้าหน้าร้าน', (await page.locator('.dside-item.on').innerText()).includes('ลูกค้าหน้าร้าน'));
  }
  await shot('01-search');

  // ── ค้นหา + แป้นตัวเลข ──
  for (const k of ['0', '8', '1', '2', '3', '4', '5', '6', '7', '8']) await page.click(`.key:text-is("${k}")`);
  ok('แป้นตัวเลขพิมพ์ได้', await page.inputValue('.search-input input') === '0812345678');
  await page.click('.search-card button[type=submit]'); await page.waitForSelector('.alert-warn');
  ok('ไม่พบสมาชิก → เสนอสมัคร', (await txt()).includes('ไม่พบสมาชิก') && (await txt()).includes('สมัครสมาชิกด้วยเบอร์นี้'));
  await shot('02-notfound');

  // ── สมัครสมาชิก ──
  await page.click('button:has-text("สมัครสมาชิกด้วยเบอร์นี้")'); await page.waitForSelector('.consent-box');
  ok('เบอร์ถูกส่งต่อมาหน้าสมัคร', await page.inputValue('input[inputmode=numeric]') === '0812345678');
  await page.waitForSelector('.consent-box .link:not([disabled])');
  ok('มีลิงก์ประกาศฉบับเต็ม', (await txt()).includes('อ่านประกาศฉบับเต็ม (เวอร์ชัน 20261202.001)'));
  await page.click('.consent-box .link'); await page.waitForSelector('.notice');
  ok('เปิดประกาศฉบับเต็ม', (await page.locator('.notice').innerText()).includes('ผู้ควบคุมข้อมูลส่วนบุคคล') && await page.locator('.notice table').count() >= 2);
  await shot('03-notice');
  await page.click('.modal-foot .btn');
  await page.fill('input:below(:text("ชื่อ–นามสกุล"))', 'ทดสอบ สมาชิกหนึ่ง');
  await page.click('button[type=submit]');
  ok('ไม่ติ๊กรับทราบ → สมัครไม่ได้', (await txt()).includes('ต้องให้ลูกค้ารับทราบประกาศ'));
  await page.fill('input[type=date]', '1990-03-12');
  await page.check('.check input >> nth=0'); await page.check('.check input >> nth=1');
  await shot('04-register');
  await page.click('button[type=submit]'); await page.waitForSelector('.member-grid');
  let t = await txt();
  ok('สมัครสำเร็จ → หน้าสมาชิก + แต้มต้อนรับ 10', t.includes('สมัครสมาชิกสำเร็จ') && t.includes('AK-0001') && t.includes('ESSENCE') && t.includes('081-234-5678') && t.includes('แต้มต้อนรับ'));
  ok('แต้มคงเหลือ 10', (await page.locator('.mcard-pts b').innerText()) === '10');
  ok('วันเกิดไม่เพี้ยนเขตเวลา', t.includes('12 มีนาคม 2533'));
  ok('รูปบัตรโหลดได้', await page.evaluate(() => { const i = document.querySelector('.mcard-img img'); return i.complete && i.naturalWidth > 0; }));
  await shot('05-member');
  const memberUrl = page.url().split('?')[0];

  // ── สะสมแต้ม ──
  if (SKIN === 'a') ok('A: เปิดลูกค้าแล้ว เมนู ลูกค้า/สิทธิพิเศษ/แพ็กเกจ กดได้', await page.locator('.topnav-item:disabled').count() === 0 && (await page.locator('.topnav-item.on').innerText()) === 'ลูกค้า');
  ok('หน้าลูกค้ามีปุ่มงานครบ 5', await page.locator('.mhead .btn').count() === 5 && (await page.locator('.mhead').innerText()).includes('จบรายการ'));
  await page.waitForSelector('.earn-card .preview');
  await page.fill('.earn-card .input-lg', '45500');
  ok('ตัวอย่างแต้ม 45,500 → 45', (await page.locator('.preview b').innerText()) === '+45');
  await page.fill('input[placeholder^="เช่น Receipt"]', 'Receipt#T1');
  await shot('06-earn');
  await page.click('button[type=submit]'); await page.waitForSelector('.done');
  ok('สะสมแต้มสำเร็จ +45', (await page.locator('.done').innerText()).includes('+45 แต้ม'));
  await page.click('.modal-foot .btn');
  await page.waitForFunction(() => document.querySelector('.mcard-pts b').innerText === '55');
  ok('แต้มคงเหลืออัปเดตเป็น 55', true);
  await page.click('.earn-card .btn-ghost:has-text("แต้มพิเศษ")');
  ok('สลับเป็นแผงให้แต้มพิเศษ', (await page.locator('.earn-card h2').innerText()) === 'ให้แต้มพิเศษ');
  await page.click('button[type=submit]');
  ok('แต้มพิเศษไม่กรอก → เตือน', (await txt()).includes('กรุณากรอกจำนวนแต้ม'));
  await page.fill('.input-lg', '5'); await page.click('button[type=submit]');
  ok('แต้มพิเศษไม่มีเหตุผล → เตือน', (await txt()).includes('กรุณาระบุเหตุผล'));
  await page.fill('textarea', 'กิจกรรมทดสอบ'); await page.click('button[type=submit]'); await page.waitForSelector('.done');
  await page.click('.modal-foot .btn');
  await page.waitForFunction(() => document.querySelector('.mcard-pts b').innerText === '60');
  ok('พนักงานให้แต้มพิเศษได้ → 60', true);

  // ── เตรียมสิทธิพิเศษด้วยบัญชีแอดมิน (ผ่าน API) ──
  const adminTok = await page.evaluate(async () => (await (await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@test.local', password: 'test-pass-1' }) })).json()).token);
  const mk = (body) => page.evaluate(async ([tok, b]) => (await fetch('/api/crm/rewards', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify(b) })).status, [adminTok, body]);
  ok('แอดมินสร้างของรางวัล', await mk({ kind: 'reward', name_th: 'ส่วนลด 1,000 บาท', discount_kind: 'baht', discount_value: 1000, points_cost: 10 }) === 201);
  await mk({ kind: 'reward', name_th: 'ของรางวัลแพง', points_cost: 5000 });

  // ── สิทธิพิเศษ ──
  await page.goto(memberUrl + '/rewards'); await page.waitForSelector('.chips');
  ok('ยังไม่มีสิทธิ์ที่ถืออยู่', (await txt()).includes('ไม่มีสิทธิพิเศษในสถานะนี้'));
  await page.click('.tab:has-text("แลกรับสิทธิ์")'); await page.waitForSelector('.rcard');
  t = await txt();
  ok('รายการแลก: โชว์ของรางวัล + ขาดแต้ม + ซ่อนสิทธิ์ที่แจกตามระดับ', t.includes('ส่วนลด 1,000 บาท') && t.includes('ขาดอีก 4,940 แต้ม') && t.includes('COMPLIMENTARY JEWELLERY SPA') && !t.includes('FAMILY CIRCLE BENEFITS'));
  await shot('07-rewards-catalog');
  await page.click('.rcard:has-text("ส่วนลด 1,000 บาท") .btn'); await page.waitForSelector('.modal');
  ok('ยืนยันก่อนแลก', (await page.locator('.modal').innerText()).includes('คงเหลือหลังแลก 50 แต้ม'));
  await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.code-big');
  const code = (await page.locator('.code-big').innerText()).trim();
  ok('แลกสำเร็จ ได้โค้ด', /^AK[A-Z]-/.test(code), code);
  await page.click('.modal-foot .btn');
  await page.waitForFunction(() => document.querySelector('.mcard-pts b').innerText === '50');
  await page.click('.tab:has-text("ใช้สิทธิ์")'); await page.waitForSelector('.rcard');
  ok('สิทธิ์ที่แลกขึ้นในแท็บใช้สิทธิ์', (await txt()).includes(code) && (await txt()).includes('เหลือ 1 / 1 ครั้ง'));
  await shot('08-rewards-held');
  await page.click('.rcard .btn:has-text("ยกเลิกสิทธิ์")'); await page.waitForSelector('.modal');
  await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.alert-ok');
  await page.waitForFunction(() => document.querySelector('.mcard-pts b').innerText === '60');
  ok('ยกเลิกสิทธิ์ → คืนแต้มเป็น 60', (await txt()).includes('คืน 10 แต้ม'));
  // แลกใหม่แล้วใช้จริง
  await page.click('.tab:has-text("แลกรับสิทธิ์")'); await page.click('.rcard:has-text("ส่วนลด 1,000 บาท") .btn');
  await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.code-big');
  const code2 = (await page.locator('.code-big').innerText()).trim(); await page.click('.modal-foot .btn');
  await page.click('.tab:has-text("ใช้สิทธิ์")'); await page.click('.rcard .btn:has-text("ใช้สิทธิ์")'); await page.waitForSelector('.modal');
  await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.alert-ok');
  ok('ใช้สิทธิ์สำเร็จ', (await txt()).includes('ใช้สิทธิ์ “ส่วนลด 1,000 บาท” แล้ว'));
  await page.click('.chip:has-text("ใช้แล้ว")');
  ok('ย้ายไปแท็บใช้แล้ว', (await txt()).includes(code2));

  // ── แพ็กเกจ ──
  await page.goto(memberUrl + '/packages'); await page.waitForSelector('.chips');
  await page.click('.tab:has-text("เปิดแพ็กเกจ")'); await page.waitForSelector('.rcard');
  ok('มีแพ็กเกจ Service 3 ครั้ง', (await txt()).includes('Service 3 ครั้ง'));
  await shot('09-packages');
  await page.click('.rcard .btn'); await page.waitForSelector('.modal'); await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.done');
  ok('เปิดแพ็กเกจ → ได้สิทธิ์ ×3', (await page.locator('.done').innerText()).includes('× 3'));
  await page.click('.modal-foot .btn');
  await page.click('.tab:has-text("ใช้แพ็กเกจ")'); await page.waitForSelector('.rcard');
  ok('สิทธิ์แพ็กเกจ เหลือ 3/3', (await txt()).includes('เหลือ 3 / 3 ครั้ง'));
  await page.click('.rcard .btn:has-text("ใช้สิทธิ์")'); await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.alert-ok');
  await page.waitForFunction(() => document.body.innerText.includes('เหลือ 2 / 3 ครั้ง'));
  ok('ใช้แพ็กเกจ 1 ครั้ง → เหลือ 2/3', true);
  ok('สิทธิ์แพ็กเกจไม่มีปุ่มยกเลิก', await page.locator('.rcard .btn:has-text("ยกเลิกสิทธิ์")').count() === 0);

  // ── ระบบสมาชิก ──
  await page.goto(memberUrl + '/tier'); await page.waitForSelector('.prog');
  await page.waitForFunction(() => document.querySelectorAll('.tier-item').length === 4, null, { timeout: 5000 }).catch(() => {});   // รายการระดับโหลดแยกจากความคืบหน้า
  t = await txt();
  ok('ความคืบหน้าขึ้นระดับ 45,500/100,000', t.includes('ขึ้นระดับ SIGNATURE') && t.includes('฿45,500 / ฿100,000') && t.includes('ซื้อเพิ่มอีก ฿54,500'));
  ok('รายการระดับครบ 4', await page.locator('.tier-item').count() === 4 && t.includes('LEGACY'));
  await shot('10-tier');

  // ── ข้อมูลสมาชิก ──
  await page.goto(memberUrl + '/info'); await page.waitForSelector('.form-grid');
  ok('ฟอร์มเติมค่าเดิม', await page.inputValue('input[type=date]') === '1990-03-12');
  await page.fill('input[placeholder="เช่น 52"]', '54');
  await page.selectOption('select[aria-label="วัน"]', '14');
  await page.click('button[type=submit]');
  ok('วันครบรอบกรอกไม่ครบ → เตือน', (await txt()).includes('วันครบรอบต้องกรอกทั้งวันและเดือน'));
  await page.selectOption('select[aria-label="เดือน"]', '2');
  await page.click('button[type=submit]'); await page.waitForSelector('.alert-ok');
  ok('บันทึกโปรไฟล์', (await txt()).includes('บันทึกข้อมูลแล้ว'));
  await shot('11-info');
  await page.reload(); await page.waitForSelector('.form-grid');
  ok('ค่าที่บันทึกยังอยู่หลังโหลดใหม่', await page.inputValue('input[placeholder="เช่น 52"]') === '54' && await page.inputValue('select[aria-label="เดือน"]') === '2');
  await page.click('.tab:has-text("PDPA")'); await page.waitForSelector('.consent-box');
  t = await txt();
  ok('PDPA: มีบันทึก 2 รายการ + เวอร์ชัน', t.includes('รับทราบประกาศความเป็นส่วนตัว') && t.includes('เวอร์ชัน 20261202.001') && t.includes('ยินยอมรับข่าวสาร'));
  await page.click('.consent-box .btn'); await page.waitForFunction(() => document.body.innerText.includes('สถานะตอนนี้: ไม่รับข่าวสาร'));
  ok('ยกเลิกรับข่าวสารได้', true);
  await page.click('.tab:has-text("ประวัติการสะสมแต้ม")');
  ok('ประวัติแต้มมีครบ', (await txt()).includes('แต้มพิเศษ') && (await txt()).includes('Receipt#T1') && (await txt()).includes('โดย พนักงานทดสอบ'));

  // ── QR ──
  await page.goto(BASE + ROOT + '#/qr'); await page.waitForSelector('.seg');
  await page.click('button[type=submit]');
  ok('QR ไม่กรอกยอด → เตือน', (await txt()).includes('กรุณากรอกยอดใช้จ่าย'));
  await page.fill('.input-lg', '5000');
  await page.fill('input[aria-label="ชื่อเทมเพลต"]', 'ยอด 5,000'); await page.click('button:has-text("บันทึกเป็นเทมเพลต")'); await page.waitForSelector('.alert-ok');
  ok('บันทึกเทมเพลต', (await txt()).includes('บันทึกเทมเพลตแล้ว') && await page.locator('.tpl-list .row').count() === 1);
  await page.fill('.input-lg', ''); await page.click('.tpl-list .btn');
  ok('กดใช้เทมเพลต → เติมยอดให้', await page.inputValue('.input-lg') === '5000');
  await page.click('button[type=submit]'); await page.waitForSelector('.qr-img svg');
  const qcode = (await page.locator('.qr-view .code-big').innerText()).trim();
  ok('สร้าง QR ได้รูป + โค้ด', /^AKQ-/.test(qcode) && await page.locator('.qr-img svg rect').count() > 50, qcode);
  await shot('12-qr');
  await page.click('.seg-item:has-text("แต้มพิเศษ")'); await page.fill('.input-lg', '7'); await page.click('button[type=submit]');
  await page.waitForFunction(() => document.querySelector('.qr-view').innerText.includes('แต้มพิเศษ 7 แต้ม'));
  ok('พนักงานสร้าง QR แต้มพิเศษได้', true);
  await page.click('.tab:has-text("ประวัติการทำรายการ")'); await page.waitForSelector('.rows .row');
  ok('ประวัติ QR 2 รายการ', await page.locator('.rows .row').count() === 2);
  await page.click('.row:has-text("แต้มพิเศษ 7") .btn:has-text("ยกเลิก")'); await page.click('.modal-foot .btn-primary');
  await page.waitForFunction(() => document.querySelectorAll('.badge-red').length >= 1);
  ok('ยกเลิก QR ได้', (await txt()).includes('ยกเลิก'));
  await shot('13-qr-history');
  await page.click('.tab:has-text("สร้างใหม่")'); await page.waitForSelector('.seg');
  ok('QR ที่ถูกยกเลิกจากประวัติ ไม่ค้างโชว์', await page.locator('.qr-view').count() === 0);
  await page.click('.seg-item:has-text("แต้มพิเศษ")'); await page.fill('.input-lg', '3'); await page.click('button[type=submit]'); await page.waitForSelector('.qr-img svg');
  await page.click('button:has-text("ยกเลิก QR นี้")'); await page.click('.modal-foot .btn-primary');
  await page.waitForFunction(() => !document.querySelector('.qr-view'));
  ok('ยกเลิก QR ที่เพิ่งสร้างจากคอลัมน์กลางได้', true);
  // รับแต้มจากโค้ด QR ที่หน้าสมาชิก
  await page.goto(memberUrl + '/earn'); await page.waitForSelector('.earn-card .preview');
  await page.click('.earn-card .link:has-text("รับแต้มจากโค้ด QR")'); await page.fill('.input-lg', qcode.toLowerCase()); await page.click('button[type=submit]'); await page.waitForSelector('.done');
  ok('รับแต้มจากโค้ด QR +5', (await page.locator('.done').innerText()).includes('+5 แต้ม'));
  await page.click('.modal-foot .btn');
  await page.fill('.input-lg', qcode); await page.click('button[type=submit]'); await page.waitForSelector('.alert-err');
  ok('โค้ด QR ใช้ซ้ำไม่ได้', await page.locator('.alert-err').count() === 1);

  // ── ใช้โค้ดสิทธิพิเศษ (ไม่ต้องค้นสมาชิก) ──
  await page.goto(memberUrl + '/packages'); await page.waitForSelector('.rcard .mono');
  const pcode = (await page.locator('.rcard .mono').first().innerText()).trim();
  await page.goto(BASE + ROOT + '#/scan'); await page.waitForSelector('.input-lg');
  await page.fill('.input-lg', 'NOPE-0000'); await page.click('button[type=submit]'); await page.click('button[type=submit]'); await page.waitForSelector('.alert-err');
  ok('โค้ดมั่ว → ไม่พบโค้ด', (await txt()).includes('ไม่พบโค้ดนี้'));
  await page.fill('.input-lg', pcode); await page.click('button[type=submit]');
  ok('ต้องกดยืนยันอีกครั้ง', (await txt()).includes('กดอีกครั้งเพื่อยืนยัน'));
  await page.click('button[type=submit]'); await page.waitForSelector('.alert-ok');
  ok('ใช้โค้ดสำเร็จ 2/3', (await txt()).includes('ใช้ไปแล้ว 2 / 3 ครั้ง'));
  await shot('14-scan');

  // ── ขึ้นระดับ: สะสมอีก 60,000 → ยอดรวม 110,500 ≥ 100,000 ──
  await page.goto(memberUrl + '/earn'); await page.waitForSelector('.earn-card .preview');
  await page.fill('.earn-card .input-lg', '60000'); await page.click('button[type=submit]'); await page.waitForSelector('.done'); await page.click('.modal-foot .btn');
  await page.goto(memberUrl); await page.waitForSelector('.member-grid');
  await page.waitForFunction(() => document.querySelector('.mcard-tier').innerText === 'SIGNATURE', null, { timeout: 8000 }).catch(() => {});
  t = await txt();
  ok('ยอดถึง 100,000 → ขึ้นเป็น SIGNATURE', (await page.locator('.mcard-tier').innerText()) === 'SIGNATURE');
  ok('รูปบัตรเปลี่ยนตามระดับ', (await page.locator('.mcard-img img').getAttribute('src')).includes('tier-signature'));
  ok('ตัวเลขสรุปถูก (มา 3 ครั้ง ยอดสะสม 110,500)', t.includes('฿110,500') && t.includes('฿36,833'));
  await shot('15-member-signature');
  await page.click('.tab:has-text("ประวัติการใช้งาน")'); await page.waitForSelector('.rows .row');
  ok('ประวัติการใช้งานมีรายการ', (await txt()).includes('เปิดแพ็กเกจ · Service 3 ครั้ง') && (await txt()).includes('ใช้สิทธิ์'));
  await page.goto(memberUrl + '/rewards'); await page.waitForSelector('.rcard');
  t = await txt();
  ok('ได้สิทธิ์ของระดับ SIGNATURE อัตโนมัติ', t.includes('BIRTHDAY PRIVILEDGE') && t.includes('JEWELLERY SPA + FITTING SERVICE') && t.includes('เหลือ 2 / 2 ครั้ง'));
  await page.goto(memberUrl + '/tier'); await page.waitForSelector('.prog');
  t = await txt();
  ok('หน้าระดับ: มีเกณฑ์รักษาระดับ', t.includes('รักษาระดับ SIGNATURE') && t.includes('/ ฿20,000') && t.includes('ขึ้นระดับ PRESTIGE') && t.includes('฿0 / ฿100,000'));
  await shot('16-tier-signature');

  // ── ค้นหาด้วยชื่อ / รหัส + ภาพรวม ──
  await page.goto(BASE + ROOT + '#/'); await page.waitForSelector('.search-card');
  await page.selectOption('select[aria-label="ค้นหาด้วย"]', 'code'); await page.fill('.search-input input', 'ak-0001'); await page.keyboard.press('Enter'); await page.waitForSelector('.member-grid');
  ok('ค้นด้วยรหัสสมาชิก', (await txt()).includes('ทดสอบ สมาชิกหนึ่ง'));
  await page.click('[data-act=finish]'); await page.waitForSelector('.search-card');
  ok('จบรายการ → กลับหน้าค้นหา', true);
  if (SKIN === 'a') ok('A: จบรายการแล้ว เมนูลูกค้ากลับไปกดไม่ได้', await page.locator('.topnav-item:disabled').count() === 3);
  // สมัครคนที่ 2 ผ่าน API เพื่อให้ค้นชื่อเจอ 2 คน
  await page.evaluate(async (tok) => fetch('/api/crm/members', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok }, body: JSON.stringify({ phone: '0899999999', full_name: 'ทดสอบ สมาชิกสอง', accept_terms: true }) }), adminTok);
  await page.selectOption('select[aria-label="ค้นหาด้วย"]', 'name'); await page.fill('.search-input input', 'ทดสอบ'); await page.keyboard.press('Enter'); await page.waitForSelector('.result-row');
  ok('ค้นด้วยชื่อ → รายการ 2 คน', await page.locator('.result-row').count() === 2);
  await shot('17-search-name');
  await page.click('.result-row .btn'); await page.waitForSelector('.member-grid');
  ok('กดเปิดจากผลการค้นหา → หน้าลูกค้า', true);
  await page.click(SKIN === 'a' ? '[data-act=to-admin]' : '[data-nav=overview]'); await page.waitForSelector('.stats-5');
  t = await txt();
  ok('ภาพรวม: สมาชิก 2 + ระดับ', t.includes('สมาชิกทั้งหมด') && t.includes('SIGNATURE') && t.includes('ทดสอบ สมาชิกหนึ่ง'));
  await shot('18-overview');

  // ── มือถือ: ทุกหน้าหลักต้องไม่ล้นจอ ──
  await page.setViewportSize({ width: 390, height: 800 });
  for (const [n, u] of [['search', ROOT + '#/'], ['register', ROOT + '#/register'], ['member', memberUrl.replace(BASE, '')], ['earn', memberUrl.replace(BASE, '') + '/earn'],
    ['rewards', memberUrl.replace(BASE, '') + '/rewards'], ['packages', memberUrl.replace(BASE, '') + '/packages'], ['tier', memberUrl.replace(BASE, '') + '/tier'],
    ['info', memberUrl.replace(BASE, '') + '/info'], ['qr', ROOT + '#/qr'], ['scan', ROOT + '#/scan'], ['overview', ROOT + '#/overview']]) {
    await page.goto(BASE + u); await page.waitForLoadState('networkidle'); await page.waitForTimeout(250);
    await overflow('มือถือ ' + n); await page.screenshot({ path: `${SHOT}/m-${n}.png`, fullPage: true });
  }
  if (SKIN === 'd') {
    await page.goto(BASE + ROOT + '#/'); await page.waitForSelector('.search-card');
    ok('D มือถือ: แถบเมนูซ่อนเป็นลิ้นชัก', await page.evaluate(() => document.querySelector('.dside').getBoundingClientRect().right <= 0));
    await page.click('.dhead-btn.only-narrow'); await page.waitForTimeout(350);
    ok('D มือถือ: กดขีดสามขีด → ลิ้นชักเปิด', await page.evaluate(() => document.querySelector('.dside').getBoundingClientRect().left === 0));
    await page.screenshot({ path: `${SHOT}/m-drawer.png` });
    await page.click('.dside-item[data-nav=overview]'); await page.waitForSelector('.stats-5'); await page.waitForTimeout(350);
    ok('D มือถือ: เลือกเมนูแล้วลิ้นชักปิด', await page.evaluate(() => document.querySelector('.dside').getBoundingClientRect().right <= 0));
  }
  await page.setViewportSize({ width: 1280, height: 860 });
  if (SKIN === 'd') {
    await page.goto(BASE + ROOT + '#/'); await page.waitForSelector('.search-card');
    await page.click('.dside-item:has-text("บันทึกขาย")'); await page.waitForURL(BASE + '/');
    ok('D: กดเมนูหลังบ้าน → กลับไปเว็บหลังบ้าน พร้อมบอกหน้าที่จะเปิด', await page.evaluate(() => sessionStorage.getItem('anakyn_goto')) === 'Sale');
  }

  // ── สิทธิ์: Partner / หมดเวลา / ออกจากระบบ ──
  await page.goto(BASE + ROOT + '#/'); await page.waitForSelector('.search-card');
  await page.evaluate(() => localStorage.setItem('anakyn_token', 'bad.token.value'));
  await page.fill('.search-input input', '0812345678'); await page.keyboard.press('Enter'); await page.waitForSelector('input[type=password]');
  ok('token ใช้ไม่ได้ → กลับหน้าเข้าสู่ระบบ + แจ้งเหตุผล', (await txt()).includes('หมดเวลาเข้าสู่ระบบ'));
  await page.fill('input[type=email]', 'Admin@Test.Local'); await page.fill('input[type=password]', 'test-pass-1'); await page.click('button[type=submit]'); await page.waitForSelector('.search-card');
  ok('อีเมลตัวพิมพ์ใหญ่ล็อกอินได้ (แปลงเป็นตัวเล็กให้)', true);
  ok('token/role เก็บด้วยคีย์เดียวกับเว็บหลังบ้าน', await page.evaluate(() => !!localStorage.getItem('anakyn_token') && localStorage.getItem('anakyn_role') === 'admin'));
  if (SKIN === 'd') ok('D: แอดมินเห็นเมนูจัดการผู้ใช้', (await page.locator('.dside').innerText()).includes('จัดการผู้ใช้'));
  await page.click('[data-act=logout]'); await page.waitForSelector('input[type=password]');
  ok('ออกจากระบบ → ล้าง token', await page.evaluate(() => localStorage.getItem('anakyn_token') === null));

  ok('ไม่มี error ใน console', errors.length === 0, errors.slice(0, 5));
  console.log(`\n${pass} ผ่าน / ${fail} ไม่ผ่าน`);
  await browser.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH', e.message.split('\n').slice(0, 6).join('\n')); console.log(`\n${pass} ผ่าน / ${fail} ไม่ผ่าน (หยุดกลางทาง)`); process.exit(2); });
