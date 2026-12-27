import { store } from '../store.js';
import { go } from '../nav.js';
import { esc, icon, toast, confirmSheet, niceDate, dur, todayISO, $, $$ } from '../ui.js';
import { barChart } from '../charts.js';
import { TYPE_META, parseISO } from '../engine.js';
import { FEELS, unitOf, toUnit, fromDist, fmtDist, runWeeks } from '../running.js';
import { saveRide, deleteRide, validRide, speedOf, fmtSpeed } from '../riding.js';

const back = `<button class="iconbtn" onclick="history.back()" aria-label="Back">${icon('back')}</button>`;
const missing = `<div class="screen"><div class="topbar"><a class="iconbtn" href="#/progress" aria-label="Back">${icon('back')}</a></div><div class="card empty"><h3>Ride not found</h3><a class="btn" href="#/history">Training history</a></div></div>`;

// ---------- log or edit a ride ----------
export const rideForm = {
  tab: 'home',
  render({ id }) {
    const s = store.get(), r = id && s.rides.find(x => x.id === id), u = unitOf(s), total = r ? Math.round(r.durationSec) : 0;
    if (id && !r) return missing;
    return `<div class="screen"><div class="topbar">${back}<h2>${r ? 'Edit ride' : 'Log a ride'}</h2></div>
      <form id="bf" novalidate>
      <label class="field"><span>Date</span><input class="input" type="date" name="date" max="${todayISO()}" value="${r ? r.date.slice(0, 10) : todayISO()}"></label>
      <div class="grid2"><label class="field"><span>Minutes</span><input class="input" name="min" type="number" inputmode="numeric" min="0" placeholder="30" value="${r ? Math.floor(total / 60) : ''}"></label>
      <label class="field"><span>Seconds</span><input class="input" name="sec" type="number" inputmode="numeric" min="0" max="59" placeholder="0" value="${r && total % 60 ? total % 60 : ''}"></label></div>
      <label class="field"><span>Distance (${u}, optional)</span><input class="input" name="km" type="number" inputmode="decimal" step="0.01" min="0" value="${r?.km ? +toUnit(r.km, u).toFixed(2) : ''}"></label>
      <p class="small muted" id="bSpeed" style="margin:-6px 0 14px"></p>
      <div style="margin-bottom:14px"><div class="small muted" style="font-weight:650;margin-bottom:6px">How did it feel?</div><div class="seg" id="feel">${Object.entries(FEELS).map(([k, l]) => `<button type="button" data-f="${k}" class="${r?.feel === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <label class="field"><span>Notes</span><textarea class="input" name="notes">${esc(r?.notes || '')}</textarea></label>
      <p class="err" id="bErr"></p><button class="btn block">Save ride</button></form></div>`;
  },
  mount(root, { id }) {
    const f = $('#bf', root); if (!f) return;
    const u = unitOf(store.get()), r = id && store.get().rides.find(x => x.id === id);
    let feel = r?.feel || null;
    const read = () => ({ durationSec: (+f.min.value || 0) * 60 + (+f.sec.value || 0), km: fromDist(+f.km.value || 0, u) });
    const speed = () => { const v = speedOf(read()); $('#bSpeed', root).textContent = v ? `Average ${fmtSpeed(v, u)}` : ''; };
    f.min.oninput = f.sec.oninput = f.km.oninput = speed; speed();
    $$('[data-f]', root).forEach(b => b.onclick = () => { feel = feel === b.dataset.f ? null : b.dataset.f; $$('[data-f]', root).forEach(x => x.classList.toggle('on', x.dataset.f === feel)); });
    f.onsubmit = e => {
      e.preventDefault(); const err = m => { $('#bErr', root).textContent = m; }, { durationSec, km } = read();
      if (!f.date.value || f.date.value > todayISO()) return err('Choose today or an earlier date.');
      if (+f.sec.value > 59 || +f.sec.value < 0 || +f.min.value < 0) return err('Check the time.');
      if (!validRide(0, durationSec)) return err('Enter how long you rode for.');
      if (km < 0 || !validRide(km, durationSec)) return err('Check the time and distance, that speed doesn’t look right.');
      let ride;
      store.update(s => { ride = saveRide(s, { date: f.date.value, km, durationSec, feel, notes: f.notes.value.trim() }, { id: r?.id || null }); });
      toast('Ride saved.', 'ok');
      // Replace the form, so Back doesn't reopen it.
      location.replace(`#/ride/${ride.id}`);
    };
  },
};

