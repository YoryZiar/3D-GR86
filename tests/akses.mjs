// Uji akses dan tata letak: node tests/akses.mjs. Butuh server di port 5186.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
mkdirSync('.shots', { recursive: true });
const b = await chromium.launch({ executablePath: `${homedir()}/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(pass ? 'LOLOS' : 'GAGAL', name, more); };
const open = async (options) => {
  const p = await b.newPage({ reducedMotion: 'reduce', ...options });
  p.on('pageerror', (e) => ok('tanpa error', false, e.message));
  await p.goto('http://localhost:5186/', { waitUntil: 'commit' });
  await p.waitForSelector('body.siap', { timeout: 45000 });
  return p;
};

// Tablet mendatar dengan layar sentuh
let p = await open({ viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true });
const low = await p.evaluate(() => [...document.querySelectorAll('#sistem label, #daftar button')].filter((e) => e.getBoundingClientRect().height < 44).length);
ok('sasaran sentuh minimal 44 px', low === 0 && (await p.evaluate(() => matchMedia('(pointer: coarse)').matches)), `${low} terlalu pendek`);
await p.screenshot({ path: '.shots/akses-tablet.png' });
await p.close();

p = await open({ viewport: { width: 1440, height: 810 } });
// Keyboard: canvas, penyaring, satu part, slider
const at = () => p.evaluate(() => document.activeElement.id || document.activeElement.name || document.activeElement.textContent);
const stops = [];
for (let i = 0; i < 12 && stops.at(-1) !== 'urai'; i++) { await p.keyboard.press('Tab'); stops.push(await at()); }
ok('slider tercapai dalam sedikit Tab', stops.at(-1) === 'urai' && stops.length <= 5, stops.join(' > '));
await p.keyboard.press('Shift+Tab');
const seen = new Set([await at()]);
for (let i = 0; i < 130; i++) { await p.keyboard.press('ArrowDown'); seen.add(await at()); }
ok('panah menjangkau semua part', seen.size === 122, `${seen.size}`);
await p.keyboard.press('Home');
ok('Home ke part pertama', (await at()) === 'Kap mesin');
await p.check('input[name=sistem][value=rangka]');
await p.keyboard.press('Tab');
ok('daftar tersaring tetap bisa dicapai', (await at()) === 'Lantai', await at());
await p.check('input[name=sistem][value=""]');
const heads = await p.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4')].map((e) => +e.tagName[1]));
ok('tingkat judul tidak melompat', heads.every((h, i) => !i || h - heads[i - 1] <= 1));
await p.hover('#sistem label:nth-of-type(3)');
await p.screenshot({ path: '.shots/akses-hover.png' });
ok('hover penyaring terlihat', (await p.evaluate(() => getComputedStyle(document.querySelector('#sistem label:hover')).boxShadow)) !== 'none');
await p.mouse.down();
ok('tekan penyaring berubah', (await p.evaluate(() => getComputedStyle(document.querySelector('#sistem label:active')).backgroundColor)) === 'rgb(188, 176, 196)');
await p.mouse.up();

// Layar pendek: part terakhir bisa digulir ke layar dan laci cukup tinggi
for (const [width, height] of [[320, 568], [720, 405], [844, 390], [390, 844], [1024, 600]]) {
  await p.setViewportSize({ width, height });
  if (width < 900) await p.click('#buka-daftar');
  await p.screenshot({ path: `.shots/akses-${width}.png` });
  const r = await p.evaluate(() => {
    const box = (e) => e.getBoundingClientRect();
    const view = box(document.getElementById('laci'));
    const last = [...document.querySelectorAll('#daftar button')].filter((e) => e.checkVisibility()).at(-1);
    last.scrollIntoView({ block: 'center' });
    const l = box(last);
    const rows = [...document.querySelectorAll('#daftar button')].filter((e) => box(e).top >= view.top && box(e).bottom <= view.bottom && e.checkVisibility()).length;
    return { rows, inside: l.top >= view.top && l.bottom <= view.bottom, wide: document.documentElement.scrollWidth - innerWidth, resmi: document.getElementById('tidak-resmi').checkVisibility() };
  });
  ok(`daftar terpakai di ${width}x${height}`, r.rows >= 3 && r.inside && r.wide <= 0, `${r.rows} baris terlihat`);
  ok('  pernyataan tidak resmi terlihat', width >= 900 || r.resmi);
  if (width < 900) { await p.screenshot({ path: `.shots/akses-${width}-gulir.png` }); await p.click('#buka-daftar'); await p.screenshot({ path: `.shots/akses-${width}-tutup.png` }); }
}

// Tampilan 3D terputus
await p.setViewportSize({ width: 390, height: 844 });
await p.evaluate(() => document.querySelector('#panggung canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
await p.waitForSelector('#status.gagal');
ok('pesan saat 3D terputus', (await p.textContent('#status')).includes('terputus') && (await at()) === 'Muat ulang' && (await p.locator('[inert]').count()) === 3);
await p.screenshot({ path: '.shots/akses-terputus.png' });
await Promise.all([p.waitForNavigation({ waitUntil: 'commit' }), p.keyboard.press('Enter')]);
await p.waitForSelector('body.siap', { timeout: 45000 });
ok('muat ulang memulihkan halaman', !(await p.$('#status')));
console.log(bad ? `${bad} gagal` : 'semua lolos');
await b.close();
process.exit(bad ? 1 : 0);
