import type { System } from '../car';
import { SYSTEMS } from '../car/registry';
import { partInfo, SOURCES } from '../data/parts';
import type { Paint } from '../materials';
import type { Viewer } from '../scene/viewer';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: object = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids);
  return e;
};

export function startPanel(viewer: Viewer) {
  const narrow = matchMedia('(max-width: 899px)');
  const drawer = $('laci');
  const opener = $<HTMLButtonElement>('buka-daftar');
  const list = $('daftar');
  const detail = $('detail');
  const slider = $<HTMLInputElement>('urai');
  const level = $<HTMLOutputElement>('urai-nilai');
  const hint = $('petunjuk');
  let selected: string | null = null;
  let system: System | null = null;

  // Penyaring sistem
  const filters = $('sistem');
  const count = (s: System | null) => viewer.parts.filter((p) => !s || p.system === s).length;
  for (const { id, name } of [{ id: '', name: 'Semua sistem' }, ...SYSTEMS]) {
    const input = el('input', { type: 'radio', name: 'sistem', value: id, checked: !id });
    input.addEventListener('change', () => setSystem((id || null) as System | null));
    filters.append(el('label', {}, input, el('span', { className: 'nama', textContent: name }), el('span', { className: 'jumlah', textContent: String(count((id || null) as System | null)) })));
  }

  // Daftar part
  const buttons = new Map<string, HTMLButtonElement>();
  const groups = new Map<System, HTMLElement>();
  for (const s of SYSTEMS) {
    const ul = el('ul');
    for (const p of viewer.parts.filter((x) => x.system === s.id)) {
      const b = el('button', { type: 'button', textContent: partInfo(p.id).label });
      b.addEventListener('click', () => select(selected === p.id ? null : p.id, 'list'));
      buttons.set(p.id, b);
      ul.append(el('li', {}, b));
    }
    const g = el('section', {}, el('h2', { textContent: s.name }), ul);
    groups.set(s.id, g);
    list.append(g);
  }

  // Seluruh daftar adalah satu perhentian Tab. Di dalamnya, panah memindahkan fokus.
  let stop: HTMLButtonElement | null = null;
  const reachable = () => [...buttons.values()].filter((b) => !b.closest('section')!.hidden);
  const setStop = (b: HTMLButtonElement) => { if (stop) stop.tabIndex = -1; stop = b; b.tabIndex = 0; };
  for (const b of buttons.values()) b.tabIndex = -1;
  setStop(reachable()[0]);
  list.addEventListener('focusin', (e) => { if (e.target instanceof HTMLButtonElement) setStop(e.target); });
  list.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const all = reachable();
    const at = all.indexOf(e.target as HTMLButtonElement);
    const to = { ArrowDown: Math.min(at + 1, all.length - 1), ArrowUp: Math.max(at - 1, 0), Home: 0, End: all.length - 1 }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    all[to].focus();
  });

  const inset = () => {
    const open = !detail.hidden;
    viewer.setInset(open && !narrow.matches ? detail.offsetWidth : 0, open && narrow.matches ? detail.offsetHeight : 0);
  };

  function setSystem(next: System | null) {
    system = next;
    for (const [id, g] of groups) g.hidden = !!next && id !== next;
    list.scrollTop = 0;
    if (stop!.closest('section')!.hidden) setStop(reachable()[0]);
    const own = viewer.parts.find((p) => p.id === selected);
    if (own && next && own.system !== next) select(null, 'filter');
    viewer.focus(next);
  }

  function select(id: string | null, from: 'list' | 'scene' | 'filter' | 'close') {
    const old = selected;
    if (old) buttons.get(old)!.removeAttribute('aria-current');
    selected = id;
    detail.hidden = !id;
    if (id) {
      hint.hidden = true;
      fillDetail(id);
      const b = buttons.get(id)!;
      b.setAttribute('aria-current', 'true');
      setStop(b);
      if (from === 'scene') b.scrollIntoView({ block: 'nearest' });
      if (narrow.matches) { setDrawer(false); if (from === 'list') $('detail-nama').focus(); }
    }
    inset();
    viewer.select(id);
    if (!id && from === 'close') {
      // Kembalikan fokus ke tempat asalnya, lalu tampilkan lagi seluruh mobil.
      if (narrow.matches) opener.focus();
      else if (old) buttons.get(old)!.focus({ preventScroll: true });
      viewer.home();
    }
  }

  function fillDetail(id: string) {
    const p = partInfo(id);
    $('detail-sistem').textContent = SYSTEMS.find((s) => s.id === viewer.parts.find((x) => x.id === id)!.system)!.name;
    $('detail-nama').textContent = p.label;
    $('detail-fungsi').textContent = p.use;
    const more = $('detail-fakta');
    more.replaceChildren();
    const link = (key: keyof typeof SOURCES) => el('a', { href: SOURCES[key].url, target: '_blank', rel: 'noreferrer', textContent: SOURCES[key].label });
    if (p.fact) more.append(el('dt', { textContent: 'Di GR86 2022, pasar Kanada' }), el('dd', {}, p.fact.text, el('small', {}, 'Sumber: ', link(p.fact.source))));
    if (p.oem) more.append(el('dt', { textContent: 'Nomor part asli' }), el('dd', {}, el('strong', { textContent: p.oem.number }), el('p', { textContent: p.oem.scope }), el('small', {}, 'Sumber: ', link(p.oem.source))));
    more.hidden = !more.childElementCount;
    detail.scrollTop = 0;
  }
  $('detail-tutup').addEventListener('click', () => select(null, 'close'));

  // Laci daftar di layar sempit
  const setDrawer = (open: boolean) => {
    drawer.classList.toggle('terbuka', open);
    opener.setAttribute('aria-expanded', String(open));
    opener.textContent = open ? 'Tutup daftar' : 'Daftar part';
  };
  opener.addEventListener('click', () => {
    const open = !drawer.classList.contains('terbuka');
    if (open && selected) select(null, 'filter');
    setDrawer(open);
    if (open) filters.querySelector<HTMLInputElement>('input:checked')!.focus();
  });
  narrow.addEventListener('change', () => { setDrawer(false); inset(); });

  // Tingkat urai
  const showLevel = (e: number) => {
    const n = Math.round(e * 100);
    level.textContent = `${n}%`;
    slider.setAttribute('aria-valuetext', n === 0 ? 'Utuh' : n === 100 ? 'Terurai penuh' : `Terurai ${n} persen`);
    toggle.textContent = n < 50 ? 'Urai' : 'Rakit';
  };
  const toggle = $<HTMLButtonElement>('ubah-urai');
  slider.addEventListener('input', () => { const e = slider.valueAsNumber / 100; viewer.setExplode(e); showLevel(e); });
  toggle.addEventListener('click', () => viewer.animateExplode(slider.valueAsNumber < 50 ? 1 : 0, (e) => { slider.value = String(Math.round(e * 100)); showLevel(e); }));
  slider.value = '0';
  showLevel(0);

  for (const i of document.querySelectorAll<HTMLInputElement>('input[name=cat]')) {
    i.checked = i.value === 'merah';
    i.addEventListener('change', () => viewer.setPaint(i.value as Paint));
  }

  // Petunjuk: setelah mobil diputar tinggal ajakan memilih part, dan hilang begitu ada part yang dipilih.
  const touch = matchMedia('(pointer: coarse)').matches;
  const tap = touch ? 'Ketuk part untuk melihat fungsinya' : 'Klik part untuk melihat fungsinya';
  hint.textContent = `${touch ? 'Geser' : 'Seret'} untuk memutar mobil. ${tap}.`;
  hint.hidden = false;
  const canvas = document.querySelector<HTMLCanvasElement>('#panggung canvas')!;
  const turned = () => { hint.textContent = `${tap}.`; };
  let from: PointerEvent | null = null;
  canvas.addEventListener('pointerdown', (e) => { from = e; });
  canvas.addEventListener('pointermove', (e) => { if (from && e.buttons && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 6) turned(); });
  canvas.addEventListener('keydown', (e) => { if (e.key.startsWith('Arrow')) turned(); });

  viewer.onPick((id) => {
    if (drawer.classList.contains('terbuka')) { setDrawer(false); return; }
    if (id) select(id === selected ? null : id, 'scene');
    else if (selected) select(null, 'filter');
  });

  // Escape menutup satu lapis setiap kali: detail, laci, lalu pilihan sistem.
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (selected) select(null, 'close');
    else if (drawer.classList.contains('terbuka')) { setDrawer(false); opener.focus(); }
    else if (system) {
      filters.querySelector<HTMLInputElement>('input[value=""]')!.checked = true;
      setSystem(null);
    }
  });
}
