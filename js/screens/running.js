import { store } from '../store.js';
import { rerender, go } from '../nav.js';
import { esc, icon, toast, confirmSheet, niceDate, dur, todayISO, $, $$ } from '../ui.js';
import { barChart, lineChart } from '../charts.js';
import { DAY_NAMES, DAY_LONG, TYPE_META, parseISO } from '../engine.js';
import { DEFAULT_RUNNING, START_OPTIONS, TARGET_OPTIONS, RUN_KINDS, FEELS, suggestDays, assignRoles, typicalLifts, syncRuns, saveRun, deleteRun, runMatches, unitOf, toUnit, fromDist, fmtDist, fmtPace, paceOf, isSteady, runWeeks, runBests } from '../running.js';

const back = `<button class="iconbtn" onclick="history.back()" aria-label="Back">${icon('back')}</button>`;
const byDate = runs => [...runs].sort((a, b) => b.date.localeCompare(a.date));

// ---------- settings ----------
let draft = null;
export const runningSettings = {
  tab: 'plan',
  render() {
    const s = store.get(), lifts = typicalLifts(s.plan, s.profile);
    if (!draft) {
      draft = { ...DEFAULT_RUNNING, ...s.profile.running };
      draft.days = draft.days.length && !draft.auto ? [...draft.days] : suggestDays(draft.perWeek, lifts);
    }
    const on = !!s.profile.running?.on, beginner = draft.longest < 20, roles = draft.days.length ? assignRoles(draft.days, lifts) : {};
    const label = d => beginner ? 'Run/walk' : roles[d] === 'long' ? 'Long run' : roles[d] === 'quality' && draft.longest >= 30 ? 'Faster run' : 'Easy run';
    const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) => `<button type="button" data-k="${key}" data-v="${v}" class="${String(draft[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    return `<div class="screen"><div class="topbar">${back}<h2>Running</h2></div>
      ${s.plan ? '' : '<div class="warn-box" style="margin-bottom:14px">Build a programme first, then add runs to it. You can still log runs.</div>'}
      <label class="field"><span>How long can you run without stopping?</span><select class="input" id="rLong">${Object.entries(START_OPTIONS).map(([v, l]) => `<option value="${v}" ${+v === draft.longest ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div class="field" style="margin-bottom:14px"><div class="small muted" style="font-weight:650;margin-bottom:6px">Build your longest run to</div>${seg('target', TARGET_OPTIONS.map(n => [n, `${n} min`]))}</div>
      <div style="margin-bottom:14px"><div class="small muted" style="font-weight:650;margin-bottom:6px">Runs per week</div>${seg('perWeek', [1, 2, 3, 4].map(n => [n, n]))}</div>
      <div style="margin-bottom:14px"><div class="small muted" style="font-weight:650;margin-bottom:6px">Run days</div><div class="daypick">${DAY_NAMES.map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${draft.days.includes(i)}" class="${draft.days.includes(i) ? 'on' : ''}">${d.slice(0, 2)}</button>`).join('')}</div>
        ${draft.auto ? '<p class="small muted" style="margin:8px 0 0">Chosen to keep runs away from your lifting days. Tap to change.</p>' : '<button type="button" class="linkbtn" id="rAuto">Use suggested days</button>'}</div>
      <div class="card"><h3>Your week</h3>${DAY_LONG.map((d, i) => { const run = draft.days.includes(i), x = [lifts[i] === 'legs' ? 'Lifting, with legs' : lifts[i] ? 'Lifting' : '', run ? `<b>${label(i)}</b>` : ''].filter(Boolean); return `<div class="kv"><span>${d}</span><span class="${x.length ? '' : 'muted'}">${x.join(' + ') || 'Rest'}</span></div>`; }).join('')}</div>
      <div style="margin-bottom:14px"><div class="small muted" style="font-weight:650;margin-bottom:6px">Distance in</div>${seg('unit', [['km', 'Kilometres'], ['mi', 'Miles']])}</div>
      <div class="note-box" style="margin-bottom:14px">${beginner ? 'You’ll start with short runs broken up by walking, then build to 20 minutes without stopping. ' : ''}Runs get longer only once you’ve managed the last length and it didn’t feel too hard. They’re shorter in deload weeks.${s.profile.conditioning ? ' Runs replace your conditioning days.' : ''}</div>
      <p class="err" id="rErr"></p>
      ${s.plan ? `<button class="btn block" id="rSave">${on ? 'Save and update my runs' : 'Add runs to my programme'}</button>` : ''}
      ${on ? '<button class="btn ghost block" id="rOff" style="margin-top:10px">Remove runs from my programme</button>' : ''}
      <p class="small muted center">Your lifting sessions don’t change.</p></div>`;
  },
  mount(root) {
    const lifts = () => typicalLifts(store.get().plan, store.get().profile);
    $('#rLong', root).onchange = e => { draft.longest = +e.target.value; if (draft.target < draft.longest) draft.target = TARGET_OPTIONS.find(t => t >= draft.longest); rerender(); };
    $$('[data-k]', root).forEach(b => b.onclick = () => {
      const k = b.dataset.k; draft[k] = k === 'unit' ? b.dataset.v : +b.dataset.v;
      if (k === 'perWeek') { draft.auto = true; draft.days = suggestDays(draft.perWeek, lifts()); }
      rerender();
    });
    $$('[data-d]', root).forEach(b => b.onclick = () => { const d = +b.dataset.d; draft.auto = false; draft.days = (draft.days.includes(d) ? draft.days.filter(x => x !== d) : [...draft.days, d]).sort((a, c) => a - c); draft.perWeek = draft.days.length; rerender(); });
    const au = $('#rAuto', root); if (au) au.onclick = () => { draft.auto = true; draft.perWeek = Math.max(1, Math.min(4, draft.perWeek)); draft.days = suggestDays(draft.perWeek, lifts()); rerender(); };
    const sv = $('#rSave', root);
    if (sv) sv.onclick = () => {
      if (draft.days.length < 1 || draft.days.length > 4) { $('#rErr', root).textContent = 'Choose between 1 and 4 run days.'; return; }
      if (draft.target < draft.longest) { $('#rErr', root).textContent = 'Pick a target at least as long as you can run now.'; return; }
      store.update(s => {
        const old = s.profile.running;
        // A new starting point overrides what earlier runs showed.
        s.profile.running = { ...draft, on: true, setAt: old?.setAt && old.longest === draft.longest ? old.setAt : new Date().toISOString() };
        syncRuns(s);
      });
      toast('Runs added around your lifting.', 'ok'); go('#/plan');
    };
    const off = $('#rOff', root);
    if (off) off.onclick = async () => { if (await confirmSheet('Remove runs from your programme?', 'Upcoming runs are removed. Runs you’ve logged are kept.', 'Remove runs')) { store.update(s => { s.profile.running.on = false; syncRuns(s); }); toast('Runs removed.'); go('#/plan'); } };
  },
  unmount() { draft = null; },
};

// ---------- log or edit a run ----------
export const runForm = {
  tab: 'home',
  render({ wid, id }) {
    const s = store.get(), w = wid && s.plan?.workouts.find(x => x.id === wid && x.type === 'run'), r = id && s.runs.find(x => x.id === id), u = unitOf(s);
    if (id && !r) return missing;
    const kind = r?.kind || w?.run.kind || 'easy', date = r ? r.date.slice(0, 10) : w && w.date < todayISO() ? w.date : todayISO(), total = r ? Math.round(r.durationSec) : 0;
    return `<div class="screen"><div class="topbar">${back}<h2>${r ? 'Edit run' : 'Log a run'}</h2></div>
      ${w ? `<div class="note-box" style="margin-bottom:14px"><b>${esc(w.name)}, ${dur(w.durationMin)}</b><br>${esc(w.main)}</div>` : ''}
      <form id="rf" novalidate>
      <label class="field"><span>Date</span><input class="input" type="date" name="date" max="${todayISO()}" value="${date}"></label>
      <div class="grid2"><label class="field"><span>Minutes</span><input class="input" name="min" type="number" inputmode="numeric" min="0" placeholder="${w ? w.durationMin : 25}" value="${r ? Math.floor(total / 60) : ''}"></label>
      <label class="field"><span>Seconds</span><input class="input" name="sec" type="number" inputmode="numeric" min="0" max="59" placeholder="0" value="${r && total % 60 ? total % 60 : ''}"></label></div>
      ${w?.run.kind === 'runwalk' || r?.kind === 'runwalk' ? '<p class="small muted" style="margin:-6px 0 14px">Count the whole session, including the walking.</p>' : ''}
      <label class="field"><span>Distance (${u}, optional)</span><input class="input" name="km" type="number" inputmode="decimal" step="0.01" min="0" value="${r?.km ? +toUnit(r.km, u).toFixed(2) : ''}"></label>
      <p class="small muted" id="rPace" style="margin:-6px 0 14px"></p>
      <label class="field"><span>Type</span><select class="input" name="kind">${Object.entries(RUN_KINDS).map(([k, l]) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <div style="margin-bottom:14px"><div class="small muted" style="font-weight:650;margin-bottom:6px">How did it feel?</div><div class="seg" id="feel">${Object.entries(FEELS).map(([k, l]) => `<button type="button" data-f="${k}" class="${r?.feel === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <div id="rPlan"></div>
      <label class="field"><span>Notes</span><textarea class="input" name="notes">${esc(r?.notes || '')}</textarea></label>
      <p class="err" id="rErr"></p><button class="btn block">Save run</button></form></div>`;
  },
  mount(root, { wid, id }) {
    const f = $('#rf', root); if (!f) return;
    const s = store.get(), u = unitOf(s), r = id && s.runs.find(x => x.id === id);
    let feel = r?.feel || null, chosen = r ? r.workoutId || '' : wid || null; // null: follow the date
    const secs = () => (+f.min.value || 0) * 60 + (+f.sec.value || 0);
    const pace = () => { const km = fromDist(+f.km.value || 0, u); $('#rPace', root).textContent = km > 0 && secs() > 0 ? `Pace ${fmtPace(secs() / km, u)}` : ''; };
    const links = () => {
      const { options, selected } = f.date.value ? runMatches(store.get(), f.date.value, r?.workoutId || wid || null) : { options: [], selected: null };
      const pick = chosen ?? selected ?? '';
      $('#rPlan', root).innerHTML = options.length ? `<label class="field"><span>Counts as planned run</span><select class="input" id="rLink"><option value="">None, log it as an extra</option>${options.map(w => `<option value="${esc(w.id)}" ${w.id === pick ? 'selected' : ''}>${esc(w.name)} · ${esc(niceDate(w.date))}</option>`).join('')}</select></label>` : '';
      const l = $('#rLink', root); if (l) l.onchange = () => { chosen = l.value; };
    };
    f.min.oninput = f.sec.oninput = f.km.oninput = pace; f.date.onchange = links;
    $$('[data-f]', root).forEach(b => b.onclick = () => { feel = feel === b.dataset.f ? null : b.dataset.f; $$('[data-f]', root).forEach(x => x.classList.toggle('on', x.dataset.f === feel)); });
    links(); pace();
    f.onsubmit = e => {
      e.preventDefault(); const err = m => { $('#rErr', root).textContent = m; }, sec = secs(), km = fromDist(+f.km.value || 0, u);
      if (!f.date.value || f.date.value > todayISO()) return err('Choose today or an earlier date.');
      if (+f.sec.value > 59 || +f.sec.value < 0 || +f.min.value < 0) return err('Check the time.');
      if (sec < 60 || sec > 24 * 3600) return err('Enter how long you ran for.');
      if (+f.km.value < 0 || (km > 0 && (sec / km < 120 || sec / km > 3600))) return err('Check the time and distance, that pace doesn’t look right.');
      let run;
      store.update(st => { run = saveRun(st, { date: f.date.value, kind: f.kind.value, km, durationSec: sec, feel, notes: f.notes.value.trim() }, { id: r?.id || null, workoutId: $('#rLink', root)?.value || null }); });
      toast(run.workoutId ? 'Run saved and ticked off your programme.' : 'Run saved.', 'ok');
      // Replace the form, so Back doesn't reopen it.
      location.replace(`#/run/${run.id}`);
    };
  },
};
const missing = `<div class="screen"><div class="topbar"><a class="iconbtn" href="#/progress" aria-label="Back">${icon('back')}</a></div><div class="card empty"><h3>Run not found</h3><a class="btn" href="#/history">Training history</a></div></div>`;

export const runDetail = {
  tab: 'progress',
  render({ id }) {
    const s = store.get(), r = s.runs.find(x => x.id === id), u = unitOf(s); if (!r) return missing;
    const w = r.workoutId && s.plan?.workouts.find(x => x.id === r.workoutId), others = s.runs.filter(x => x.id !== id && x.date < r.date), b = runBests(others);
    const best = [
      b.longest && r.durationSec > b.longest.durationSec && 'Your longest run by time',
      b.furthest && r.km > b.furthest.km && 'Your furthest run',
      b.fastest && r.km >= 3 && paceOf(r) < paceOf(b.fastest) && `Your fastest average pace over ${u === 'mi' ? '1.9 mi' : '3 km'} or more`,
    ].filter(Boolean);
    return `<div class="screen"><div class="topbar">${back}<span class="grow"></span><a class="iconbtn" href="#/run/edit/${esc(id)}" aria-label="Edit">${icon('edit', 18)}</a><button class="iconbtn" id="rDel" aria-label="Delete">${icon('trash', 18)}</button></div>
      <div class="tiny">${esc(niceDate(r.date, { full: true, year: true }))}</div><h1 style="margin:6px 0 16px">${esc(r.name)}</h1>
      <div class="grid2" style="margin-bottom:14px"><div class="stat"><span>Time</span><b>${r.durationSec % 60 ? `${Math.floor(r.durationSec / 60)}:${String(r.durationSec % 60).padStart(2, '0')}` : dur(r.durationSec / 60)}</b></div><div class="stat"><span>Distance</span><b>${r.km ? fmtDist(r.km, u) : '–'}</b></div>
        <div class="stat"><span>Average pace</span><b>${fmtPace(paceOf(r), u)}</b></div><div class="stat"><span>Felt</span><b style="font-size:20px">${FEELS[r.feel] || '–'}</b></div></div>
      ${best.length ? `<div class="card lime"><h3>${icon('trophy', 18)} ${best.map(esc).join('<br>')}</h3></div>` : ''}
      ${r.feel === 'hard' ? '<div class="note-box" style="margin-bottom:14px">Your runs won’t get longer until this length feels manageable. Next time, start slower.</div>' : ''}
      ${r.notes ? `<div class="card"><h3>Notes</h3><p style="margin-bottom:0;white-space:pre-wrap">${esc(r.notes)}</p></div>` : ''}
      ${w ? `<a class="card row gap" href="#/workout/${w.id}"><b class="grow">Planned: ${esc(w.name)}, ${dur(w.durationMin)}</b>${icon('chev')}</a>` : ''}</div>`;
  },
  mount(root, { id }) {
    const d = $('#rDel', root);
    if (d) d.onclick = async () => { if (await confirmSheet('Delete this run?', 'It’ll be removed from your history and stats.', 'Delete', true)) { store.update(s => deleteRun(s, id)); toast('Run deleted.'); go('#/history'); } };
  },
};

// ---------- shared pieces ----------
export function runRow(r, u) {
  return `<a class="wrow" href="#/run/${esc(r.id)}"><span class="wbar" style="background:${TYPE_META.run.color}"></span><div class="wbody"><div class="wdate">${esc(niceDate(r.date))}</div><div class="wname">${esc(r.name)}</div><div class="wmeta">${dur(r.durationSec / 60)}${r.km ? ` · ${fmtDist(r.km, u)} · ${fmtPace(paceOf(r), u)}` : ''}</div></div>${icon('chev', 18)}</a>`;
}
const lbl = d => parseISO(d.slice(0, 10)).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric' });

export function runProgress(s, range) {
  const u = unitOf(s), runs = s.runs, color = TYPE_META.run.color;
  if (!runs.length) return `<div class="card empty"><h3>No runs yet</h3><p class="muted">Log a run and your distance, time and pace appear here.</p><a class="btn" href="#/run/log">Log a run</a></div>`;
  const wk = runWeeks(runs, range), km = wk.reduce((a, w) => a + w.km, 0), sec = wk.reduce((a, w) => a + w.sec, 0), n = wk.reduce((a, w) => a + w.count, 0), b = runBests(runs);
  const inUnit = p => u === 'mi' ? p * 1.609344 : p, easy = byDate(runs).reverse().filter(r => isSteady(r) && paceOf(r) && r.date.slice(0, 10) >= wk[0].start);
  const best = (r, name, value) => r ? `<a class="li" href="#/run/${esc(r.id)}"><span class="tx"><b>${name}</b><small>${esc(niceDate(r.date, { full: true, year: true }))}</small></span><b>${value}</b></a>` : '';
  return `<div class="grid3" style="margin-bottom:14px"><div class="stat"><span>Runs</span><b>${n}</b><span>${(n / range).toFixed(1)}/wk</span></div><div class="stat"><span>Distance</span><b>${toUnit(km, u).toFixed(1)}</b><span>${u}</span></div><div class="stat"><span>Time</span><b>${Math.round(sec / 60)}</b><span>min</span></div></div>
    <div class="card"><div class="row between"><h3>Weekly running</h3><span class="small muted">minutes</span></div><div style="margin-top:12px">${barChart(wk.map(w => ({ label: lbl(w.start), value: w.sec / 60, tip: `w/c ${lbl(w.start)}: ${Math.round(w.sec / 60)} min${w.km ? `, ${fmtDist(w.km, u)}` : ''}` })), { height: 150, color })}</div></div>
    <div class="card"><div class="row between"><h3>Easy run pace</h3><span class="small muted">per ${u}, higher is faster</span></div><div style="margin-top:12px">${easy.length >= 2 ? lineChart(easy.slice(-24).map(r => ({ label: lbl(r.date), value: inUnit(paceOf(r)), tip: `${lbl(r.date)}: ${fmtPace(paceOf(r), u)}` })), { invert: true, area: false, color, fmt: v => `${Math.floor(Math.round(v) / 60)}:${String(Math.round(v) % 60).padStart(2, '0')}` }) : '<div class="chart-empty">Log two easy or long runs with a distance to see this.</div>'}</div></div>
    <div class="section-title"><h3>Bests</h3></div><div class="list">${best(b.longest, 'Longest', dur(b.longest.durationSec / 60))}${best(b.furthest, 'Furthest', b.furthest && fmtDist(b.furthest.km, u))}${best(b.fastest, `Fastest pace, ${u === 'mi' ? '1.9 mi' : '3 km'} or more`, b.fastest && fmtPace(paceOf(b.fastest), u))}</div>
    <div class="section-title"><h3>Recent runs</h3><a href="#/run/log">Log a run</a></div>${byDate(runs).slice(0, 8).map(r => runRow(r, u)).join('')}`;
}
