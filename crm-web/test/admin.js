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

  // สิทธิพิเศษ — หน้ารายการมีแท็บย่อย 3 แท็บ · สร้าง/แก้ไขเป็นหน้าแยก 2 การ์ด (ไม่ใช่หน้าต่างเด้ง) ตามแบบ
  const pf = (label) => page.locator(`.page [aria-label="${label}"]`);
  const saveBtn = '.page .btn-primary:has-text("บันทึก")';
  await to('rewards');
  ok('สิทธิพิเศษ: แท็บย่อย 3 แท็บตามแบบ', (await page.locator('.page [role=tab]').allInnerTexts()).join('|') === 'สิทธิพิเศษ|หมวดหมู่|ประวัติการแลก');
  await page.click('button:has-text("สร้างสิทธิพิเศษ")'); await page.waitForSelector('.card:has-text("การแลกและวันหมดอายุ")');
  ok('สร้างสิทธิพิเศษ → หน้าแยก 2 การ์ด ไม่มีหน้าต่างเด้ง ไม่มีช่องรูปภาพ', page.url().endsWith('#/rewards/edit/new') && await page.locator('.modal').count() === 0 && await page.locator('.card:has-text("ข้อมูลสิทธิพิเศษ")').count() === 1
    && (await page.locator('body').innerText()).includes('สร้าง / แก้ไขสิทธิพิเศษ') && await page.locator('.page input[type=file]').count() === 0 && !(await txt()).includes('ดูตัวอย่าง'));
  ok('หน้าแก้ไข: เมนูและแท็บยังไฮไลท์ที่สิทธิพิเศษ', (await page.locator('.page-tabs .tab.on').innerText()) === 'สิทธิพิเศษ' && (await page.locator(SKIN === 'd' ? '.dside-item.on' : '.topnav-item.on').innerText()).trim().endsWith(SKIN === 'd' ? 'สิทธิพิเศษ' : 'รายการที่สร้าง'));
  const webBox = '.page .check:has-text("ให้ลูกค้าแลกเองในเว็บสมาชิกได้") input';
  const webFlag = () => page.evaluate(async () => (await (await fetch('/api/crm/rewards?all=1', { headers: { authorization: 'Bearer ' + localStorage.getItem('anakyn_token') } })).json()).find((w) => w.name_th === 'ส่วนลดทดสอบ 500').member_can_issue);
  ok('ฟอร์มสิทธิพิเศษมีช่อง ให้ลูกค้าแลกเองในเว็บสมาชิก — สร้างใหม่ไม่ติ๊กให้ก่อน', await page.locator(webBox).count() === 1 && !(await page.isChecked(webBox)));
  await page.click(saveBtn); await page.waitForSelector('.page .alert-err');
  ok('สร้างสิทธิพิเศษไม่กรอกชื่อ → เตือน', (await page.locator('.page .alert-err').innerText()).includes('กรุณากรอกชื่อสิทธิพิเศษ'));
  await pf('ชื่อ (ไทย) *').fill('ส่วนลดทดสอบ 500'); await pf('หมวดหมู่').fill('ส่วนลด'); await pf('ราคาแลก (แต้ม)').fill('5'); await pf('ส่วนลด').selectOption('baht'); await pf('มูลค่าส่วนลด').fill('500');
  await page.click(saveBtn); await page.waitForSelector('.table');
  await page.waitForFunction((t) => document.querySelector('.page').innerText.includes(t), 'ส่วนลดทดสอบ 500', { timeout: 6000 }).catch(() => {});
  ok('สร้างสิทธิพิเศษสำเร็จ กลับหน้ารายการ ขึ้นในตาราง', page.url().endsWith('#/rewards') && (await txt()).includes('ส่วนลดทดสอบ 500') && (await txt()).includes('5 แต้ม'));
  await page.click('.table .link:has-text("ส่วนลดทดสอบ 500")'); await page.waitForSelector('.card:has-text("การแลกและวันหมดอายุ")');
  ok('เปิดแก้ไข → ฟอร์มเติมค่าเดิม', /#\/rewards\/edit\/\d+$/.test(page.url()) && await pf('ราคาแลก (แต้ม)').inputValue() === '5' && await pf('ส่วนลด').inputValue() === 'baht' && await pf('หมวดหมู่').inputValue() === 'ส่วนลด');
  ok('สิทธิพิเศษที่สร้างใหม่ ลูกค้ายังแลกเองในเว็บสมาชิกไม่ได้ (บันทึกเป็นปิด)', (await webFlag()) === false && !(await page.isChecked(webBox)));
  await pf('ราคาแลก (แต้ม)').fill('7'); await page.uncheck('.page .check:has-text("เปิดใช้งาน") input'); await page.check(webBox);
  await page.click(saveBtn); await page.waitForSelector('.table');
  await page.waitForFunction(() => [...document.querySelectorAll('.table tr')].some((r) => r.innerText.includes('ส่วนลดทดสอบ 500') && r.innerText.includes('ปิดอยู่')), null, { timeout: 5000 }).catch(() => {});
  ok('ติ๊กให้ลูกค้าแลกเองในเว็บสมาชิก → บันทึกเป็นเปิด', (await webFlag()) === true);
  ok('แก้ราคา + ปิดใช้งาน', (await page.locator('.table tr:has-text("ส่วนลดทดสอบ 500")').innerText()).includes('7 แต้ม') && (await page.locator('.table tr:has-text("ส่วนลดทดสอบ 500")').innerText()).includes('ปิดอยู่'));
  await page.click('.table .link:has-text("ส่วนลดทดสอบ 500")'); await page.waitForSelector('.card:has-text("การแลกและวันหมดอายุ")'); await page.check('.page .check:has-text("เปิดใช้งาน") input'); await page.click(saveBtn); await page.waitForSelector('.table');
  await page.click('.table .link:has-text("ส่วนลดทดสอบ 500")'); await page.waitForSelector('.card:has-text("การแลกและวันหมดอายุ")'); await pf('ราคาแลก (แต้ม)').fill('99');
  await page.click('.page .btn-ghost:has-text("กลับ")'); await page.waitForSelector('.table');
  ok('ปุ่มกลับ → หน้ารายการ โดยไม่บันทึก', page.url().endsWith('#/rewards') && (await page.locator('.table tr:has-text("ส่วนลดทดสอบ 500")').innerText()).includes('7 แต้ม') && (await page.locator('.table tr:has-text("ส่วนลดทดสอบ 500")').innerText()).includes('ใช้งานอยู่'));
  await to('rewards/edit/999999'); ok('แก้ไขสิทธิพิเศษที่ไม่มี → บอกว่าไม่พบ', (await txt()).includes('ไม่พบสิทธิพิเศษนี้'));
  await to('rewards'); await page.click('.page [role=tab]:has-text("หมวดหมู่")'); await page.waitForSelector('.report-card .table');
  const cats = await page.locator('.report-card').innerText();
  ok('แท็บหมวดหมู่: สรุปตามหมวดที่กรอกไว้ (ดูอย่างเดียว)', (await page.locator('.report-card tr:has-text("ส่วนลดทดสอบ 500")').innerText()).startsWith('ส่วนลด') && cats.includes('จำนวนสิทธิพิเศษ') && await page.locator('.report-card button, .report-card input').count() === 0, cats.slice(0, 300));
  await page.click('.page [role=tab]:has-text("ประวัติการแลก")'); await page.waitForFunction(() => document.querySelector('.page').innerText.includes('ทั้งหมด 0 รายการ'));
  ok('แท็บประวัติการแลก: ยังไม่มีรายการ', (await txt()).includes('ยังไม่มีรายการในกลุ่มนี้'));

  // แพ็กเกจ — ตารางทางซ้าย ฟอร์มทางขวา (ไม่ใช่หน้าต่างเด้ง) ตามแบบ
  const kf = (label) => page.locator(`.pkg-form [aria-label="${label}"]`);
  await to('rewards/packages'); await page.waitForSelector('.pkg-form'); await page.waitForSelector('.table');
  const box = async (sel) => page.locator(sel).first().boundingBox();
  ok('แพ็กเกจ: ฟอร์มอยู่ข้างตาราง ไม่มีหน้าต่างเด้ง', (await page.locator('.pkg-form').innerText()).includes('สร้าง / แก้ไขแพ็กเกจ') && (await page.locator('.pkg-form').innerText()).includes('กำลังสร้างแพ็กเกจใหม่') && (await box('.pkg-form')).x > (await box('.table')).x + 300 && await page.locator('.modal').count() === 0);
  await kf('ชื่อแพ็กเกจ *').fill('แพ็กเกจทดสอบ'); await page.click('.pkg-form .btn-primary'); await page.waitForSelector('.pkg-form .alert-err');
  ok('แพ็กเกจไม่มีสิทธิ์ → เตือน', (await page.locator('.pkg-form .alert-err').innerText()).includes('อย่างน้อย 1 รายการ'));
  await page.click('.pkg-form button:has-text("+ เพิ่มรายการ")'); await page.selectOption('.items-row select', { label: 'ส่วนลดทดสอบ 500' }); await page.fill('.items-qty', '2');
  await page.click('.pkg-form .btn-primary'); await page.waitForSelector('.pkg-form .alert-ok');
  await page.waitForFunction((t) => document.querySelector('.table').innerText.includes(t), 'แพ็กเกจทดสอบ', { timeout: 6000 }).catch(() => {});
  ok('สร้างแพ็กเกจสำเร็จ ขึ้นในตาราง + ฟอร์มเปลี่ยนเป็นแก้ไขรายการที่เพิ่งสร้าง', (await page.locator('.table').innerText()).includes('แพ็กเกจทดสอบ') && (await page.locator('.table').innerText()).includes('ส่วนลดทดสอบ 500 ×2') && (await page.locator('.pkg-form').innerText()).includes('กำลังแก้ไข: แพ็กเกจทดสอบ'));
  await page.click('.table .link:has-text("Service 3")'); await page.waitForFunction(() => document.querySelector('.pkg-form').innerText.includes('กำลังแก้ไข: Service 3'));
  ok('กดชื่อแพ็กเกจในตาราง → ฟอร์มเติมค่าเดิม', (await kf('ชื่อแพ็กเกจ *').inputValue()).includes('Service 3') && await page.locator('.pkg-form .items-row').count() === 1 && await page.inputValue('.pkg-form .items-qty') === '3');
  await kf('ราคา (บาท)').fill('1500'); await page.click('.pkg-form .btn-primary'); await page.waitForSelector('.pkg-form .alert-ok');
  await page.waitForFunction(() => document.querySelector('.table').innerText.includes('฿1,500'), null, { timeout: 6000 }).catch(() => {});
  ok('แก้ไขแพ็กเกจจากฟอร์มข้างตาราง', (await page.locator('.table tr:has-text("Service 3")').innerText()).includes('฿1,500'));
  await page.click('button:has-text("สร้างแพ็กเกจ")');
  ok('กดสร้างแพ็กเกจ → ฟอร์มว่าง พร้อมสร้างใหม่', await kf('ชื่อแพ็กเกจ *').inputValue() === '' && await page.locator('.pkg-form .items-row').count() === 0 && (await page.locator('.pkg-form').innerText()).includes('กำลังสร้างแพ็กเกจใหม่'));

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
  // หน้าข้อมูลสมาชิกแบบละเอียด (เปิดจากรายชื่อ) — ตามแบบ: หัว + ตัวเลข 4 ช่อง + โปรไฟล์/เครื่องประดับ/ความยินยอม + แท็บกิจกรรม 6 แท็บ + ปรับแต้มด้วยมือ
  await page.click('.table .link:has-text("คนที่หนึ่ง")'); await page.waitForSelector('.stats .stat'); await page.waitForSelector('.admin-box');
  const detail = page.url().split('#/')[1];
  const card = (t) => page.locator(`.card:has(.card-head h2:text-is("${t}"))`);
  ok('รายชื่อ → หน้าข้อมูลสมาชิกแบบละเอียด + แต้ม 40 (ต้อนรับ 15 + นำเข้า 25) + วันเกิดถูก', /^members\/v\/[0-9a-f-]{36}$/.test(detail) && (await page.locator('.mcard-pts b').innerText()) === '40' && (await txt()).includes('6 พฤษภาคม 2534') && (await page.locator('body').innerText()).includes('ข้อมูลสมาชิกแบบละเอียด'), detail);
  ok('หน้าละเอียด: เมนูสมาชิก + แท็บรายชื่อสมาชิกยังไฮไลท์', (await page.locator('.page-tabs .tab.on').innerText()) === 'รายชื่อสมาชิก' && (await page.locator(SKIN === 'd' ? '.dside-item.on' : '.topnav-item.on').innerText()).trim().endsWith(SKIN === 'd' ? 'สมาชิก' : 'ข้อมูลสมาชิก'));
  const st = await page.locator('.stats .stat').allInnerTexts();
  ok('ตัวเลข 4 ช่องตามแบบ', st.length === 4 && st[0].includes('แต้มปัจจุบัน / สะสมทั้งหมด') && st[0].includes('40 / 40') && st[1].includes('ยอดใช้จ่ายทั้งหมด') && st[2].includes('จำนวนครั้งที่มา') && st[3].includes('หมวดหมู่ยอดนิยม'), st);
  ok('การ์ดซ้าย 3 ใบ + ปรับแต้มด้วยมือ', await card('โปรไฟล์').count() === 1 && await card('ข้อมูลเครื่องประดับ').count() === 1 && await card('ความยินยอม').count() === 1 && await card('ปรับแต้มด้วยมือ').count() === 1
    && (await card('โปรไฟล์').innerText()).includes('081-111-1111') && (await card('โปรไฟล์').innerText()).includes('หญิง') && (await card('ข้อมูลเครื่องประดับ').innerText()).includes('Wishlist'));
  const cs = await card('ความยินยอม').innerText();
  ok('ความยินยอม: สถานะ เวอร์ชัน ช่องทาง เวลา', cs.includes('ให้ความยินยอม') && cs.includes('20261202.001') && cs.includes('พนักงานบันทึก'), cs);
  ok('แท็บกิจกรรม 6 แท็บตามแบบ', (await page.locator('.page [role=tab]').allInnerTexts()).join('|') === 'กิจกรรมทั้งหมด|แต้ม|การซื้อ|สิทธิพิเศษ|แพ็กเกจ|บริการ');
  await page.waitForFunction(() => document.querySelector('.page').innerText.includes('ยกแต้มจากระบบเดิม'), null, { timeout: 5000 }).catch(() => {});
  ok('กิจกรรมทั้งหมด: มีแต้มต้อนรับ + แต้มที่นำเข้า', (await txt()).includes('แต้มต้อนรับ') && (await txt()).includes('ยกแต้มจากระบบเดิม') && (await txt()).includes('+25'));
  const soonBtn = async (t) => { const b = page.locator(`.mhead button:has-text("${t}")`); return await b.isDisabled() && (await b.innerText()).includes('ยังไม่เปิดใช้'); };
  let soon = await soonBtn('ส่งข้อความ LINE') && await soonBtn('ส่ง SMS') && st[3].includes('ยังไม่เปิดใช้') && (await card('ข้อมูลเครื่องประดับ').innerText()).includes('ยังไม่เปิดใช้');
  for (const t of ['การซื้อ', 'บริการ']) { await page.click(`.page [role=tab]:has-text("${t}")`); soon = soon && (await page.locator('.soon-box').innerText()).includes('ยังไม่เปิดใช้'); }
  ok('ส่วนที่ระบบยังไม่มีข้อมูล อยู่ครบตามแบบและบอกว่า ยังไม่เปิดใช้ (LINE · SMS · หมวดหมู่ยอดนิยม · งานซ่อม/บริการ · แท็บการซื้อ · แท็บบริการ)', soon);
  await page.click('.page [role=tab]:has-text("แพ็กเกจ")'); ok('แท็บแพ็กเกจ: ยังไม่เคยเปิด', (await txt()).includes('ยังไม่เคยเปิดแพ็กเกจ'));
  await page.click('.page [role=tab]:has-text("แต้ม")'); ok('แท็บแต้ม: ประวัติสะสมแต้ม', (await txt()).includes('แสดง 30 รายการล่าสุด') && (await txt()).includes('ปรับแต้ม'));
  await page.click('.page [role=tab]:has-text("กิจกรรมทั้งหมด")');
  await page.click('.admin-box .btn-primary');
  ok('ปรับแต้มไม่กรอก → เตือน', (await page.locator('.admin-box').innerText()).includes('กรุณากรอกจำนวนแต้ม'));
  await page.selectOption('[aria-label="ประเภทการปรับแต้ม"]', '-1'); await page.fill('[aria-label="จำนวนแต้มที่ปรับ"]', '4'); await page.fill('[aria-label="เหตุผลการปรับแต้ม"]', 'ทดสอบหักแต้ม');
  await page.click('.admin-box .btn-primary'); await page.waitForSelector('.modal');
  ok('ยืนยันก่อนหักแต้ม', (await page.locator('.modal').innerText()).includes('หัก 4 แต้ม'));
  await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => document.querySelector('.mcard-pts b').innerText === '36');
  await page.waitForFunction(() => document.querySelector('.page').innerText.includes('ทดสอบหักแต้ม'), null, { timeout: 5000 }).catch(() => {});
  ok('หักแต้ม 4 → เหลือ 36 · ตัวเลข 4 ช่องและกิจกรรมอัปเดตตาม', (await txt()).includes('ทดสอบหักแต้ม') && (await page.locator('.stats .stat').first().innerText()).includes('36 / '));
  await page.fill('[aria-label="จำนวนแต้มที่ปรับ"]', '999'); await page.fill('[aria-label="เหตุผลการปรับแต้ม"]', 'หักเกิน'); await page.click('.admin-box .btn-primary'); await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.modal .alert-err');
  ok('หักเกินแต้มที่มี → ระบบไม่ยอม', (await page.locator('.modal .alert-err').innerText()).includes('แต้มคงเหลือไม่พอ'));
  await page.click('.modal-foot .btn-ghost');
  await page.click('.mhead button:has-text("ระงับสมาชิก")'); await page.click('.modal-foot .btn-primary'); await page.waitForSelector('.pill-red');
  ok('ระงับสมาชิก (ปุ่มในหัวการ์ด) → ขึ้นป้าย', (await page.locator('.mhead').innerText()).includes('ระงับการใช้งาน'));
  await page.click('.mhead button:has-text("เปิดใช้สมาชิก")'); await page.click('.modal-foot .btn-primary'); await page.waitForFunction(() => !document.querySelector('.pill-red'));
  ok('เปิดใช้สมาชิกอีกครั้ง', true);
  await card('โปรไฟล์').locator('button:has-text("แก้ไข")').click(); await page.waitForSelector('.modal');
  await page.fill('.modal input[placeholder="เช่น 52"]', '54'); await page.click('.modal button[type=submit]'); await page.waitForSelector('.modal .alert-ok');
  await page.click('.modal .icon-btn'); await page.waitForFunction(() => !document.querySelector('.modal'));
  ok('แก้ไขโปรไฟล์จากหน้าละเอียด → ข้อมูลเครื่องประดับอัปเดต', (await card('ข้อมูลเครื่องประดับ').innerText()).includes('54'));
  await page.click('.mhead button:has-text("เปิดหน้าลูกค้า")'); await page.waitForSelector('.member-grid'); await page.waitForSelector('.admin-box');
  ok('ปุ่มเปิดหน้าลูกค้า → หน้าลูกค้าของพนักงาน (กล่องแอดมินเดิมยังอยู่ครบ)', page.url().includes('#/m/') && await page.locator('.admin-box button:has-text("บันทึกการปรับแต้ม")').count() === 1 && await page.locator('.admin-box button:has-text("ระงับสมาชิก")').count() === 1);
  await to(detail); await page.waitForSelector('.stats .stat'); await page.click('.mhead button:has-text("กลับรายชื่อ")'); await page.waitForSelector('.filter-row');
  ok('ปุ่มกลับรายชื่อ', page.url().endsWith('#/members'));
  await to('members/v/00000000-0000-0000-0000-00000000dead'); ok('เปิดสมาชิกที่ไม่มี → บอกว่าไม่พบ + ปุ่มกลับ', (await txt()).includes('ไม่พบสมาชิก') && await page.locator('.page button:has-text("กลับรายชื่อ")').count() === 1);

  // ติดตามลูกค้า / รายงาน / ประวัติการใช้งาน / PDPA
  await to('followup'); ok('ติดตามลูกค้า: มีตัวเลข 5 กลุ่ม', await page.locator('.stats-5 .stat').count() === 5);
  await to('reports'); await page.waitForSelector('.rows .row');
  ok('รายงานสำเร็จรูป 7 รายการ', await page.locator('.rows .row').count() === 7);
  await page.waitForSelector('.chart-card .bar');
  const chart = () => page.locator('.chart-card').innerText(); const sel = (i) => page.locator('.card:has(.card-head h2:text-is("สร้างกราฟเอง")) select').nth(i);
  ok('หน้ารายงานตามแบบ: รายการทางซ้าย · กราฟ + สร้างกราฟเอง ทางขวา', (await page.locator('.chart-card').boundingBox()).x > (await page.locator('.rows').first().boundingBox()).x + 300 && await sel(0).count() === 1 && !(await txt()).includes('ข้อมูลตัวอย่าง'));
  ok('กราฟเริ่มต้น: แต้มที่แจกรายสัปดาห์ รวม 55 แต้ม (ตรงกับที่ให้ไปจริง)', (await chart()).includes('แต้มที่แจกรายสัปดาห์') && (await chart()).includes('รวม 55 แต้ม') && [5, 6].includes(await page.locator('.chart-card .bar').count()) && await page.locator('.chart-card .bar.now').count() === 1, await chart());
  await sel(0).selectOption('new_members'); await sel(1).selectOption('day');
  ok('เลือกแบ่งตามวัน → ช่วงเวลาเปลี่ยนเป็น 7 / 30 / 60 วัน', (await sel(3).locator('option').allInnerTexts()).join('|') === '7 วันที่ผ่านมา|30 วันที่ผ่านมา|60 วันที่ผ่านมา' && await sel(3).inputValue() === '30' && (await chart()).includes('แต้มที่แจกรายสัปดาห์'));
  await sel(3).selectOption('7'); await page.click('button:has-text("สร้างกราฟ")'); await page.waitForFunction(() => document.querySelector('.chart-card').innerText.includes('สมาชิกใหม่รายวัน'));
  ok('สร้างกราฟ: สมาชิกใหม่รายวัน 7 แท่ง รวม 2 คน อยู่แท่งวันนี้', await page.locator('.chart-card .bar').count() === 7 && (await chart()).includes('รวม 2 คน') && (await page.locator('.chart-card .bar-col').last().innerText()).startsWith('2'), await chart());
  await sel(0).selectOption('earn_amount'); await sel(1).selectOption('month'); await sel(3).selectOption('365'); await page.click('button:has-text("สร้างกราฟ")'); await page.waitForFunction(() => document.querySelector('.chart-card').innerText.includes('ยอดซื้อที่ให้แต้มรายเดือน'));
  ok('สร้างกราฟ: รายเดือน 365 วัน 12–13 แท่ง เลื่อนแนวนอนได้ ไม่ดันหน้าให้ล้น · ยังไม่มีข้อมูลก็บอก', [12, 13].includes(await page.locator('.chart-card .bar').count()) && (await chart()).includes('ยังไม่มีข้อมูลในช่วงนี้') && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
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

  // ประวัติการแลก: แลกสิทธิ์ให้สมาชิก 1 รายการ (เรียกระบบหลังบ้านตรง ๆ) แล้วดูในแท็บ
  const redeemed = await page.evaluate(async () => {
    const h = { authorization: 'Bearer ' + localStorage.getItem('anakyn_token'), 'content-type': 'application/json' };
    const m = (await (await fetch('/api/crm/members?search=' + encodeURIComponent('คนที่หนึ่ง'), { headers: h })).json()).members[0];
    const w = (await (await fetch('/api/crm/rewards', { headers: h })).json()).find((x) => x.name_th === 'ส่วนลดทดสอบ 500');
    return (await fetch(`/api/crm/members/${m.id}/redeem`, { method: 'POST', headers: h, body: JSON.stringify({ reward_id: w.id }) })).status;
  });
  await to('rewards'); await page.click('.page [role=tab]:has-text("ประวัติการแลก")'); await page.waitForSelector('.table');
  const hr = await page.locator('.table tbody tr').first().innerText();
  ok('ประวัติการแลก: ใคร แลกอะไร ใช้กี่แต้ม ใครออก สถานะอะไร', redeemed === 201 && (await txt()).includes('ทั้งหมด 1 รายการ') && hr.includes('คนที่หนึ่ง') && hr.includes('ส่วนลดทดสอบ 500') && hr.includes('7') && hr.includes('แอดมินทดสอบ') && hr.includes('ยังไม่ใช้') && hr.includes('0 / 1'), hr);
  await page.click('.chip:has-text("ใช้แล้ว")'); await page.waitForFunction(() => document.querySelector('.page').innerText.includes('ทั้งหมด 0 รายการ'));
  ok('ประวัติการแลก: กรองตามสถานะ', true);
  await page.click('.chip:has-text("ทั้งหมด")'); await page.waitForSelector('.table'); await page.click('.table .link:has-text("คนที่หนึ่ง")'); await page.waitForSelector('.stats .stat');
  await page.click('.page [role=tab]:has-text("สิทธิพิเศษ")');
  ok('กดชื่อในประวัติการแลก → หน้าข้อมูลสมาชิก · แท็บสิทธิพิเศษมีรายการที่เพิ่งแลก · แต้มเหลือ 29', page.url().includes('#/members/v/') && (await page.locator('.col .card .rows').first().innerText()).includes('ส่วนลดทดสอบ 500') && (await txt()).includes('ยังไม่ใช้') && (await page.locator('.mcard-pts b').innerText()) === '29');
  await to('reports'); await page.waitForSelector('.chart-card .bar');
  await page.locator('.card:has(.card-head h2:text-is("สร้างกราฟเอง")) select').nth(0).selectOption('points_used'); await page.click('button:has-text("สร้างกราฟ")'); await page.waitForFunction(() => document.querySelector('.chart-card').innerText.includes('แต้มที่ถูกใช้รายสัปดาห์'));
  ok('กราฟแต้มที่ถูกใช้ = 7 แต้ม (เฉพาะที่แลกสิทธิ์)', (await page.locator('.chart-card').innerText()).includes('รวม 7 แต้ม'));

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
  for (const r of ['members', detail, 'members/import', 'points', 'rewards', 'rewards/edit/new', 'rewards/packages', 'reports', 'settings/audit', 'followup', 'notify']) {
    await to(r); ok('ไม่ล้นแนวนอน (มือถือ): ' + r, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  }
  // พนักงาน: เปิดหน้าละเอียดได้ แต่ไม่มีปุ่มของแอดมิน · หน้าสร้างสิทธิพิเศษเป็นของแอดมิน
  await page.setViewportSize({ width: 1360, height: 900 }); await to('overview'); await page.click('[data-act=logout]'); await page.waitForSelector('input[type=password]');
  await login('staff@test.local'); await to(detail); await page.waitForSelector('.stats .stat');
  ok('พนักงาน: หน้าข้อมูลสมาชิกแบบละเอียดดูได้ แต่ไม่มีปรับแต้ม/ระงับ', await page.locator('.admin-box').count() === 0 && await page.locator('.mhead button:has-text("ระงับสมาชิก")').count() === 0 && await page.locator('.mhead button:has-text("เปิดหน้าลูกค้า")').count() === 1);
  await to('rewards/edit/new'); ok('พนักงาน: หน้าสร้างสิทธิพิเศษ → แจ้งว่าเป็นเมนูแอดมิน', (await txt()).includes('เมนูนี้สำหรับบัญชีแอดมิน'));
  ok('ไม่มี error ใน console', errors.length === 0, errors.slice(0, 5));
  console.log(`\n${pass} ผ่าน / ${fail} ไม่ผ่าน`);
  await browser.close(); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH', e.message.split('\n').slice(0, 6).join('\n')); console.log(`\n${pass} ผ่าน / ${fail} ไม่ผ่าน (หยุดกลางทาง)`); process.exit(2); });
