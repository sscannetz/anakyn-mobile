// เซิร์ฟเวอร์ทดสอบในเครื่อง: API จริงของร้าน (auth + crm) + ไฟล์หน้าเว็บ /crm/
process.env.DATABASE_URL = "postgres://postgres@localhost/t?host=/tmp/pgt&port=5544";
process.env.JWT_SECRET = "local-test-secret";
const express = require("express"), path = require("path"), bcrypt = require("bcryptjs"), pool = require("./config/db");
const app = express(); app.use(express.json());
app.use("/api/auth", require("./routes/auth"));
app.use("/api/crm", require("./routes/crm"));
app.use(express.static(process.argv[2]));
(async () => {
  const h = await bcrypt.hash("test-pass-1", 8);
  await pool.query(`INSERT INTO users (email,password_hash,full_name,role) VALUES ('admin@test.local',$1,'แอดมินทดสอบ','admin'),('staff@test.local',$1,'พนักงานทดสอบ','staff') ON CONFLICT (email) DO NOTHING`, [h]);
  app.listen(4599, () => console.log("dev server on 4599"));
})();
