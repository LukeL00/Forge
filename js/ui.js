// Shared UI helpers: escaping, formatting, icons, toasts and bottom sheets.
import { TYPE_META, fmtTime, parseISO, iso, addDays } from './engine.js';
import { dressSheet } from './motion.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

let unitsRef = () => 'kg';
export const setUnitsSource = f => { unitsRef = f; };
export const U = () => unitsRef();
export const LB = 2.20462;
export const wNum = kg => U() === 'lb' ? kg * LB : kg;
export const fromUnit = v => U() === 'lb' ? v / LB : v;
export const wt = (kg, dp) => {
  if (kg == null) return '–';
  const v = wNum(kg), d = dp ?? (U() === 'lb' ? 0 : (Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1));
  return `${(+v.toFixed(d)).toLocaleString(undefined, { maximumFractionDigits: d })} ${U()}`;
};
export const bigNum = v => v >= 10000 ? `${(v / 1000).toFixed(1)}k` : Math.round(v).toLocaleString();
export const vol = kg => `${bigNum(wNum(kg))} ${U()}`;
export { fmtTime };
export const dur = min => min >= 60 ? `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min` : `${Math.round(min)} min`;

export const todayISO = () => iso(new Date());
export function niceDate(s, opts = {}) {
  const d = typeof s === 'string' ? parseISO(s.slice(0, 10)) : s;
  const t = todayISO();
  const k = iso(d);
  if (!opts.full) {
    if (k === t) return 'Today';
    if (k === iso(addDays(new Date(), 1))) return 'Tomorrow';
    if (k === iso(addDays(new Date(), -1))) return 'Yesterday';
  }
  return d.toLocaleDateString('en-GB', { weekday: opts.noDay ? undefined : 'short', day: 'numeric', month: 'short', year: opts.year ? 'numeric' : undefined });
}

export const icon = (name, size = 22) => {
  const p = {
    home: '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    plan: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    explore: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
    progress: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor" stroke="none"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" stroke="none"/>',
    back: '<path d="M15 5 8 12l7 7"/>',
    chev: '<path d="m9 5 7 7-7 7"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
    coach: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 10h.01M12 10h.01M16 10h.01" stroke-width="3"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    fire: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1.5 1 2 2 2 3 1-2 1-4 1-6z"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    gps: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
    watch: '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 6V2h6v4M9 18v4h6v-4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    send: '<path d="M4 12 20 4l-5 16-3-7z"/>',
    filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
    dumbbell: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
    swap: '<path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2"/>',
  }[name] || '';
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
};

export function typeChip(type) {
  const m = TYPE_META[type] || TYPE_META.custom;
  return `<span class="chip" style="--c:${m.color}"><i></i>${esc(m.label)}</span>`;
}

export function workoutRow(w, { showDate = true } = {}) {
  const m = TYPE_META[w.type] || TYPE_META.custom;
  const done = w.status === 'done', skipped = w.status === 'skipped';
  const n = w.exercises?.length || 0;
  return `<a class="wrow ${done ? 'done' : ''} ${skipped ? 'skipped' : ''}" href="#/workout/${w.id}">
    <span class="wbar" style="background:${m.color}"></span>
    <div class="wbody">
      ${showDate ? `<div class="wdate">${esc(niceDate(w.date))}</div>` : ''}
      <div class="wname">${esc(w.name)}</div>
      <div class="wmeta">${esc(w.focus || m.label)}${n ? ` · ${n} exercises` : ''} · ${dur(w.durationMin)}</div>
    </div>
    <span class="wstate">${done ? icon('check', 18) : skipped ? 'Skipped' : icon('chev', 18)}</span></a>`;
}

let toastTimer;
export function toast(msg, kind = '') {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
  t.className = 'show ' + kind; t.textContent = msg;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = '', 2800);
}

export function sheet(html, { onMount } = {}) {
  closeSheet();
  const el = document.createElement('div');
  el.className = 'sheet-wrap';
  el.innerHTML = `<div class="sheet-bg" data-close></div><div class="sheet" role="dialog"><div class="grab"></div>${html}</div>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('open'));
  el.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  dressSheet(el);
  onMount && onMount(el.querySelector('.sheet'));
  return el;
}
export function closeSheet() {
  $$('.sheet-wrap').forEach(el => { el.classList.remove('open'); setTimeout(() => el.remove(), 250); });
}
export function confirmSheet(title, body, okLabel = 'Confirm', danger = false) {
  return new Promise(res => {
    sheet(`<h3>${esc(title)}</h3><p class="muted">${esc(body)}</p>
      <div class="row gap"><button class="btn ghost grow" data-close>Cancel</button><button class="btn grow ${danger ? 'danger' : ''}" id="cfOk">${esc(okLabel)}</button></div>`,
    { onMount: s => { s.querySelector('#cfOk').onclick = () => { res(true); closeSheet(); }; s.parentElement.querySelector('.sheet-bg').addEventListener('click', () => res(false)); s.querySelector('[data-close].btn').addEventListener('click', () => res(false)); } });
  });
}

export function download(name, text, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
export function pickFile(accept) {
  return new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = accept;
    i.onchange = () => res(i.files[0] || null); i.click();
  });
}
