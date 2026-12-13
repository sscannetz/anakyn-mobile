// ถ่ายภาพทุกหน้าของเว็บสมาชิก (รันต่อจาก e2e.js — ใช้ข้อมูลที่ชุดทดสอบสร้างไว้) → ./shots/
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const B = 'http://127.0.0.1:' + (process.argv[2] || 4600), WEB = B + '/member/', OUT = __dirname + '/shots'; require('fs').mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } });
  await ctx.addInitScript(() => { window.MEMBER_API_BASE = '/api'; });
  await ctx.route('https://access.line.me/**', (r) => { const u = new URL(r.request().url()); r.fulfill({ status: 302, headers: { location: `${u.searchParams.get('redirect_uri')}?code=ok-${who}&state=${u.searchParams.get('state')}` } }); });
  let who = 'e1'; const page = await ctx.newPage();
  const shot = async (n) => { await page.waitForLoadState('networkidle'); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };
  await page.goto(WEB); await page.waitForSelector('.login-card'); await shot('1-login');
  await page.click('button:has-text("สมาชิกใหม่")'); await shot('1b-login-sheet'); await page.keyboard.press('Escape');
  who = 'shot' + Date.now(); await page.click('button:has-text("เข้าสู่ระบบผ่าน LINE")'); await page.waitForSelector('.line-ok'); await shot('2-register');
  await page.click('button:has-text("กลับ")'); who = 'e1'; await page.click('button:has-text("เข้าสู่ระบบผ่าน LINE")'); await page.waitForSelector('.mcard'); await shot('3-home');
  for (const [h, n] of [['/rewards', '4-rewards'], ['/services', '6-services'], ['/account', '7-account'], ['/history', '8-history'], ['/card', '9-card']]) { await page.goto(WEB + '#' + h); await shot(n); }
  await page.goto(WEB + '#/rewards'); await page.click('.rcard:has-text("ส่วนลด 1,000 บาท") button'); await page.click('button:has-text("แลกด้วย")'); await page.click('.sheet button:has-text("ยืนยัน")'); await page.waitForSelector('.qr-box svg'); await shot('5-reward');
  await b.close();
})().catch((e) => { console.error('CRASH', e.message.split('\n')[0]); process.exit(2); });
