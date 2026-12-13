// ═══════════════════════════════════════════════════════════════
// build.mjs — รวมโค้ดเว็บสมาชิกเป็นไฟล์เดียว วางไว้ที่ ../public/member/ (index.html + app.js + app.css)
// (expo export คัดลอกโฟลเดอร์ public/ ขึ้นเว็บให้เอง → เปิดได้ที่ /member/)
// วิธีรัน:  NODE_PATH=<โฟลเดอร์ที่มี esbuild, react, react-dom> node build.mjs
//   ในเครื่องของน้อง (Claude) ใช้ NODE_PATH=/opt/npm-tools/node_modules
// แก้โค้ดใน member-web/src แล้วต้อง build ใหม่ทุกครั้ง — ห้ามแก้ public/member/app.js ด้วยมือ
// ═══════════════════════════════════════════════════════════════
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'public', 'member');
const nodePath = (process.env.NODE_PATH || '').split(':').filter(Boolean);
const require = createRequire(import.meta.url);
const esbuild = require(require.resolve('esbuild', { paths: nodePath }));

mkdirSync(out, { recursive: true });
const js = await esbuild.build({
  entryPoints: [join(here, 'src', 'main.jsx')], bundle: true, minify: true, format: 'iife', target: ['es2019'], jsx: 'automatic',
  nodePaths: nodePath, define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none', write: false,
});
const css = await esbuild.build({ entryPoints: [join(here, 'src', 'app.css')], bundle: true, minify: true, write: false });
const jsText = js.outputFiles[0].text, cssText = css.outputFiles[0].text;
const v = createHash('sha1').update(jsText + cssText).digest('hex').slice(0, 10);
writeFileSync(join(out, 'app.js'), jsText);
writeFileSync(join(out, 'app.css'), cssText);
writeFileSync(join(out, 'index.html'), readFileSync(join(here, 'index.html'), 'utf8').replaceAll('__V__', v));
console.log(`built → public/member  (app.js ${(jsText.length / 1024).toFixed(0)} KB · app.css ${(cssText.length / 1024).toFixed(0)} KB · v=${v})`);
