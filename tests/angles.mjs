// Enam sudut, utuh dan terurai, disusun menjadi satu lembar: node tests/angles.mjs [lebar|ponsel]. Butuh server di port 5186.
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
const phone = process.argv[2] === 'ponsel';
const size = phone ? { width: 390, height: 844 } : { width: 1440, height: 810 };
const ANGLES = { depan34: [5.3, 1.6, 4.3], samping: [0.4, 1.3, 7], belakang34: [-5.4, 1.8, 4], belakang: [-7, 1.5, 0.3], kiri: [4.4, 2.2, -5.4], atas: [2.5, 6.5, 2.5] };
mkdirSync('.shots', { recursive: true });
const b = await chromium.launch({ executablePath: `${homedir()}/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: size, reducedMotion: 'reduce', hasTouch: phone });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:5186/', { waitUntil: 'commit' });
await page.waitForSelector('body.siap', { timeout: 45000 });
const shots = [];
for (const open of [false, true]) {
  if (open) await page.click('#ubah-urai');
  for (const a of Object.values(ANGLES)) {
    const k = (phone ? 2 : 1.12) * (open ? 1.35 : 1);
    await page.evaluate(([p, y, fov]) => window.__look(p, [0, y, 0], fov), [a.map((v, i) => (i === 1 ? v : v * k)), open ? 0.9 : 0.6, phone ? 40 : 32]);
    shots.push((await page.locator('#panggung').screenshot({ type: 'jpeg', quality: 85 })).toString('base64'));
  }
}
const { peak } = await page.evaluate(() => window.__info());
console.log('beban puncak', JSON.stringify(peak), 'error', errors.length, errors.join(' | '));
await page.close();
const sheet = await b.newPage({ viewport: { width: phone ? 1260 : 1500, height: 100 } });
await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${phone ? 6 : 3},1fr);gap:4px;background:#fff">${shots.map((s) => `<img style="width:100%" src="data:image/jpeg;base64,${s}">`).join('')}`);
await sheet.screenshot({ path: `.shots/sudut-${phone ? 'ponsel' : 'lebar'}.png`, fullPage: true });
await b.close();
process.exit(errors.length || peak.triangles > 600000 || peak.calls > 250 ? 1 : 0);
