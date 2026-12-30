/** Teks yang dilihat pengunjung. Fungsi adalah pengetahuan umum; setiap fakta khusus GR86 punya sumber. */

export const SOURCES = {
  toyota: { label: 'Siaran pers Toyota Canada, 2021', url: 'https://media.toyota.ca/en/releases/2021/all-new-2022-toyota-gr86-thrills-around-every-corner.html' },
  bumper: { label: 'Diagram bumper depan 2022, Toyota Parts Deal', url: 'https://www.toyotapartsdeal.com/parts-list/2022-toyota-gr86/body/front_bumper_bumper_stay.html' },
  lampu: { label: 'Diagram lampu depan 2022, Toyota Parts Deal', url: 'https://www.toyotapartsdeal.com/parts-list/2022-toyota-gr86/electrical/headlamp.html' },
} as const;
export type SourceId = keyof typeof SOURCES;

export interface Entry {
  name: string;
  use: string;
  fact?: { text: string; source: SourceId };
  /** Nomor part asli. Kalau kanan dan kiri berbeda, tulis per sisi. */
  oem?: { number: string | { kanan: string; kiri: string }; scope: string; source: SourceId };
}

const T = (text: string) => ({ text, source: 'toyota' as const });

export const ENTRIES: Record<string, Entry> = {
  // Bodi
  kap: { name: 'Kap mesin', use: 'Menutup ruang mesin dan mengarahkan udara ke kaca depan.', fact: T('Dibuat dari aluminium, dengan rangka dalam diagonal agar lebih stabil.') },
  atap: { name: 'Atap', use: 'Menutup kabin dan ikut menahan puntiran bodi. Sirip kecil di belakangnya adalah antena.', fact: T('Panel atapnya aluminium untuk mengurangi bobot.') },
  bagasi: { name: 'Tutup bagasi', use: 'Menutup ruang barang. Ujungnya yang terangkat membantu udara lepas dari bodi.', fact: T('Dudukan pelat nomor dipindah ke bumper belakang supaya bukaan bagasi lebih sederhana.') },
  'bumper-depan': { name: 'Bumper depan', use: 'Menyerap benturan ringan dan membagi aliran udara ke radiator, rem, dan sisi bodi.', oem: { number: 'SU003-09195', scope: 'Untuk penutup bumper depan.', source: 'bumper' } },
  'bumper-belakang': { name: 'Bumper belakang', use: 'Melindungi bagian belakang dari benturan ringan dan menjadi dudukan pelat nomor.' },
  diffuser: { name: 'Diffuser', use: 'Merapikan udara yang keluar dari kolong mobil.', fact: T('Bagian bawah bumper belakang diberi sirip aerodinamika untuk menambah stabilitas.') },
  cowl: { name: 'Penutup cowl', use: 'Menutup celah antara kap dan kaca, tempat air hujan dialirkan keluar.' },
  'fender-depan': { name: 'Fender depan', use: 'Menutup roda depan dan menahan cipratan air serta kerikil.', fact: T('Fendernya aluminium. Lubang di belakang roda membuang udara dari lengkung roda.') },
  pintu: { name: 'Pintu', use: 'Akses ke kabin, sekaligus pelindung samping untuk penumpang.' },
  'panel-belakang': { name: 'Panel samping belakang', use: 'Kulit bodi dari pilar pintu sampai lampu belakang, termasuk lengkung roda.' },
  sill: { name: 'Side skirt', use: 'Menahan udara dari samping agar tidak masuk ke kolong mobil.' },
  'kaca-depan': { name: 'Kaca depan', use: 'Melindungi dari angin dan ikut menambah kekakuan kabin karena direkatkan ke rangka.' },
  'kaca-belakang': { name: 'Kaca belakang', use: 'Memberi pandangan ke belakang lewat spion tengah.' },
  'kaca-pintu': { name: 'Kaca pintu', use: 'Kaca samping yang bisa diturunkan ke dalam pintu.' },
  'kaca-samping': { name: 'Kaca samping belakang', use: 'Kaca mati di belakang pintu yang mengurangi titik buta.' },
  grille: { name: 'Grille', use: 'Meneruskan udara ke radiator dan menahan kotoran besar.', oem: { number: 'SU003-09258', scope: 'Untuk grille bawah.', source: 'bumper' } },
  'lampu-depan': { name: 'Lampu depan', use: 'Menerangi jalan. Garis terang di dalamnya adalah lampu siang hari.', oem: { number: { kanan: 'SU003-10114', kiri: 'SU003-10115' }, scope: 'Untuk kode varian HIGH dan HIGH2. Varian BASE memakai lampu lain.', source: 'lampu' } },
  'lampu-belakang': { name: 'Lampu belakang', use: 'Menandai posisi mobil, pengereman, dan arah belok bagi pengendara di belakang.', fact: T('Bentuknya melingkari dek belakang dan menyatu dengan lis di sepanjang garis bagasi.') },
  spion: { name: 'Spion', use: 'Memberi pandangan ke samping dan belakang.', fact: T('Rumah spionnya hitam dan sedikit lebih besar daripada generasi sebelumnya.') },
  wiper: { name: 'Wiper', use: 'Menyapu air hujan dan kotoran dari kaca depan.' },
  'ujung-knalpot': { name: 'Ujung knalpot', use: 'Mengarahkan gas buang keluar melewati bumper.' },
  'ruang-roda-depan': { name: 'Pelindung ruang roda depan', use: 'Melapisi lengkung roda agar air dan kerikil tidak mengenai rangka dan mesin.' },
  'ruang-roda-belakang': { name: 'Pelindung ruang roda belakang', use: 'Melapisi lengkung roda agar air dan kerikil tidak mengenai rangka.' },

  // Kaki-kaki
  'ban-depan': { name: 'Ban depan', use: 'Mengarahkan mobil dan menanggung sebagian besar pengereman.', fact: T('Varian Premium memakai Michelin Pilot Sport 4.') },
  'ban-belakang': { name: 'Ban belakang', use: 'Menyalurkan tenaga mesin ke jalan, karena mobil ini berpenggerak roda belakang.', fact: T('Varian Premium memakai Michelin Pilot Sport 4.') },
  velg: { name: 'Velg', use: 'Menghubungkan ban ke hub roda dan memberi ruang bagi rem.', fact: T('Velg 18 inci varian Premium punya 10 palang yang terinspirasi pedang Jepang.') },
  'cakram-depan': { name: 'Cakram rem depan', use: 'Dijepit kampas rem untuk mengubah gerak menjadi panas.', fact: T('Cakram berventilasi 11,6 inci, sekitar 295 mm.') },
  'cakram-belakang': { name: 'Cakram rem belakang', use: 'Dijepit kampas rem dan menjaga mobil tetap stabil saat mengerem.', fact: T('Cakram berventilasi 11,4 inci, sekitar 290 mm.') },
  kaliper: { name: 'Kaliper rem', use: 'Menekan kampas ke cakram dengan tekanan minyak rem.' },
  'strut-depan': { name: 'Strut depan', use: 'Pegas dan peredam dalam satu tiang yang juga menahan posisi roda.', fact: T('Jenis MacPherson, dengan tambahan pegas rebound di generasi ini.') },
  'knuckle-depan': { name: 'Knuckle depan', use: 'Memegang hub roda depan dan berputar saat setir dibelokkan.' },
  'lengan-bawah-depan': { name: 'Lengan bawah depan', use: 'Menahan bagian bawah roda agar bergerak naik turun di jalurnya.' },
  'stabilizer-depan': { name: 'Stabilizer depan', use: 'Batang puntir yang menghubungkan roda kanan dan kiri untuk mengurangi limbung.' },
  'rak-kemudi': { name: 'Rak kemudi', use: 'Mengubah putaran setir menjadi gerakan roda ke kanan dan kiri.', fact: T('Rasio kemudi 13,5 dengan 2,5 putaran dari ujung ke ujung.') },
  'subframe-depan': { name: 'Subframe depan', use: 'Dudukan mesin, lengan suspensi, dan rak kemudi di bawah rangka.' },
  'knuckle-belakang': { name: 'Knuckle belakang', use: 'Memegang hub roda belakang dan menjadi titik temu semua lengan suspensi.' },
  'lengan-atas-belakang': { name: 'Lengan atas belakang', use: 'Mengatur kemiringan roda belakang saat suspensi bergerak.', fact: T('Suspensi belakangnya jenis double wishbone.') },
  'lengan-bawah-belakang': { name: 'Lengan bawah belakang', use: 'Menahan bagian bawah roda belakang dan menerima dorongan saat berakselerasi.' },
  'peredam-belakang': { name: 'Peredam dan pegas belakang', use: 'Menahan bobot belakang dan meredam ayunan setelah melewati gundukan.', fact: T('Memakai pegas yang lebih kaku dengan setelan sport.') },
  'stabilizer-belakang': { name: 'Stabilizer belakang', use: 'Mengurangi limbung bagian belakang saat menikung.', fact: T('Dipasang langsung ke subframe untuk menambah stabilitas.') },
  'subframe-belakang': { name: 'Subframe belakang', use: 'Dudukan diferensial dan semua lengan suspensi belakang.' },

  // Mesin dan penggerak
  'blok-mesin': { name: 'Blok mesin', use: 'Rumah poros engkol dan empat silinder yang rebah berhadapan, dua di setiap sisi.', fact: T('Mesin boxer 2.387 cc dengan diameter silinder 94 mm dan rasio kompresi 12,5:1.') },
  'kepala-silinder': { name: 'Kepala silinder', use: 'Menutup silinder dan memuat klep, noken as, busi, serta injektor.', fact: T('Sistem D-4S menggabungkan injeksi langsung dan injeksi lewat saluran masuk.') },
  'tutup-rantai': { name: 'Tutup rantai mesin', use: 'Melindungi rantai yang menyelaraskan poros engkol dengan noken as.' },
  'karter-oli': { name: 'Karter oli', use: 'Menampung oli mesin sebelum dipompa kembali ke atas.' },
  intake: { name: 'Intake manifold', use: 'Membagi udara dari throttle ke keempat silinder.', fact: T('Diameter dan panjang salurannya disetel untuk torsi yang merata.') },
  'filter-udara': { name: 'Filter udara', use: 'Menyaring debu sebelum udara masuk ke mesin.' },
  'sabuk-puli': { name: 'Sabuk dan puli', use: 'Memakai putaran mesin untuk menggerakkan alternator dan kompresor AC.' },
  alternator: { name: 'Alternator', use: 'Menghasilkan listrik dan mengisi aki selama mesin hidup.' },
  'kompresor-ac': { name: 'Kompresor AC', use: 'Memampatkan refrigeran untuk mendinginkan kabin.' },
  radiator: { name: 'Radiator', use: 'Membuang panas dari cairan pendingin ke udara.' },
  'kipas-radiator': { name: 'Kipas radiator', use: 'Menarik udara lewat radiator saat mobil pelan atau berhenti.', fact: T('Motor kipasnya berdaya 200 W.') },
  'selang-pendingin': { name: 'Selang pendingin', use: 'Mengalirkan cairan pendingin antara mesin dan radiator.' },
  aki: { name: 'Aki', use: 'Menyalakan mesin dan memberi listrik saat mesin mati.' },
  transmisi: { name: 'Transmisi manual', use: 'Memilih perbandingan gigi antara mesin dan roda.', fact: T('Enam percepatan, dengan sinkronizer karbon untuk masuk ke gigi 4.') },
  'poros-kopel': { name: 'Poros kopel', use: 'Meneruskan putaran dari transmisi di depan ke diferensial di belakang.' },
  diferensial: { name: 'Diferensial', use: 'Membagi tenaga ke dua roda belakang yang berputar dengan kecepatan berbeda saat menikung.', fact: T('Jenis Torsen limited-slip untuk menambah traksi di tikungan.') },
  'poros-roda-belakang': { name: 'Poros roda belakang', use: 'Meneruskan tenaga dari diferensial ke roda sambil mengikuti gerak suspensi.' },
  header: { name: 'Header dan katalis', use: 'Mengumpulkan gas buang dari empat silinder, lalu membersihkannya di katalis.' },
  knalpot: { name: 'Pipa knalpot dan peredam', use: 'Membawa gas buang ke belakang dan meredam suaranya.', fact: T('Pipa tengahnya berkapasitas 5,6 liter.') },
  tangki: { name: 'Tangki bahan bakar', use: 'Menyimpan bensin. Letaknya di depan poros belakang, di atas poros kopel.' },

  // Interior
  'jok-depan': { name: 'Jok depan', use: 'Menahan tubuh saat menikung lewat bantalan samping yang tinggi.', fact: T('Varian Premium memakai kulit dan Alcantara berlubang dengan pemanas dua tingkat.') },
  'jok-belakang': { name: 'Jok belakang', use: 'Dua kursi kecil untuk penumpang atau barang tambahan.', fact: T('Susunannya 2+2, dan sandarannya bisa dilipat rata.') },
  dasbor: { name: 'Dasbor', use: 'Memuat instrumen, ventilasi, dan kantong udara penumpang.' },
  instrumen: { name: 'Panel instrumen', use: 'Menampilkan putaran mesin, kecepatan, dan posisi gigi.' },
  'layar-tengah': { name: 'Layar tengah', use: 'Mengatur audio, telepon, dan navigasi.' },
  'panel-ac': { name: 'Panel AC', use: 'Mengatur suhu, arah, dan kekuatan embusan udara.' },
  setir: { name: 'Setir', use: 'Mengarahkan roda depan lewat rak kemudi.', fact: T('Tiga palang dan berlapis kulit. Motor bantu kemudinya menempel di kolom setir.') },
  konsol: { name: 'Konsol tengah', use: 'Menutup terowongan transmisi dan menjadi sandaran lengan.' },
  'tuas-transmisi': { name: 'Tuas transmisi', use: 'Memindahkan gigi transmisi manual.' },
  'rem-tangan': { name: 'Rem tangan', use: 'Mengunci roda belakang saat mobil diparkir.' },
  pedal: { name: 'Pedal', use: 'Dari kiri: pijakan kaki, kopling, rem, dan gas.' },
  'panel-pintu': { name: 'Panel pintu', use: 'Melapisi sisi dalam pintu, dengan pegangan, sandaran lengan, dan speaker.' },

  // Rangka
  lantai: { name: 'Lantai', use: 'Dasar kabin dan bagasi. Terowongan di tengahnya memberi ruang untuk transmisi dan kopel.' },
  karpet: { name: 'Karpet', use: 'Meredam suara dan panas dari kolong mobil.' },
  'ambang-samping': { name: 'Ambang samping', use: 'Balok di bawah pintu yang menahan bodi agar tidak melentur.' },
  'dinding-mesin': { name: 'Dinding mesin', use: 'Memisahkan kabin dari panas, suara, dan api di ruang mesin.' },
  'rel-depan': { name: 'Rel depan', use: 'Menahan mesin dan melipat bertahap untuk menyerap benturan dari depan.', fact: T('Ada palang diagonal di sambungan antara suspensi depan dan rangka.') },
  'menara-strut': { name: 'Menara strut', use: 'Dudukan ujung atas strut yang menerima beban dari roda depan.' },
  'palang-tumbukan': { name: 'Palang tumbukan depan', use: 'Menyebarkan gaya benturan ke kedua rel depan.', oem: { number: 'SU003-01508', scope: 'Untuk penguat bumper depan.', source: 'bumper' } },
  'rangka-atap': { name: 'Rangka atap dan pilar', use: 'Membingkai kabin dan melindungi penumpang saat mobil terguling.' },
  'palang-atap': { name: 'Palang atap', use: 'Menyangga panel atap dan menjaga jarak kedua pilar.' },
  'rak-belakang': { name: 'Rak belakang', use: 'Memisahkan kabin dari bagasi, di bawah kaca belakang.' },
  'rel-belakang': { name: 'Rel belakang', use: 'Dudukan subframe belakang dan lantai bagasi.', fact: T('Bagian belakang memakai struktur cincin penuh yang mengikat rangka atas dan bawah.') },
  'palang-belakang': { name: 'Palang tumbukan belakang', use: 'Menyebarkan gaya benturan dari belakang ke kedua rel.' },
};

export type Side = 'kanan' | 'kiri';
export interface PartInfo extends Omit<Entry, 'oem'> { base: string; side?: Side; label: string; oem?: { number: string; scope: string; source: SourceId } }

export function partInfo(id: string): PartInfo {
  const side = /-(kanan|kiri)$/.exec(id)?.[1] as Side | undefined;
  const base = side ? id.slice(0, -side.length - 1) : id;
  // Velg dan kaliper memakai teks yang sama di depan dan belakang.
  const axle = /^(velg|kaliper)-(depan|belakang)$/.exec(base);
  const e = ENTRIES[base] ?? (axle && ENTRIES[axle[1]]);
  if (!e) throw new Error(`Data part belum ada: ${id}`);
  const name = axle ? `${e.name} ${axle[2]}` : e.name;
  const n = e.oem?.number;
  return { ...e, name, base, side, label: side ? `${name} ${side}` : name, oem: e.oem && { number: typeof n === 'string' ? n : n![side ?? 'kanan'], scope: e.oem.scope, source: e.oem.source } };
}
