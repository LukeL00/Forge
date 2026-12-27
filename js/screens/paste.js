import { store } from '../store.js';
import { go } from '../nav.js';
import { esc, icon, toast, niceDate, wt, dur, U, $ } from '../ui.js';
import { RUN_KINDS, fmtDist, fmtPace, paceOf, unitOf } from '../running.js';
import { speedOf, fmtSpeed } from '../riding.js';
import { EX } from '../exercises.js';
import { parseWorkoutText, pasteId, pasteRunId, pasteRideId, planMatches, pastedRunMatches, savePasted, savePastedRun, savePastedRide } from '../paste.js';

const EXAMPLE = 'Name: Shoulders\nDate: 2026-12-22\nLateral raise: 5kg x12, 7kg x12';
const setText = (x, ex) => `${x.w ? `${wt(x.w)} × ` : ''}${x.r}${ex.timed ? (ex.pattern === 'carry' ? ' m' : ' s') : x.w ? '' : ' reps'}`;

export const paste = {
  tab: 'home',
  render: () => `<div class="screen">
    <div class="topbar"><button class="iconbtn" onclick="history.back()" aria-label="Back">${icon('back')}</button><h2>Paste workout</h2></div>
    <p class="muted" style="margin-top:0">Copy the workout Claude sent you, then paste it here.</p>
    ${navigator.clipboard?.readText ? '<button class="btn ghost block" id="pClip" style="margin-bottom:12px">Paste from clipboard</button>' : ''}
    <textarea class="input" id="pText" rows="8" aria-label="Workout text" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="${esc(EXAMPLE)}"></textarea>
    <div id="pOut" style="margin-top:14px"></div></div>`,
  mount(root) {
    const box = $('#pText', root), out = $('#pOut', root);
    const preview = () => {
      if (!box.value.trim()) { out.innerHTML = ''; return; }
      const w = parseWorkoutText(box.value, { units: U() });
      const { options, selected } = planMatches(store.get(), w);
      const runs = w.run ? pastedRunMatches(store.get(), w) : { options: [] }, u = unitOf(store.get());
      const ready = (w.exercises.length || w.run || w.ride) && !w.problems.length;
      const exists = store.get().logs.some(l => l.id === pasteId(w)) || store.get().runs.some(r => r.id === pasteRunId(w)) || store.get().rides.some(r => r.id === pasteRideId(w));
      const planPick = (id, label, options, selected) => options.length ? `<label class="field"><span>${label}</span><select class="input" id="${id}"><option value="">None, log it as an extra</option>${options.map(x => `<option value="${esc(x.id)}" ${x.id === selected ? 'selected' : ''}>${esc(x.name)} · ${esc(niceDate(x.date))}</option>`).join('')}</select></label>` : '';
      out.innerHTML = `${w.problems.length ? `<div class="warn-box" style="margin-bottom:12px">${w.problems.map(esc).join('<br>')}<br><b>Fix this to save the workout.</b></div>` : ''}
        ${w.exercises.length || w.run || w.ride ? `<div class="card"><div class="tiny">${esc(niceDate(w.date, { full: true }))}</div><h3 style="margin:4px 0 10px">${esc(w.name)}</h3>
          ${w.exercises.map(e => `<div style="padding:6px 0"><b>${esc(EX[e.exId].name)}</b><div class="small muted">${e.sets.map(x => esc(setText(x, EX[e.exId]))).join(', ')}</div></div>`).join('')}
          ${w.run ? `<div style="padding:6px 0"><b>${RUN_KINDS[w.run.kind]}</b><div class="small muted">${dur(w.run.durationSec / 60)}${w.run.km ? `, ${fmtDist(w.run.km, u)}, ${fmtPace(paceOf(w.run), u)}` : ''}</div></div>` : ''}
          ${w.ride ? `<div style="padding:6px 0"><b>Bike ride</b><div class="small muted">${dur(w.ride.durationSec / 60)}${w.ride.km ? `, ${fmtDist(w.ride.km, u)}, ${fmtSpeed(speedOf(w.ride), u)}` : ''}</div></div>` : ''}</div>` : ''}
        ${exists ? '<div class="note-box" style="margin-bottom:12px">You’ve already pasted this workout. Saving replaces it with this version.</div>' : ''}
        ${ready && w.exercises.length ? planPick('pPlan', 'Counts as planned session', options, selected) : ''}${ready && w.run ? planPick('pRun', 'Counts as planned run', runs.options, runs.selected) : ''}
        ${ready ? `<button class="btn block" id="pSave">${exists ? 'Update workout' : 'Save workout'}</button>` : ''}`;
      const b = $('#pSave', out);
      if (b) b.onclick = () => { let log, run, ride; const workoutId = $('#pPlan', out)?.value || null, runId = $('#pRun', out)?.value || null; store.update(s => { if (w.exercises.length) log = savePasted(s, w, { workoutId }); if (w.run) run = savePastedRun(s, w, { workoutId: runId }); if (w.ride) ride = savePastedRide(s, w); }); toast(workoutId || runId ? 'Saved and ticked off your programme.' : exists ? 'Workout updated.' : 'Workout saved.', 'ok'); go(log ? `#/session/${log.id}` : run ? `#/run/${run.id}` : `#/ride/${ride.id}`); };
    };
    box.oninput = preview;
    const clip = $('#pClip', root);
    if (clip) clip.onclick = async () => {
      try { box.value = await navigator.clipboard.readText(); preview(); if (!box.value.trim()) toast('Your clipboard is empty.'); }
      catch { box.focus(); toast('Hold the box and tap Paste instead.'); }
    };
  },
};
