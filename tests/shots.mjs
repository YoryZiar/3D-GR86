// Tangkapan layar dari beberapa sudut: node tests/shots.mjs [nama ...]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
const VIEWS = {
  utama: [[5.3, 1.25, 4.3], [0, 0.62, 0], 32], lembah: [[-5.5, 1.5, 5.2], [0, 0.6, 0], 34], tebing: [[4.6, 1.6, -5.2], [0, 0.6, 0], 36], dari_belakang: [[-6.8, 1.4, 1.6], [0, 0.7, 0], 34], luas: [[14, 5, 13], [-4, 1, 0], 50],
  depan34: [[5.2, 1.3, 4.1], [0, 0.55, 0], 23], belakang34: [[-5.2, 1.7, 4.1], [0, 0.55, 0], 23], samping: [[0, 0.7, 24], [0, 0.66, 0], 6], depan: [[24, 0.7, 0], [0, 0.66, 0], 6],
  belakang: [[-24, 0.7, 0], [0, 0.66, 0], 5], atas: [[0, 24, 0.01], [0, 0, 0], 6], hidung: [[4.2, 1.1, 2.2], [1.6, 0.55, 0.35]], buntut: [[-4.2, 1.1, 1.9], [-1.7, 0.65, 0.3]],
  kakiDepan: [[3.2, 1.15, 2.1], [1.2, 0.42, 0.1], 26, ['kaki']], kakiBelakang: [[-3.3, 1.2, 2.1], [-1.25, 0.42, 0.1], 26, ['kaki']],
  mesin: [[3.4, 1.5, 1.9], [1.2, 0.47, 0], 24, ['mesin']], penggerak: [[-1.2, 2.6, 5.2], [-0.1, 0.35, 0], 28, ['mesin']],
  interior: [[-1.9, 2.1, 2.6], [-0.1, 0.55, 0], 26, ['interior']], kokpit: [[-0.44, 1.1, 0.33], [0.4, 0.74, 0.14], 68, ['interior']],
  rangka: [[4.6, 2.4, 4.4], [0, 0.55, 0], 25, ['rangka']], dalam: [[4.4, 2.3, 4.2], [0, 0.5, 0], 25, ['kaki', 'mesin', 'interior', 'rangka']],
  pengemudi: [[-0.44, 1.1, 0.33], [1.2, 0.9, 0.1], 62], potret: [[7.6, 1.6, 6.2], [0, 0.62, 0], 40],
  bawah: [[0.01, -8, 0], [0, 0, 0], 32],
};
const want = process.argv.slice(2);
mkdirSync('.shots', { recursive: true });
const b = await chromium.launch({ executablePath: `${homedir()}/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome`, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await b.newPage({ viewport: { width: 1200, height: 675 } });
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && console.log(m.type(), m.text().slice(0, 400)));
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
const t0 = Date.now();
await page.goto('http://localhost:5186/', { waitUntil: 'commit' });
await page.waitForFunction(() => window.__look, null, { timeout: 45000 });
console.log('siap dalam', Date.now() - t0, 'ms');
for (const [n, v] of Object.entries(VIEWS)) {
  if (want.length && !want.includes(n)) continue;
  await page.evaluate((a) => { window.__show(a[3]); window.__look(a[0], a[1], a[2]); }, v);
  if (n === 'potret') await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `.shots/${n}.png` });
}
console.log(JSON.stringify(await page.evaluate(() => window.__info())));
await b.close();
