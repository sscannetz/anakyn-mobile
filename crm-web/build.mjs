// ═══════════════════════════════════════════════════════════════
// build.mjs — รวมโค้ดหน้าบ้าน CRM เป็นไฟล์เดียว แล้ววางไว้ที่ ../public/crm/ (+ หน้าแบบ D ที่ ../public/crm-d/)
// (expo export คัดลอกโฟลเดอร์ public/ ขึ้นเว็บให้เอง → เปิดได้ที่ /crm/ และ /crm-d/)
//
// วิธีรัน:  NODE_PATH=<โฟลเดอร์ที่มี esbuild, react, react-dom> node crm-web/build.mjs
//   ในเครื่องของน้อง (Claude) ใช้ NODE_PATH=/opt/npm-tools/node_modules
// แก้โค้ดใน crm-web/src แล้วต้อง build ใหม่ทุกครั้ง — ห้ามแก้ public/crm/app.js ด้วยมือ
// ═══════════════════════════════════════════════════════════════
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'public', 'crm');
const nodePath = (process.env.NODE_PATH || '').split(':').filter(Boolean);
const require = createRequire(import.meta.url);
const esbuild = require(require.resolve('esbuild', { paths: nodePath }));

mkdirSync(out, { recursive: true });
const js = await esbuild.build({
  entryPoints: [join(here, 'src', 'main.jsx')],
  bundle: true, minify: true, format: 'iife', target: ['es2019'], jsx: 'automatic',
  nodePaths: nodePath, define: { 'process.env.NODE_ENV': '"production"' },
  legalComments: 'none', write: false,
});
const css = await esbuild.build({ entryPoints: [join(here, 'src', 'app.css')], bundle: true, minify: true, write: false });
const jsText = js.outputFiles[0].text, cssText = css.outputFiles[0].text;
const v = createHash('sha1').update(jsText + cssText).digest('hex').slice(0, 10);
writeFileSync(join(out, 'app.js'), jsText);
writeFileSync(join(out, 'app.css'), cssText);
// หน้าเว็บ 2 หน้า ใช้ app.js / app.css ชุดเดียวกัน ต่างกันแค่หน้าตา (skin)
//   public/crm/index.html    → แบบ A (เว็บแยก)
//   public/crm-d/index.html  → แบบ D (ในเว็บหลังบ้าน)
const html = readFileSync(join(here, 'index.html'), 'utf8').replaceAll('__V__', v);
const outD = join(here, '..', 'public', 'crm-d');
mkdirSync(outD, { recursive: true });
writeFileSync(join(out, 'index.html'), html.replaceAll('__SKIN__', 'a'));
writeFileSync(join(outD, 'index.html'), html.replaceAll('__SKIN__', 'd'));
console.log(`built → public/crm + public/crm-d  (app.js ${(jsText.length / 1024).toFixed(0)} KB · app.css ${(cssText.length / 1024).toFixed(0)} KB · v=${v})`);
