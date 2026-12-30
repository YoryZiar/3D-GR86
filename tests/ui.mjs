// Uji interaksi di browser: node tests/ui.mjs [lebar|ponsel|tanpa-webgl]. Butuh server di port 5186.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
const phone = process.argv[2] === 'ponsel';
const size = phone ? { width: 390, height: 844 } : { width: 1440, height: 810 };
mkdirSync('.shots', { recursive: true });
const b = await chromium.launch({ executablePath: `${homedir()}/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
// Gerak dikurangi supaya setiap langkah langsung selesai di perender perangkat lunak.
const page = await b.newPage({ viewport: size, reducedMotion: 'reduce', hasTouch: phone });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => errors.push(e.message));
let bad = 0;
const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'LOLOS' : 'GAGAL', name, more); };
const state = () => page.evaluate(() => window.__state());
const shot = (n) => page.screenshot({ path: `.shots/ui-${phone ? 'ponsel' : 'lebar'}-${n}.png` });
const focus = () => page.evaluate(() => document.activeElement?.textContent?.trim().slice(0, 40) || document.activeElement?.id);
page.setDefaultTimeout(45000);

if (process.argv[2] === 'tanpa-webgl') {
  await page.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl2' ? null : f.call(this, k, ...a); }; });
  await page.goto('http://localhost:5186/');
  await page.waitForSelector('#status.gagal');
  ok('pesan tanpa WebGL', (await page.textContent('#status')).includes('tidak bisa menampilkan 3D'));
  ok('kendali tetap nonaktif', (await page.locator('[inert]').count()) === 3);
  await b.close();
  process.exit(bad ? 1 : 0);
}

await page.goto('http://localhost:5186/', { waitUntil: 'commit' });
await page.waitForSelector('#status-teks');
ok('status muat terlihat', await page.isVisible('#status'));
await page.waitForSelector('body.siap');
ok('status muat hilang', !(await page.$('#status')));
await shot('utuh');
const hint = () => page.evaluate(() => { const e = document.getElementById('petunjuk'); return e.checkVisibility() ? e.textContent : ''; });
ok('petunjuk terlihat', /memutar mobil.*melihat fungsinya/.test(await hint()), await hint());
const [hx, hy] = await page.evaluate(() => { const r = document.querySelector('#panggung canvas').getBoundingClientRect(); return [r.left + r.width / 2, r.top + 60]; });
await page.mouse.move(hx, hy); await page.mouse.down(); await page.mouse.move(hx + 40, hy, { steps: 3 }); await page.mouse.move(hx, hy, { steps: 3 }); await page.mouse.up();
ok('setelah diputar tinggal ajakan memilih part', !(await hint()).includes('memutar') && (await hint()).includes('part'), await hint());
ok('tidak ada geser mendatar', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));

if (phone) {
  await page.click('#buka-daftar');
  ok('laci terbuka', (await page.getAttribute('#buka-daftar', 'aria-expanded')) === 'true');
  await page.waitForTimeout(300);
  await shot('laci');
  await page.keyboard.press('Escape');
  ok('Escape menutup laci', (await page.getAttribute('#buka-daftar', 'aria-expanded')) === 'false');
  ok('fokus kembali ke tombol', (await focus()) === 'Daftar part', await focus());
  await page.click('#buka-daftar');
}
// Pilih lewat daftar dengan keyboard
await page.focus('#daftar button >> text=Blok mesin');
await page.keyboard.press('Enter');
let s = await state();
ok('Enter memilih part', s.selected === 'blok-mesin' && (await page.textContent('#detail-nama')) === 'Blok mesin');
ok('part dalam terlihat saat mobil utuh', s.solid < 40, `${s.solid} part padat`);
ok('petunjuk hilang setelah memilih part', (await hint()) === '');
await shot('blok');
await page.keyboard.press('Escape');
ok('Escape menutup keterangan', !(await state()).selected && (await page.isHidden('#detail')));
console.log('  fokus sesudahnya:', await focus());

// Klik langsung di kanvas
const [x, y] = await page.evaluate(() => window.__screen('kap'));
await page.mouse.click(x, y);
s = await state();
ok('klik di kanvas memilih part', !!s.selected, String(s.selected));
await page.keyboard.press('Escape');
const before = (await state()).camera;
await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 90, y, { steps: 3 }); await page.mouse.up();
s = await state();
ok('menggeser memutar kamera tanpa memilih', !s.selected && Math.abs(s.camera[2] - before[2]) > 0.2);

// Urai
await page.click('#ubah-urai');
s = await state();
ok('tombol urai', s.explode === 1 && (await page.textContent('#urai-nilai')) === '100%');
await shot('terurai');
await page.focus('#urai');
for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft');
ok('slider dengan panah', Math.abs((await state()).explode - 0.97) < 0.001);
await page.fill('#urai', '55');
await shot('separuh');

// Sistem
if (phone) await page.click('#buka-daftar');
await page.check('input[name=sistem][value=mesin]');
s = await state();
ok('pilih sistem', s.system === 'mesin' && s.solid === 22 && (await page.locator('#daftar button:visible').count()) === 22);
if (phone) await page.click('#buka-daftar');
await page.click('#ubah-urai');
await page.waitForTimeout(250);
await shot('mesin');
await page.keyboard.press('Escape');
ok('Escape mengembalikan semua sistem', (await state()).system === null);

// Warna
await page.check('input[name=cat][value=putih]');
ok('ganti warna', (await state()).paint === 'e9e7e1');
await page.focus('#panggung canvas');
const c0 = (await state()).camera;
await page.keyboard.press('ArrowRight');
ok('panah memutar mobil', Math.abs((await state()).camera[0] - c0[0]) > 0.05);
await shot('putih');
const { peak } = await page.evaluate(() => window.__info());
ok('beban gambar di bawah batas', peak.triangles <= 600000 && peak.calls <= 250, `${peak.triangles} segitiga, ${peak.calls} panggilan`);
ok('console bersih', errors.length === 0, errors.join(' | '));
console.log(bad ? `${bad} gagal` : 'semua lolos');
await b.close();
process.exit(bad ? 1 : 0);