export const rideDetail = {
  tab: 'progress',
  render({ id }) {
    const s = store.get(), r = s.rides.find(x => x.id === id), u = unitOf(s); if (!r) return missing;
    return `<div class="screen"><div class="topbar">${back}<span class="grow"></span><a class="iconbtn" href="#/ride/edit/${esc(id)}" aria-label="Edit">${icon('edit', 18)}</a><button class="iconbtn" id="bDel" aria-label="Delete">${icon('trash', 18)}</button></div>
      <div class="tiny">${esc(niceDate(r.date, { full: true, year: true }))}</div><h1 style="margin:6px 0 16px">${esc(r.name)}</h1>
      <div class="grid2" style="margin-bottom:14px"><div class="stat"><span>Time</span><b>${r.durationSec % 60 ? `${Math.floor(r.durationSec / 60)}:${String(r.durationSec % 60).padStart(2, '0')}` : dur(r.durationSec / 60)}</b></div><div class="stat"><span>Distance</span><b>${r.km ? fmtDist(r.km, u) : '–'}</b></div>
        <div class="stat"><span>Average speed</span><b>${fmtSpeed(speedOf(r), u)}</b></div><div class="stat"><span>Felt</span><b style="font-size:20px">${FEELS[r.feel] || '–'}</b></div></div>
      ${r.notes ? `<div class="card"><h3>Notes</h3><p style="margin-bottom:0;white-space:pre-wrap">${esc(r.notes)}</p></div>` : ''}</div>`;
  },
  mount(root, { id }) {
    const d = $('#bDel', root);
    if (d) d.onclick = async () => { if (await confirmSheet('Delete this ride?', 'It’ll be removed from your history and stats.', 'Delete', true)) { store.update(s => deleteRide(s, id)); toast('Ride deleted.'); go('#/history'); } };
  },
};

// ---------- shared pieces ----------
export function rideRow(r, u) {
  return `<a class="wrow" href="#/ride/${esc(r.id)}"><span class="wbar" style="background:${TYPE_META.ride.color}"></span><div class="wbody"><div class="wdate">${esc(niceDate(r.date))}</div><div class="wname">${esc(r.name)}</div><div class="wmeta">${dur(r.durationSec / 60)}${r.km ? ` · ${fmtDist(r.km, u)} · ${fmtSpeed(speedOf(r), u)}` : ''}</div></div>${icon('chev', 18)}</a>`;
}
const lbl = d => parseISO(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric' });

export function rideProgress(s, range) {
  const u = unitOf(s), wk = runWeeks(s.rides, range), sum = k => wk.reduce((a, w) => a + w[k], 0), n = sum('count');
  return `<div class="grid3" style="margin-bottom:14px"><div class="stat"><span>Rides</span><b>${n}</b><span>${(n / range).toFixed(1)}/wk</span></div><div class="stat"><span>Distance</span><b>${toUnit(sum('km'), u).toFixed(1)}</b><span>${u}</span></div><div class="stat"><span>Time</span><b>${Math.round(sum('sec') / 60)}</b><span>min</span></div></div>
    <div class="card"><div class="row between"><h3>Weekly cycling</h3><span class="small muted">minutes</span></div><div style="margin-top:12px">${barChart(wk.map(w => ({ label: lbl(w.start), value: w.sec / 60, tip: `w/c ${lbl(w.start)}: ${Math.round(w.sec / 60)} min${w.km ? `, ${fmtDist(w.km, u)}` : ''}` })), { height: 150, color: TYPE_META.ride.color })}</div></div>
    <div class="section-title"><h3>Recent rides</h3><a href="#/ride/log">Log a ride</a></div>${[...s.rides].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map(r => rideRow(r, u)).join('')}`;
}
