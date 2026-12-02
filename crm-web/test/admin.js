// ทดสอบหลังบ้าน CRM (เมนูจัดการ) ด้วยเบราว์เซอร์จริงกับ API จริงบนฐานจำลอง — รันหลังรีเซ็ตฐาน: SKIN=a|d node crm-web/test/admin.js
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const SKIN = process.env.SKIN === 'd' ? 'd' : 'a'; const ROOT = SKIN === 'd' ? '/crm-d/' : '/crm/'; const BASE = 'http://127.0.0.1:4599';
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' → ' + JSON.stringify(extra))); };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, acceptDownloads: true });
  await ctx.addInitScript(() => { window.CRM_API_BASE = '/api'; });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text()); });
  const txt = () => page.locator('.page').innerText();
  const to = async (r) => { await page.goto(BASE + ROOT + '#/' + r); await page.waitForLoadState('networkidle'); await page.waitForTimeout(200); };
  const login = async (email) => { await page.goto(BASE + ROOT); await page.fill('input[type=email]', email); await page.fill('input[type=password]', 'test-pass-1'); await page.click('button[type=submit]'); await page.waitForSelector('.search-card'); };
  const field = (label) => page.locator(`.modal [aria-label="${label}"]`);

  // ── พนักงาน: เห็นเฉพาะเมนูที่ใช้ได้ ──
  await login('staff@test.local');
  if (SKIN === 'd') ok('D พนักงาน: กลุ่ม CRM เหลือ 4 เมนู (ไม่มีเมนูของแอดมิน)', await page.locator('.dside-item[data-nav]').count() === 4 && !(await page.locator('.dside').innerText()).includes('ตั้งค่า CRM'));
  else { await page.click('[data-act=to-admin]'); await page.waitForSelector('.stats-5'); ok('A พนักงาน: หลังบ้านมี 5 เมนู (ภาพรวม ข้อมูลสมาชิก คลัง การขาย การจอง)', await page.locator('.topnav-item').count() === 5); }
  await to('points'); ok('พนักงานเปิดหน้าของแอดมิน → แจ้งว่าเป็นเมนูแอดมิน', (await txt()).includes('เมนูนี้สำหรับบัญชีแอดมิน'));
  await to('members'); ok('พนักงานดูรายชื่อสมาชิกได้ แต่ไม่มีแท็บนำเข้า/PDPA', (await txt()).includes('ทั้งหมด 0 รายการ') && await page.locator('.page-tabs').count() === 0);
  await page.click('[data-act=logout]'); await page.waitForSelector('input[type=password]');

  // ── แอดมิน ──
  await login('admin@test.local');
  if (SKIN === 'd') ok('D แอดมิน: กลุ่ม CRM ครบ 9 เมนูตามแบบ', await page.locator('.dside-item[data-nav]').count() === 9, await page.locator('.dside-item[data-nav]').allInnerTexts());
  else { await page.click('[data-act=to-admin]'); await page.waitForSelector('.stats-5'); ok('A แอดมิน: หลังบ้านครบ 13 เมนูตามแบบ + ปุ่มไปหน้าพนักงาน', (await page.locator('.topnav-item').allInnerTexts()).join('|') === 'ภาพรวม|ข้อมูลสมาชิก|บัญชี|รายการที่สร้าง|แอปพลิเคชัน|รายงาน|กิจกรรม|คลัง|การแจ้งเตือน|โปรโมชัน|การขาย|การจอง|ผู้ช่วย AI' && await page.locator('[data-act=to-front]').count() === 1); }

  // สิทธิพิเศษ
  await to('rewards'); await page.click('button:has-text("สร้างสิทธิพิเศษ")'); await page.waitForSelector('.modal');
  await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.modal .alert-err');
  ok('สร้างสิทธิพิเศษไม่กรอกชื่อ → เตือน', (await page.locator('.modal .alert-err').innerText()).includes('กรุณากรอกชื่อสิทธิพิเศษ'));
  await field('ชื่อ (ไทย) *').fill('ส่วนลดทดสอบ 500'); await field('ราคาแลก (แต้ม)').fill('5'); await field('ส่วนลด').selectOption('baht'); await field('มูลค่าส่วนลด').fill('500');
  await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => !document.querySelector('.modal'));
  await page.waitForFunction((t) => document.querySelector('.page').innerText.includes(t), 'ส่วนลดทดสอบ 500', { timeout: 6000 }).catch(() => {});
  ok('สร้างสิทธิพิเศษสำเร็จ ขึ้นในตาราง', (await txt()).includes('ส่วนลดทดสอบ 500') && (await txt()).includes('5 แต้ม'));
  await page.click('.table .link:has-text("ส่วนลดทดสอบ 500")'); await page.waitForSelector('.modal');
  ok('เปิดแก้ไข → ฟอร์มเติมค่าเดิม', await field('ราคาแลก (แต้ม)').inputValue() === '5' && await field('ส่วนลด').inputValue() === 'baht');
  await field('ราคาแลก (แต้ม)').fill('7'); await page.uncheck('.modal .check:has-text("เปิดใช้งาน") input');
  await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => !document.querySelector('.modal'));
  await page.waitForFunction(() => [...document.querySelectorAll('.table tr')].some((r) => r.innerText.includes('ส่วนลดทดสอบ 500') && r.innerText.includes('ปิดอยู่')), null, { timeout: 5000 }).catch(() => {});
  ok('แก้ราคา + ปิดใช้งาน', (await page.locator('.table tr:has-text("ส่วนลดทดสอบ 500")').innerText()).includes('7 แต้ม') && (await page.locator('.table tr:has-text("ส่วนลดทดสอบ 500")').innerText()).includes('ปิดอยู่'));
  await page.click('.table .link:has-text("ส่วนลดทดสอบ 500")'); await page.check('.modal .check:has-text("เปิดใช้งาน") input'); await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => !document.querySelector('.modal'));

  // แพ็กเกจ
  await to('rewards/packages'); await page.click('button:has-text("สร้างแพ็กเกจ")'); await page.waitForSelector('.modal');
  await field('ชื่อแพ็กเกจ *').fill('แพ็กเกจทดสอบ'); await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.modal .alert-err');
  ok('แพ็กเกจไม่มีสิทธิ์ → เตือน', (await page.locator('.modal .alert-err').innerText()).includes('อย่างน้อย 1 รายการ'));
  await page.click('.modal button:has-text("+ เพิ่มรายการ")'); await page.selectOption('.items-row select', { label: 'ส่วนลดทดสอบ 500' }); await page.fill('.items-qty', '2');
  await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => !document.querySelector('.modal'));
  await page.waitForFunction((t) => document.querySelector('.page').innerText.includes(t), 'แพ็กเกจทดสอบ', { timeout: 6000 }).catch(() => {});
  ok('สร้างแพ็กเกจสำเร็จ', (await txt()).includes('แพ็กเกจทดสอบ') && (await txt()).includes('ส่วนลดทดสอบ 500 ×2'));

  // กติกาแต้ม / ระดับ / แต้มต้อนรับ
  await to('points'); await page.waitForSelector('.table');
  ok('กติกาแต้มโหลดค่าปัจจุบัน', await page.inputValue('[aria-label="ยอดใช้จ่าย (บาท)"]') === '1000' && await page.inputValue('[aria-label="แต้มที่ได้รับ"]') === '1');
  await page.fill('[aria-label="แต้มที่ได้รับ"]', '0'); await page.click('button:has-text("บันทึกกติกา")');
  ok('กติกาแต้ม 0 → เตือน ไม่บันทึก', (await txt()).includes('ยอดเงินและแต้มต้องมากกว่า 0'));
  await page.fill('[aria-label="แต้มที่ได้รับ"]', '2'); await page.click('button:has-text("บันทึกกติกา")'); await page.waitForSelector('.modal');
  ok('ยืนยันก่อนเปลี่ยนกติกา', (await page.locator('.modal').innerText()).includes('1,000 บาท = 2 แต้ม'));
  await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.alert-ok');
  ok('บันทึกกติกาแต้มใหม่', (await txt()).includes('บันทึกกติกาแต้มแล้ว'));
  await page.click('.table .link:has-text("SIGNATURE")'); await page.waitForSelector('.modal');
  ok('แก้ระดับ: เติมเกณฑ์เดิม + สิทธิ์ที่แจก 2 รายการ', await field('รักษาระดับ: ยอดขั้นต่ำ (บาท)').inputValue() === '20000' && await page.locator('.items-row').count() === 2);
  await field('รักษาระดับ: ยอดขั้นต่ำ (บาท)').fill('25000'); await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => !document.querySelector('.modal'));
  await page.waitForFunction((t) => document.querySelector('.page').innerText.includes(t), '฿25,000', { timeout: 6000 }).catch(() => {});
  const sig = await page.locator('.table tr:has-text("SIGNATURE")').first().innerText();
  ok('แก้เกณฑ์รักษาระดับ SIGNATURE เป็น 25,000 และสิทธิ์เดิมยังครบ', sig.includes('฿25,000') && sig.includes('BIRTHDAY PRIVILEDGE') && sig.includes('×2'), sig);
  const vd = await page.evaluate(async () => (await (await fetch('/api/crm/tiers', { headers: { authorization: 'Bearer ' + localStorage.getItem('anakyn_token') } })).json()).find((t) => t.level === 2).rewards.map((r) => r.valid_days));
  ok('อายุสิทธิ์ของระดับไม่ถูกเปลี่ยนตอนบันทึก', vd.length === 2 && vd.every((v) => v === 365), vd);
  await to('points/welcome'); await page.waitForSelector('[aria-label="แต้มที่ให้"]');
  ok('แต้มต้อนรับโหลดค่า 10', await page.inputValue('[aria-label="แต้มที่ให้"]') === '10');
  await page.fill('[aria-label="แต้มที่ให้"]', '15'); await page.click('.card button:has-text("บันทึก")'); await page.waitForSelector('.alert-ok');
  ok('บันทึกแต้มต้อนรับ 15', true);

  // นำเข้าสมาชิก + แต้ม
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-'));
  fs.writeFileSync(path.join(tmp, 'm.csv'), '﻿เบอร์โทร,ชื่อ,วันเกิด,เพศ,อีเมล\r\n081-111-1111,"นำเข้า, คนที่หนึ่ง",1991-05-06,หญิง,\r\n0822222222,นำเข้า คนที่สอง,,,\r\n081-111-1111,ซ้ำ,,,\r\n12,เบอร์สั้น,,,\r\n');
  fs.writeFileSync(path.join(tmp, 'p.csv'), 'เบอร์โทร,แต้ม,เหตุผล\r\n0811111111,25,ยกแต้มจากระบบเดิม\r\n0899999990,5,ไม่มีคนนี้\r\n0822222222,-3,ติดลบ\r\n');
  await to('members/import');
  await page.setInputFiles('.card:has-text("นำเข้าสมาชิก") input[type=file]', path.join(tmp, 'm.csv'));
  await page.waitForSelector('button:has-text("นำเข้า 4 แถว")');
  ok('อ่านไฟล์สมาชิก 4 แถว + ต้องติ๊กยืนยันก่อน', (await txt()).includes('อ่านได้ 4 แถว') && (await txt()).includes('แต้มต้อนรับ 15 แต้ม') && await page.locator('button:has-text("นำเข้า 4 แถว")').isDisabled());
  await page.check('.card:has-text("นำเข้าสมาชิก") .check input'); await page.click('button:has-text("นำเข้า 4 แถว")'); await page.waitForSelector('text=นำเข้าเสร็จ');
  ok('นำเข้าสมาชิก: สำเร็จ 2 ไม่สำเร็จ 2 พร้อมสาเหตุ', (await txt()).includes('สำเร็จ 2 แถว · ไม่สำเร็จ 2 แถว') && (await txt()).includes('เป็นสมาชิกอยู่แล้ว') && (await txt()).includes('กรุณากรอกเบอร์โทรให้ถูกต้อง'), (await txt()).slice(0, 500));
  await page.setInputFiles('.card:has-text("นำเข้าแต้มสะสม") input[type=file]', path.join(tmp, 'p.csv'));
  await page.waitForSelector('button:has-text("นำเข้า 3 แถว")');
  await page.check('.card:has-text("นำเข้าแต้มสะสม") .check input'); await page.click('button:has-text("นำเข้า 3 แถว")'); await page.waitForSelector('.card:has-text("นำเข้าแต้มสะสม") >> text=นำเข้าเสร็จ');
  ok('นำเข้าแต้ม: สำเร็จ 1 ไม่สำเร็จ 2', (await page.locator('.card:has-text("นำเข้าแต้มสะสม")').innerText()).includes('สำเร็จ 1 แถว · ไม่สำเร็จ 2 แถว'));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("ส่งออกสมาชิกทั้งหมด")')]);
  const csv = fs.readFileSync(await dl.path(), 'utf8');
  ok('ส่งออกสมาชิกเป็น CSV (มี BOM + 2 คน + แต้ม 40)', csv.charCodeAt(0) === 0xfeff && csv.split('\r\n').length === 3 && csv.includes('"นำเข้า, คนที่หนึ่ง"') && csv.includes('"40"') && csv.includes('"081-111-1111"'), csv.slice(0, 300));

  // รายชื่อสมาชิก → หน้าลูกค้า → ปรับแต้ม / ระงับ
  await to('members'); await page.waitForSelector('.table');
  ok('รายชื่อสมาชิก 2 คน + แท็บครบ 3', (await txt()).includes('ทั้งหมด 2 รายการ') && await page.locator('.page-tabs .tab').count() === 3);
  await page.fill('.filter-row input', 'คนที่สอง'); await page.click('.filter-row button[type=submit]'); await page.waitForFunction(() => document.querySelector('.page').innerText.includes('ทั้งหมด 1 รายการ'));
  ok('ค้นหาในรายชื่อ', true);
  await page.fill('.filter-row input', ''); await page.click('.filter-row button[type=submit]'); await page.waitForFunction(() => document.querySelector('.page').innerText.includes('ทั้งหมด 2 รายการ'));
  await page.click('.table .link:has-text("คนที่หนึ่ง")'); await page.waitForSelector('.admin-box');
  ok('เปิดหน้าลูกค้าจากรายชื่อ + แต้ม 40 (ต้อนรับ 15 + นำเข้า 25) + วันเกิดถูก', (await page.locator('.mcard-pts b').innerText()) === '40' && (await txt()).includes('6 พฤษภาคม 2534'));
  await page.click('.admin-box button:has-text("บันทึกการปรับแต้ม")');
  ok('ปรับแต้มไม่กรอก → เตือน', (await page.locator('.admin-box').innerText()).includes('กรุณากรอกจำนวนแต้ม'));
  await page.selectOption('[aria-label="ประเภทการปรับแต้ม"]', '-1'); await page.fill('[aria-label="จำนวนแต้มที่ปรับ"]', '4'); await page.fill('[aria-label="เหตุผลการปรับแต้ม"]', 'ทดสอบหักแต้ม');
  await page.click('.admin-box button:has-text("บันทึกการปรับแต้ม")'); await page.waitForSelector('.modal');
  ok('ยืนยันก่อนหักแต้ม', (await page.locator('.modal').innerText()).includes('หัก 4 แต้ม'));
  await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => document.querySelector('.mcard-pts b').innerText === '36');
  ok('หักแต้ม 4 → เหลือ 36 และขึ้นในประวัติ', (await txt()).includes('ทดสอบหักแต้ม'));
  await page.fill('[aria-label="จำนวนแต้มที่ปรับ"]', '999'); await page.fill('[aria-label="เหตุผลการปรับแต้ม"]', 'หักเกิน'); await page.click('.admin-box button:has-text("บันทึกการปรับแต้ม")'); await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.modal .alert-err');
  ok('หักเกินแต้มที่มี → ระบบไม่ยอม', (await page.locator('.modal .alert-err').innerText()).includes('แต้มคงเหลือไม่พอ'));
  await page.click('.modal-foot .btn-ghost');
  await page.click('.admin-box button:has-text("ระงับสมาชิก")'); await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.pill-red');
  ok('ระงับสมาชิก → ขึ้นป้าย', (await page.locator('.mhead').innerText()).includes('ระงับการใช้งาน'));
  await page.click('.admin-box button:has-text("เปิดใช้สมาชิก")'); await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => !document.querySelector('.pill-red'));
  ok('เปิดใช้สมาชิกอีกครั้ง', true);

  // ติดตามลูกค้า / รายงาน / ประวัติการใช้งาน / PDPA
  await to('followup'); ok('ติดตามลูกค้า: มีตัวเลข 5 กลุ่ม', await page.locator('.stats-5 .stat').count() === 5);
  await to('reports'); await page.waitForSelector('.rows .row');
  ok('รายงานสำเร็จรูป 7 รายการ', await page.locator('.rows .row').count() === 7);
  await page.click('.row:has-text("แต้มที่แจกและที่ถูกใช้") .btn'); await page.waitForSelector('.report-card .table');
  const rep = await page.locator('.report-card').innerText();
  ok('เปิดรายงานแต้ม: ให้ 55 ถูกใช้ 4', rep.includes('55') && rep.includes('4') && rep.includes('365 วัน'), rep.slice(0, 200));
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.click('.report-card button:has-text("ส่งออก CSV")')]);
  ok('ส่งออกรายงานเป็น CSV', fs.readFileSync(await dl2.path(), 'utf8').includes('"แต้มที่ให้"'));
  await to('settings/audit'); await page.waitForSelector('.table');
  const au = await txt();
  ok('ประวัติการใช้งานมีรายการที่เพิ่งทำ + ตารางสิทธิ์', au.includes('เปลี่ยนกติกาแต้ม') && au.includes('สร้างสิทธิพิเศษ') && au.includes('ระงับ / เปิดใช้สมาชิก') && au.includes('แอดมินทดสอบ') && au.includes('สิทธิ์ตามบทบาท'));
  await to('members/pdpa'); await page.waitForSelector('.report-card .table');
  ok('PDPA: เวอร์ชันปัจจุบัน + จำนวนผู้รับทราบ 2 + ข้อความประกาศ', (await txt()).includes('20261202.001') && (await txt()).includes('ใช้งานอยู่') && (await page.locator('.scroll-box').innerText()).includes('ผู้ควบคุมข้อมูลส่วนบุคคล'));

  // เมนูที่ยังไม่เปิดใช้: บอกชัด ไม่มีปุ่มหลอก
  await to('overview'); await page.waitForSelector('.bars .bar');
  const ov = await txt();
  ok('ภาพรวมตามแบบ: ตัวเลข 5 ช่อง + กราฟ 4 แท่ง + ควรติดต่อ + สมาชิกตามกลุ่ม', await page.locator('.stats-5 .stat').count() === 5 && await page.locator('.bars .bar').count() === 4 && ov.includes('ควรติดต่อสัปดาห์นี้') && ov.includes('สมาชิกตามกลุ่ม') && ov.includes('หญิง / ชาย / ไม่ระบุ') && ov.includes('1 / 0 / 1') && ov.includes('2 จาก 2') && ov.includes('จำนวนบิลที่ให้แต้ม'), ov.slice(0, 400));
  if (SKIN === 'a') {
    await to('settings/audit'); ok('A: พนักงานและสิทธิ์อยู่ใต้เมนู บัญชี + แท็บ 5', (await page.locator('.topnav-item.on').innerText()) === 'บัญชี' && await page.locator('.page-tabs .tab').count() === 5);
    await to('points/welcome'); ok('A: แต้มต้อนรับอยู่ใต้เมนู กิจกรรม', (await page.locator('.topnav-item.on').innerText()) === 'กิจกรรม');
    await to('rewards'); await page.click('.page-tabs .tab:has-text("สินค้า")'); await page.waitForURL(BASE + '/');
    ok('A: แท็บ สินค้า → กลับไปเว็บหลังบ้านร้าน หน้าสต๊อกสินค้า', await page.evaluate(() => sessionStorage.getItem('anakyn_goto')) === 'Inventory');
    await to('settings/shop'); ok('A: ตั้งค่าร้าน ยังไม่เปิดใช้', (await page.locator('.closed-card').innerText()).includes('ยังไม่เปิดใช้'));
  }
  for (const r of ['notify', 'rewards/promos', 'reports/ai', 'settings', 'settings/memberapp', 'settings/commission']) {
    await to(r);
    ok(`ยังไม่เปิดใช้: ${r}`, (await page.locator('.closed-card').innerText()).includes('ยังไม่เปิดใช้') && (await txt()).includes('ต้องเตรียมอะไรก่อน') && await page.locator('.closed-card button, .closed-card input').count() === 0);
  }
  // การจอง → เปิดเว็บจองเดิมในแท็บใหม่
  await to('overview');
  let bookingUrl = '';   // เครื่องทดสอบไม่มีเน็ต → ดักคำขอไว้ดูว่าเปิดที่อยู่ไหน
  await ctx.route('https://reserve.anakyngems.com/**', (r) => { bookingUrl = r.request().url(); r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }); });
  const [pop] = await Promise.all([ctx.waitForEvent('page'), page.click('[data-nav=booking]')]);
  await pop.waitForLoadState().catch(() => {});
  ok('เมนูการจอง → เปิด reserve.anakyngems.com/admin ในแท็บใหม่ (หน้า CRM ยังอยู่)', bookingUrl === 'https://reserve.anakyngems.com/admin' && page.url().includes(ROOT), bookingUrl);
  await pop.close();

  // มือถือ: ไม่ล้นจอ
  await page.setViewportSize({ width: 390, height: 800 });
  for (const r of ['members', 'members/import', 'points', 'rewards', 'rewards/packages', 'reports', 'settings/audit', 'followup', 'notify']) {
    await to(r); ok('ไม่ล้นแนวนอน (มือถือ): ' + r, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  }
  ok('ไม่มี error ใน console', errors.length === 0, errors.slice(0, 5));
  console.log(`\n${pass} ผ่าน / ${fail} ไม่ผ่าน`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH', e.message.split('\n').slice(0, 6).join('\n')); console.log(`\n${pass} ผ่าน / ${fail} ไม่ผ่าน (หยุดกลางทาง)`); process.exit(2); });
