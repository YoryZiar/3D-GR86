# GR86, dibongkar di touge

Website 3D Toyota GR86 yang bisa diputar, diurai, dan dipelajari part demi part. Mobilnya terparkir di tepi jalan pegunungan saat senja.

Semua geometri dan tekstur dibuat dari kode dengan three.js. Tidak ada model, foto, atau file HDR yang diunduh.

![GR86 utuh di jalan pegunungan saat senja, dengan daftar part di sisi kiri](docs/utuh.png)

![GR86 dalam keadaan terurai penuh](docs/terurai.png)

## Yang bisa dilakukan

- Memutar mobil dan memperbesarnya.
- Mengurai mobil dari 0 sampai 100% dengan slider atau tombol **Urai**.
- Menampilkan satu sistem saja: bodi, kaki-kaki, mesin dan penggerak, interior, atau rangka.
- Memilih salah satu dari 122 part, di mobil atau di daftar, untuk membaca fungsinya. Fakta khusus GR86 dan nomor part asli muncul kalau ada sumbernya, lengkap dengan tautan.
- Mengganti warna bodi: merah, putih, atau abu-abu.

| Tombol | Fungsi |
|---|---|
| Tab | Pindah antara mobil, penyaring sistem, daftar part, dan kendali |
| Panah kiri, kanan, atas, bawah | Memutar mobil saat mobil mendapat fokus |
| `+` dan `-` | Memperbesar dan memperkecil |
| Panah atas dan bawah, Home, End | Berpindah di dalam daftar part |
| Enter | Memilih part |
| Escape | Menutup keterangan, lalu kembali ke semua sistem |

## Menjalankan

Butuh Node.js 22.12 atau lebih baru di seri 22, atau Node.js 24, serta pnpm. Browsernya harus mendukung WebGL 2.

```bash
pnpm install
pnpm dev
```

Buka alamat yang ditampilkan Vite, biasanya `http://localhost:5173`.

Untuk build produksi, hasilnya ada di folder `dist`:

```bash
pnpm build
pnpm preview
```

## Pengujian

Uji geometri, data part, dan anggaran segitiga:

```bash
pnpm test
```

Uji browser membutuhkan Chromium dan server di port 5186. Pasang Chromium dari Playwright sekali saja, lalu nyalakan servernya:

```bash
pnpm exec playwright-core install chromium
pnpm dev --port 5186 --strictPort
```

Skrip mencari Chromium milik Playwright secara otomatis. Untuk memakai Chrome atau Chromium lain, isi `CHROMIUM_PATH` dengan lokasi programnya.

Lalu di terminal lain:

| Perintah | Yang diuji |
|---|---|
| `node tests/ui.mjs lebar` | Semua interaksi di 1440 px |
| `node tests/ui.mjs ponsel` | Semua interaksi di 390 px |
| `node tests/ui.mjs tanpa-webgl` | Pesan saat WebGL tidak tersedia |
| `node tests/akses.mjs` | Keyboard, sasaran sentuh, layar pendek, dan tampilan 3D yang terputus |
| `node tests/angles.mjs lebar` | Lembar gambar dari enam sudut, utuh dan terurai |

Jalankan satu per satu, karena masing-masing merender 3D dengan prosesor. Tangkapan layarnya masuk ke `.shots`.

## Struktur

| Lokasi | Isi |
|---|---|
| `src/car` | Bentuk setiap part, ukuran mobil di `spec.ts`, dan arah urai di `registry.ts` |
| `src/geometry` | Permukaan bodi, bentuk dasar, dan penyederhana segitiga |
| `src/materials` | Cat, karet, logam, kaca, dan tekstur |
| `src/scene` | Jalan, langit, cahaya, kamera, dan pemilihan part |
| `src/data/parts.ts` | Nama, fungsi, fakta, dan sumber setiap part |
| `src/ui` | Daftar part, keterangan, dan kendali |
| `ASSETS.md` | Riset ukuran, nomor part, dan model pihak ketiga. Model di sana hanya dicatat, tidak dipakai |
| `anti-slop` | Audit desain dan laporan perbaikannya |

## Batasan

- Model ini interpretasi, bukan replika teknis. Tata letak mesin dan rangka mengikuti susunan yang umum, bukan data pabrik.
- Fakta GR86 berasal dari siaran pers pasar Kanada tahun 2021, sedangkan model ini bersetir kanan. Perlengkapan di pasar lain bisa berbeda.
- Belum diuji di ponsel sungguhan.

## Lisensi dan merek

Proyek penggemar, tidak berafiliasi dengan Toyota. Nama Toyota dan GR86 adalah merek milik Toyota.

Repositori ini belum memiliki lisensi. Pustaka three.js berlisensi MIT, dan font Overpass berlisensi SIL Open Font License 1.1.
