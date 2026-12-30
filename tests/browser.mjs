// Membuka Chromium untuk uji browser. Urutannya: CHROMIUM_PATH, versi yang cocok dengan playwright-core, lalu versi Playwright lain yang sudah terpasang.
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join, relative, sep } from 'node:path';

export function findChromium() {
  const custom = process.env.CHROMIUM_PATH;
  if (custom) {
    if (existsSync(custom)) return custom;
    throw new Error(`CHROMIUM_PATH tidak ditemukan: ${custom}`);
  }
  const wanted = chromium.executablePath();
  if (existsSync(wanted)) return wanted;
  // Bentuk jalurnya <cache>/chromium-<versi>/<folder>/<program>, jadi versi lain ada di folder sebelahnya.
  let build = wanted;
  while (!/^chromium-\d+$/.test(basename(build)) && dirname(build) !== build) build = dirname(build);
  const cache = dirname(build);
  const inside = relative(build, wanted).split(sep);
  const others = existsSync(cache) ? readdirSync(cache).filter((n) => /^chromium-\d+$/.test(n)) : [];
  const found = others.sort((a, b) => Number(b.slice(9)) - Number(a.slice(9))).map((n) => join(cache, n, ...inside)).find((p) => existsSync(p));
  if (found) return found;
  throw new Error('Chromium tidak ditemukan. Jalankan: pnpm exec playwright-core install chromium\nAtau isi CHROMIUM_PATH dengan lokasi Chrome atau Chromium Anda.');
}

/** WebGL dirender dengan prosesor, supaya hasilnya sama di komputer tanpa GPU. */
export function launch() {
  let executablePath;
  try { executablePath = findChromium(); } catch (e) { console.error(e.message); process.exit(1); }
  return chromium.launch({ executablePath, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
}
