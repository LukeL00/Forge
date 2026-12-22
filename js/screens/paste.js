import { store } from '../store.js';
import { go } from '../nav.js';
import { esc, icon, toast, niceDate, wt, U, $ } from '../ui.js';
import { EX } from '../exercises.js';
import { parseWorkoutText, pasteId, planMatches, savePasted } from '../paste.js';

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
      const exists = store.get().logs.some(l => l.id === pasteId(w));
      out.innerHTML = `${w.problems.length ? `<div class="warn-box" style="margin-bottom:12px">${w.problems.map(esc).join('<br>')}<br><b>Fix this to save the workout.</b></div>` : ''}
        ${w.exercises.length ? `<div class="card"><div class="tiny">${esc(niceDate(w.date, { full: true }))}</div><h3 style="margin:4px 0 10px">${esc(w.name)}</h3>
          ${w.exercises.map(e => `<div style="padding:6px 0"><b>${esc(EX[e.exId].name)}</b><div class="small muted">${e.sets.map(x => esc(setText(x, EX[e.exId]))).join(', ')}</div></div>`).join('')}</div>` : ''}
        ${exists ? '<div class="note-box" style="margin-bottom:12px">You’ve already pasted this workout. Saving replaces its sets with these.</div>' : ''}
        ${w.exercises.length && !w.problems.length && options.length ? `<label class="field"><span>Counts as planned session</span><select class="input" id="pPlan"><option value="">None, log it as an extra</option>${options.map(x => `<option value="${esc(x.id)}" ${x.id === selected ? 'selected' : ''}>${esc(x.name)} · ${esc(niceDate(x.date))}</option>`).join('')}</select></label>` : ''}
        ${w.exercises.length && !w.problems.length ? `<button class="btn block" id="pSave">${exists ? 'Update workout' : 'Save workout'}</button>` : ''}`;
      const b = $('#pSave', out);
      if (b) b.onclick = () => { let log; const workoutId = $('#pPlan', out)?.value || null; store.update(s => { log = savePasted(s, w, { workoutId }); }); toast(workoutId ? 'Saved and ticked off your programme.' : exists ? 'Workout updated.' : 'Workout saved.', 'ok'); go(`#/session/${log.id}`); };
    };
    box.oninput = preview;
    const clip = $('#pClip', root);
    if (clip) clip.onclick = async () => {
      try { box.value = await navigator.clipboard.readText(); preview(); if (!box.value.trim()) toast('Your clipboard is empty.'); }
      catch { box.focus(); toast('Hold the box and tap Paste instead.'); }
    };
  },
};
