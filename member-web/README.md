# member-web — เว็บสมาชิก Anakyn Gems (ลูกค้าใช้เอง)

เปิดที่ `anakyngems.vercel.app/member/` · หน้าตาแบบ A ตามไฟล์ออกแบบ `Anakyn crm/ui/A-cust-*-m.dc.html` (9 หน้า)
ติดตั้งเมื่อ 13 ธ.ค. 2569 — **ปิดสวิตช์อยู่** จนกว่าจะตั้ง `MEMBER_WEB_ENABLED=true` ที่ Render (ปิด = หน้าเว็บขึ้นว่า "เว็บสมาชิกยังไม่เปิดใช้")

- โค้ดต้นทาง: `member-web/src/` (`main.jsx` โครง + เข้าสู่ระบบ LINE + สมัคร · `screens.jsx` หน้าของสมาชิก · `api.js` · `ui.jsx` · `app.css` · `qr.js` สำเนาจาก `src/qr.js`)
- build: `NODE_PATH=<โฟลเดอร์ที่มี esbuild, react, react-dom> node member-web/build.mjs` → ได้ `public/member/` (ต้อง commit ไฟล์ที่ build แล้วด้วย — Vercel ไม่ build ให้) · ห้ามแก้ `public/member/app.js` ด้วยมือ
- ระบบหลังบ้าน: `D:\anakyn-fullstack\backend` → `routes/member.js`, `controllers/memberController.js`, `utils/sms.js`, `db/migration_crm_005_member_web.sql` (`/api/member/*`)
- ชุดทดสอบ: `member-web/test/e2e.js` (ทั้งเส้น 46 ข้อ) + `Anakyn crm/member-web/backend/test/` (เซิร์ฟเวอร์ทดสอบ LINE/SMS ปลอม + API 66 ข้อ)
- รายละเอียดเต็ม กติกา ความปลอดภัย และของที่ยังไม่ได้ทำ: `D:\Anakyngems\Anakyn crm\member-web\README.md`
- วิธีเชื่อม LINE / SMS (สิ่งที่เจ้าของร้านต้องทำเอง): `D:\Anakyngems\Anakyn crm\วิธีเชื่อม-LINE-และ-SMS.md`
