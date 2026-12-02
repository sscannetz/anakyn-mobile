# crm-web — หน้าบ้านพนักงานของ Anakyn CRM

เปิดใช้งานที่ **https://anakyngems.vercel.app/crm/** (อยู่ใต้โดเมนเดียวกับเว็บหลังบ้าน จึงใช้การล็อกอินร่วมกัน: `localStorage` คีย์ `anakyn_token` / `anakyn_role`)

- หน้าตาและลำดับการใช้งานตาม ChocoCRM ที่พนักงานใช้อยู่ ("แบบ A")
- เรียก API `/api/crm/...` ของ backend ร้าน (`D:\anakyn-fullstack\backend`)
- เขียนด้วย React (เว็บล้วน ไม่ใช่ Expo) รวมเป็นไฟล์เดียวด้วย esbuild

## โครงไฟล์
| ที่ | คืออะไร |
|---|---|
| `crm-web/src/` | **โค้ดต้นทาง — แก้ที่นี่เท่านั้น** (`main.jsx` โครง+ล็อกอิน · `api.js` · `ui.jsx` ชิ้นส่วนร่วม · `app.css` · `screens/*.jsx`) |
| `crm-web/index.html` | แม่แบบหน้าเว็บ (`__V__` ถูกแทนด้วยเลขเวอร์ชันตอน build) |
| `crm-web/build.mjs` | ตัวรวมไฟล์ → เขียนลง `public/crm/` |
| `public/crm/` | **ผลลัพธ์ที่ขึ้นเว็บจริง** (`index.html`, `app.js`, `app.css`, `img/`) — ห้ามแก้ด้วยมือ |
| `crm-web/test/` | ชุดทดสอบทั้งเส้นด้วยเบราว์เซอร์ |

`expo export` คัดลอกโฟลเดอร์ `public/` ขึ้นเว็บให้เอง จึงไม่ต้องแก้ `vercel.json` · Vercel ไม่ได้ build ส่วนนี้ ต้อง build เองแล้ว commit ผลลัพธ์

## แก้ไขแล้วต้องทำ
1. แก้ไฟล์ใน `crm-web/src/`
2. build: `NODE_PATH=/opt/npm-tools/node_modules node crm-web/build.mjs` (ต้องมี esbuild, react, react-dom ใน NODE_PATH — เครื่องของ Claude มีที่ `/opt/npm-tools/node_modules`)
3. ทดสอบ (ดูข้างล่าง) → commit ทั้ง `crm-web/` และ `public/crm/` → พี่ push

## ทดสอบ (ฐานข้อมูลจำลองเท่านั้น ห้ามชี้ไปของจริง)
1. เตรียม PostgreSQL จำลอง + โหลด `schema.sql` และ migration ของ backend ร้าน (ดู `Anakyn crm\Anakyn-crm.md` ข้อ 7.21–7.22)
2. คัดลอก `test/devserver.js` ไปไว้ในโฟลเดอร์ backend แล้วรัน `node devserver.js <path ของ public>` (เปิด API จริง + หน้าเว็บที่พอร์ต 4599 และสร้างบัญชีทดสอบ)
3. `node crm-web/test/e2e.js` — ต้องผ่านทั้งหมด (2 ธ.ค. 2569: 80/80)

## ยังไม่มีในรอบนี้
- หลังบ้านของ CRM (ตั้งค่าระดับ/สิทธิพิเศษ/แพ็กเกจ/กติกาแต้ม, รายชื่อสมาชิก, รายงาน) — ตอนนี้ตั้งค่าได้ผ่าน API เท่านั้น
- ยืนยันตัวตนลูกค้าด้วย OTP ก่อนใช้สิทธิ์ · สแกน QR ด้วยกล้อง · เว็บฝั่งลูกค้า / LINE Login
- หักแต้มด้วยมือ (API รองรับแล้ว แต่ยังไม่มีปุ่มในหน้าพนักงาน)
