import '@fontsource-variable/overpass/wght.css';
import './style.css';

const status = document.getElementById('status')!;
const text = document.getElementById('status-teks')!;

function fail(title: string, hint: string) {
  status.classList.add('gagal');
  status.setAttribute('role', 'alert');
  text.replaceChildren(Object.assign(document.createElement('strong'), { textContent: title }), hint);
}

/** GPU bisa memutus tampilan 3D kapan saja, misalnya saat memori penuh atau driver dimuat ulang. */
function lost() {
  document.body.classList.remove('siap');
  document.getElementById('laci')!.classList.remove('terbuka');
  document.getElementById('detail')!.hidden = true;
  for (const id of ['laci', 'kendali', 'buka-daftar']) document.getElementById(id)!.setAttribute('inert', '');
  const again = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Muat ulang' });
  again.addEventListener('click', () => location.reload());
  document.getElementById('panggung')!.append(status);
  fail('Tampilan 3D terputus.', 'Browser menghentikan akses ke kartu grafis. Muat ulang halaman untuk melanjutkan.');
  status.append(again);
  again.focus();
}

async function start() {
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) {
    fail('Browser ini tidak bisa menampilkan 3D.', 'WebGL 2 tidak tersedia. Aktifkan akselerasi perangkat keras di setelan browser, atau buka halaman ini di versi terbaru Chrome, Firefox, Edge, atau Safari.');
    return;
  }
  probe.getExtension('WEBGL_lose_context')?.loseContext();
  try {
    const [{ createViewer }, { startPanel }] = await Promise.all([import('./scene/viewer'), import('./ui/panel')]);
    const viewer = await createViewer(document.getElementById('panggung')!, (t) => { text.textContent = t; });
    startPanel(viewer);
    document.body.classList.add('siap');
    status.remove();
    document.querySelector('#panggung canvas')!.addEventListener('webglcontextlost', lost);
    for (const e of document.querySelectorAll('[inert]')) e.removeAttribute('inert');
  } catch (e) {
    console.error(e);
    fail('Mobil gagal dimuat.', 'Muat ulang halaman. Kalau masih gagal, tutup tab lain yang berat lalu coba lagi.');
  }
}
void start();
