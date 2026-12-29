import { store, newId } from '../store.js';
import { rerender, go } from '../nav.js';
import { esc, icon, toast, confirmSheet, sheet, closeSheet, todayISO, niceDate, wt, wNum, fromUnit, U, vol, dur, typeChip, $ } from '../ui.js';
import { genie, rise, roll } from '../motion.js';
import { lineChart } from '../charts.js';
import { targetLoad, startReps, lastSets, topReps, estMax, fmtTime, fmtRest, TYPE_META } from '../engine.js';
import { EX, MUSCLES, usesDumbbells } from '../exercises.js';
import { prsIn, volumeOf, doneSets, repsOf, bestSetE1rm, e1rmSeries, sortedLogs } from '../stats.js';
import { swapSheet, addExerciseSheet } from './plan.js';

const ACTIVE = 'forge:active';
let L = null, tick = null, wakeLock = null, audio = null;
const save = () => { try { localStorage.setItem(ACTIVE, JSON.stringify(L)); } catch { /* full */ } };
const load = () => { try { return JSON.parse(localStorage.getItem(ACTIVE)); } catch { return null; } };

function fromWorkout(w, s) {
  return {
    id: newId(), workoutId: w?.id || null, name: w?.name || 'Workout', type: w?.type || 'custom', startedAt: Date.now(), rest: null, notes: '',
    exercises: (w?.exercises || []).map(e => newEntry(e, s)),
  };
}
function newEntry(e, s) {
  const ex = EX[e.exId], t = targetLoad(e, s.profile, s.logs), last = lastSets(e.exId, s.logs);
  const w = t ? t.kg : ex.bw ? 0 : last ? Math.max(...last.sets.map(x => x.w || 0)) : '';
  return { exId: e.exId, target: { sets: e.sets, reps: e.reps, rest: e.rest || 90, rir: e.rir, pct: e.pct, ...(e.easy ? { easy: true } : {}) }, sets: Array.from({ length: e.sets }, (_, j) => ({ w, r: startReps(e, t, s.logs, j), done: false })) };
}

async function keepAwake() { try { if ('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch { /* unsupported */ } }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && L) keepAwake(); });
function beep() {
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* */ }
  if (!store.get().settings.restSound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25].forEach(off => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.25, audio.currentTime + off); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + off + 0.2); o.connect(g).connect(audio.destination); o.start(audio.currentTime + off); o.stop(audio.currentTime + off + 0.22); });
  } catch { /* */ }
}

export const logger = {
  full: true, tabs: false, tab: 'home',
  render({ wid } = {}) {
    const s = store.get();
    if (!L) {
      const saved = load();
      if (saved && (!wid || saved.workoutId === wid) && Date.now() - saved.startedAt < 12 * 3600e3) { L = saved; L.resumed = true; }
      else L = fromWorkout(wid ? s.plan?.workouts.find(w => w.id === wid) : null, s);
    }
    const elapsed = Math.floor((Date.now() - L.startedAt) / 1000);
    const doneN = L.exercises.reduce((a, e) => a + e.sets.filter(x => x.done).length, 0), total = L.exercises.reduce((a, e) => a + e.sets.length, 0);
    return `<div class="screen" style="padding-bottom:120px">
      <div class="logtop"><button class="iconbtn" id="lgClose" aria-label="Discard">${icon('close')}</button>
        <div class="grow"><div class="small muted">${esc(L.name)} · ${doneN}/${total} sets</div><div class="clock" id="lgClock">${fmtTime(elapsed)}</div></div>
        <button class="btn sm lime" id="lgFinish">Finish</button></div>
      ${L.resumed ? '<div class="warn-box" style="margin-bottom:12px">We restored your unfinished workout.</div>' : ''}
      ${!L.exercises.length ? `<div class="card empty"><div class="em">🏋️</div><h3>Empty workout</h3><p class="muted">Add exercises as you go. Everything you log updates your loads and stats.</p></div>` : ''}
      ${L.exercises.map((e, i) => exCard(e, i, s)).join('')}
      <button class="btn ghost block" id="lgAdd">${icon('plus', 18)} Add exercise</button>
      <label class="field" style="margin-top:16px"><span>Session notes</span><textarea class="input" id="lgNotes" placeholder="Energy, sleep, anything notable">${esc(L.notes)}</textarea></label>
      <div id="restSlot">${restBar()}</div></div>`;
  },
  mount(root) {
    keepAwake();
    clearInterval(tick); tick = setInterval(() => updateClock(root), 1000);
    $('#lgClose', root).onclick = async () => {
      if (await confirmSheet('Discard this workout?', 'Nothing will be saved.', 'Discard', true)) { cleanup(); history.length > 1 ? history.back() : go('#/home'); }
    };
    $('#lgFinish', root).onclick = finish;
    $('#lgAdd', root).onclick = () => addExerciseSheet(null, item => { L.exercises.push(newEntry(item, store.get())); save(); rerender(); });
    $('#lgNotes', root).oninput = e => { L.notes = e.target.value; save(); };
    root.querySelectorAll('[data-w],[data-r]').forEach(inp => inp.oninput = () => {
      const [i, j] = (inp.dataset.w || inp.dataset.r).split(':').map(Number), set = L.exercises[i].sets[j];
      if (inp.dataset.w) set.w = inp.value === '' ? '' : fromUnit(+inp.value); else set.r = inp.value === '' ? '' : +inp.value;
      save();
    });
    root.querySelectorAll('[data-tick]').forEach(b => b.onclick = () => {
      const [i, j] = b.dataset.tick.split(':').map(Number), e = L.exercises[i], set = e.sets[j];
      if (!set.done) {
        if (!(set.r > 0)) return toast(EX[e.exId].timed ? 'Enter the seconds or metres first.' : 'Enter your reps first.', 'err');
        if (set.w === '' && !EX[e.exId].bw) set.w = 0;
        set.done = true;
        // carry weight forward to the next unticked set if it's empty
        const nx = e.sets.find((x, k) => k > j && !x.done); if (nx && (nx.w === '' || nx.w == null)) nx.w = set.w;
        L.rest = { until: Date.now() + e.target.rest * 1000, total: e.target.rest };
      } else set.done = false;
      save(); rerender();
    });
    root.querySelectorAll('[data-addset]').forEach(b => b.onclick = () => { const e = L.exercises[+b.dataset.addset], last = e.sets.at(-1) || { w: '', r: '' }; e.sets.push({ w: last.w, r: last.r, done: false }); save(); rerender(); });
    root.querySelectorAll('[data-rmset]').forEach(b => b.onclick = () => { const e = L.exercises[+b.dataset.rmset]; const k = e.sets.map(x => x.done).lastIndexOf(false); if (e.sets.length > 1) { e.sets.splice(k >= 0 ? k : e.sets.length - 1, 1); save(); rerender(); } });
    root.querySelectorAll('[data-exmenu]').forEach(b => b.onclick = () => exMenu(+b.dataset.exmenu));
    bindRest(root);
  },
  unmount() { clearInterval(tick); },
};

// One line on what to aim for today, based on last time.
function hint(e, s) {
  const ex = EX[e.exId], item = { ...e.target, exId: e.exId }, t = targetLoad(item, s.profile, s.logs);
  if (t?.easy) return `Lighter on purpose: ${wt(t.kg)}, stop well short of failure.`;
  if (t?.from) return `Up from ${wt(t.from)}. Fewer reps is fine, build them back up.`;
  if (t?.atMax) return 'Heaviest weight you have. Keep adding reps, or slow the lowering.';
  if (t?.same) return `Beat last time by a rep. Weight goes up when every set reaches ${topReps(e.target.reps)}.`;
  if (ex.bw && !ex.timed && !e.target.easy && lastSets(e.exId, s.logs)) return 'Beat last time by a rep.';
  return '';
}

function exCard(e, i, s) {
  const ex = EX[e.exId], last = lastSets(e.exId, s.logs), unit = ex.timed ? (ex.pattern === 'carry' ? 'm' : 's') : 'reps';
  const allDone = e.sets.every(x => x.done);
  return `<div class="ex-card ${allDone ? 'done' : ''}">
    <div class="ex-head"><div class="grow"><h3>${esc(ex.name)}</h3><div class="tgt">Target ${e.target.sets} × ${esc(e.target.reps)}${e.target.rir != null && e.target.reps !== 'max' ? ` · ${e.target.rir} in reserve` : ''} · rest ${fmtRest(e.target.rest)}</div>
      ${last ? `<div class="tgt">Last time: ${last.sets.map(x => `${x.w ? wNum(x.w).toFixed(U() === 'lb' ? 0 : 1).replace(/\.0$/, '') + '×' : ''}${x.r}`).join(', ')}</div>` : ''}
      ${hint(e, s) ? `<div class="tgt"><b>${esc(hint(e, s))}</b></div>` : ''}</div>
      <button class="iconbtn" data-exmenu="${i}" style="width:36px;height:36px" aria-label="Exercise options">•••</button></div>
    <div class="setrow hdr"><span>Set</span><span class="center">${ex.bw ? `+${U()}` : U()}</span><span class="center">${unit}</span><span></span></div>
    ${e.sets.map((x, j) => `<div class="setrow ${x.done ? 'ok' : ''}"><span class="no">${j + 1}</span>
      <input data-w="${i}:${j}" type="number" inputmode="decimal" step="any" value="${x.w === '' || x.w == null ? '' : +wNum(x.w).toFixed(2)}" placeholder="${ex.bw ? '0' : '—'}" ${ex.timed && !ex.equip.some(o => o.length) ? 'disabled' : ''}>
      <input data-r="${i}:${j}" type="number" inputmode="numeric" value="${x.r === '' || x.r == null ? '' : x.r}" placeholder="${esc(e.target.reps)}">
      <button class="tick" data-tick="${i}:${j}" aria-label="Complete set">${icon('check', 20)}</button></div>`).join('')}
    <div class="row gap" style="margin-top:6px"><button class="linkbtn" data-addset="${i}">+ Add set</button>${e.sets.length > 1 ? `<button class="linkbtn" style="color:var(--muted)" data-rmset="${i}">− Remove set</button>` : ''}</div></div>`;
}

function exMenu(i) {
  const e = L.exercises[i], ex = EX[e.exId];
  sheet(`<h3>${esc(ex.name)}</h3><ul class="small" style="padding-left:18px;line-height:1.6;margin:6px 0 14px">${ex.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul>
    <button class="btn ghost block" id="sw">Swap exercise</button>
    ${i > 0 ? '<button class="btn ghost block" id="up" style="margin-top:10px">Move up</button>' : ''}
    <button class="btn block danger" id="rm" style="margin-top:10px">Remove from workout</button>`, {
    onMount(el) {
      el.querySelector('#sw').onclick = () => { closeSheet(); setTimeout(() => swapSheet({ exercises: [{ exId: e.exId }] }, 0, newEx => { const s = store.get(); const ne = newEntry({ ...e.target, exId: newEx, sets: e.sets.length, reps: e.target.reps, pct: EX[newEx].main || EX[newEx].anchor ? e.target.pct : null }, s); ne.sets.forEach((x, k) => { if (e.sets[k]?.done) Object.assign(x, e.sets[k]); }); L.exercises[i] = ne; save(); rerender(); }), 260); };
      const up = el.querySelector('#up'); if (up) up.onclick = () => { [L.exercises[i - 1], L.exercises[i]] = [L.exercises[i], L.exercises[i - 1]]; save(); closeSheet(); rerender(); };
      el.querySelector('#rm').onclick = () => { L.exercises.splice(i, 1); save(); closeSheet(); rerender(); };
    },
  });
}

function restBar() {
  if (!L?.rest) return '';
  const left = Math.max(0, Math.ceil((L.rest.until - Date.now()) / 1000));
  return `<div class="restbar"><span class="t" id="rtT">${fmtTime(left)}</span><div class="bar"><i id="rtBar" style="width:${left / L.rest.total * 100}%"></i></div>
    <button data-rt="-15">−15</button><button data-rt="15">+15</button><button data-rt="skip">Skip</button></div>`;
}
function bindRest(root) {
  root.querySelectorAll('[data-rt]').forEach(b => b.onclick = () => {
    const v = b.dataset.rt;
    if (v === 'skip') { genie($('.restbar', root), $('#lgClock', root)); L.rest = null; } else { L.rest.until += +v * 1000; L.rest.total = Math.max(L.rest.total, Math.ceil((L.rest.until - Date.now()) / 1000)); }
    save(); $('#restSlot', root).innerHTML = restBar(); bindRest(root);
  });
}
function updateClock(root) {
  if (!L) return;
  const c = $('#lgClock', root); if (!c) return clearInterval(tick);
  c.textContent = fmtTime((Date.now() - L.startedAt) / 1000);
  if (L.rest) {
    const left = Math.ceil((L.rest.until - Date.now()) / 1000);
    if (left <= 0) { L.rest = null; save(); beep(); toast('Rest over — next set!', 'ok'); $('#restSlot', root).innerHTML = ''; return; }
    const t = $('#rtT', root), b = $('#rtBar', root);
    if (t) { roll(t, fmtTime(left), fmtTime(left + 1)); b.style.width = `${left / L.rest.total * 100}%`; } else { $('#restSlot', root).innerHTML = restBar(); bindRest(root); rise($('.restbar', root)); }
  }
}

async function finish() {
  const done = L.exercises.reduce((a, e) => a + e.sets.filter(x => x.done).length, 0);
  if (!done) {
    if (await confirmSheet('No sets completed', 'Tick off at least one set to save this workout — or discard it.', 'Discard workout', true)) { cleanup(); go('#/home'); }
    return;
  }
  const open = L.exercises.reduce((a, e) => a + e.sets.filter(x => !x.done).length, 0);
  sheet(`<h3>Finish workout?</h3><p class="muted">${done} sets logged${open ? ` · ${open} unticked set${open > 1 ? 's' : ''} won’t be saved` : ''}.</p>
    <label class="field"><span>How hard was it overall? (1–10)</span><div class="row gap-s wrap" id="rpe">${[5, 6, 7, 8, 9, 10].map(n => `<button class="fchip" data-r="${n}">${n}</button>`).join('')}</div></label>
    <label class="field"><span>Date</span><input class="input" type="date" id="fDate" max="${todayISO()}" value="${todayISO()}"></label>
    <button class="btn block" id="fGo">Save workout</button>`, {
    onMount(el) {
      let rpe = null;
      el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rpe = +b.dataset.r; el.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); });
      el.querySelector('#fGo').onclick = () => {
        const date = el.querySelector('#fDate').value || todayISO();
        const log = {
          id: L.id, date: `${date}T${new Date(L.startedAt).toTimeString().slice(0, 5)}`, workoutId: L.workoutId, name: L.name, type: L.type, savedAt: Date.now(),
          durationSec: Math.round((Date.now() - L.startedAt) / 1000), rpe, notes: L.notes.trim(),
          exercises: L.exercises.map(e => ({ exId: e.exId, ...(e.target.easy ? { easy: true } : {}), sets: e.sets.filter(x => x.done).map(x => ({ w: +x.w || 0, r: +x.r || 0, done: true })) })).filter(e => e.sets.length),
        };
        store.update(st => {
          st.logs.push(log);
          const w = L.workoutId && st.plan?.workouts.find(x => x.id === L.workoutId);
          if (w) { w.status = 'done'; w.logId = log.id; }
        });
        closeSheet(); cleanup(); go(`#/session/${log.id}?new=1`);
      };
    },
  });
}
function cleanup() { clearInterval(tick); try { wakeLock?.release(); } catch { /* */ } L = null; localStorage.removeItem(ACTIVE); }
export const hasActive = () => !!load();

// Will the next session be heavier because of this one?
function goesUp(item, e, log, profile) {
  if (EX[e.exId].timed || EX[e.exId].bw) return false;
  const t = targetLoad(item, profile, [log]);
  if (t?.progressed) return true;
  return !!item.pct && !usesDumbbells(EX[e.exId], profile.kit || []) && e.sets.length >= item.sets && e.sets.every(x => x.r >= topReps(item.reps));
}

// ---------- session summary ----------
export const session = {
  tab: 'progress',
  render({ id }) {
    const s = store.get(), l = s.logs.find(x => x.id === id);
    if (!l) return `<div class="screen"><div class="topbar"><a class="iconbtn" href="#/progress">${icon('back')}</a></div><div class="card empty"><h3>Workout not found</h3><a class="btn" href="#/history">Training history</a></div></div>`;
    const isNew = location.hash.includes('new=1'), prs = prsIn(l, s.logs);
    const prev = sortedLogs(s.logs).find(x => x.id !== l.id && x.name === l.name && x.date < l.date);
    const v = volumeOf(l), pv = prev ? volumeOf(prev) : 0;
    const muscles = {}; for (const e of l.exercises) EX[e.exId]?.muscles.forEach((m, i) => { muscles[m] = (muscles[m] || 0) + e.sets.length * (i ? 0.5 : 1); });
    const ins = [];
    if (prs.length) prs.forEach(p => ins.push(['🏆', p.kind === 'repsAt' ? `<b>Rep PR</b> on ${esc(EX[p.exId].name)}: ${p.value} reps at ${wt(p.w)} (was ${p.prev}).` : p.kind === 'reps' ? `<b>Rep PR</b> on ${esc(EX[p.exId].name)}: ${p.value} reps (was ${p.prev}).` : `<b>New estimated 1RM</b> on ${esc(EX[p.exId].name)}: ${wt(p.value, 1)} (was ${wt(p.prev, 1)}).`]));
    if (prev && pv) ins.push([v >= pv ? '📈' : '📉', `Volume ${v >= pv ? 'up' : 'down'} ${Math.abs(Math.round((v - pv) / pv * 100))}% on your last ${esc(l.name)} (${vol(pv)} → ${vol(v)}).`]);
    const w = l.workoutId && s.plan?.workouts.find(x => x.id === l.workoutId);
    if (w) for (const e of l.exercises) { const t = w.exercises?.find(x => x.exId === e.exId); if (t && goesUp(t, e, l, s.profile)) ins.push(['⬆️', `You hit every rep on ${esc(EX[e.exId].name)} — the weight goes up next time.`]); }
    if (l.rpe >= 9) ins.push(['😮‍💨', 'That felt very hard. If it keeps happening, lighten the next session or check sleep and food.']);
    if (!ins.length) ins.push(['💪', `Solid session — ${doneSets(l)} sets and ${repsOf(l)} reps${l.durationSec ? ` in ${dur(l.durationSec / 60)}` : ''}.`]);
    return `<div class="screen">
      <div class="topbar"><button class="iconbtn" id="back" aria-label="Back">${icon('back')}</button><span class="grow"></span><button class="iconbtn" id="del" aria-label="Delete">${icon('trash', 18)}</button></div>
      ${isNew ? `<div class="card lime center"><div style="font-size:34px">${prs.length ? '🏆' : '💪'}</div><h2>${prs.length ? `${prs.length} new PR${prs.length > 1 ? 's' : ''}!` : 'Workout complete!'}</h2><p style="margin:6px 0 0">${w ? 'Ticked off your programme.' : 'Saved to your log.'}</p></div>` : ''}
      <div class="tiny">${esc(niceDate(l.date.slice(0, 10), { full: true, year: true }))} · ${l.date.slice(11, 16)}</div>
      <h1 style="margin:6px 0 16px">${esc(l.name)}</h1>
      <div class="grid2" style="margin-bottom:14px">
        <div class="stat"><span>Duration</span><b>${l.durationSec ? dur(l.durationSec / 60) : "–"}</b></div><div class="stat"><span>Volume</span><b>${vol(v)}</b></div>
        <div class="stat"><span>Sets</span><b>${doneSets(l)}</b></div><div class="stat"><span>Reps</span><b>${repsOf(l)}</b></div></div>
      <div class="card"><h3>Insights</h3>${ins.map(i => `<div class="row gap" style="align-items:flex-start;margin-top:12px"><span style="font-size:18px">${i[0]}</span><p style="margin:0">${i[1]}</p></div>`).join('')}</div>
      <div class="card"><h3>Muscles worked</h3><div class="row wrap gap-s" style="margin-top:10px">${Object.entries(muscles).sort((a, b) => b[1] - a[1]).map(([m, n]) => `<span class="pill ${n >= 6 ? '' : 'gray'}">${MUSCLES[m]} · ${n % 1 ? n.toFixed(1) : n} set${n === 1 ? "" : "s"}</span>`).join('')}</div></div>
      ${l.exercises.map(e => { const ex = EX[e.exId], b = bestSetE1rm(e.sets), ser = e1rmSeries(e.exId, s.logs); return `<div class="card"><div class="row between"><h3>${esc(ex.name)}</h3>${b ? `<span class="pill gray">e1RM ${wt(b, 1)}</span>` : ''}</div>
        <table class="t" style="margin-top:6px"><tbody>${e.sets.map((x, j) => `<tr><td class="muted">${j + 1}</td><td><b>${x.w ? wt(x.w) : ex.bw ? 'Bodyweight' : '—'}</b></td><td>${x.r} ${ex.timed ? (ex.pattern === 'carry' ? 'm' : 's') : 'reps'}</td><td class="muted">${!ex.timed && estMax(x.w, x.r) ? wt(estMax(x.w, x.r), x.w < 20 ? 1 : 0) : ''}</td></tr>`).join('')}</tbody></table>
        ${ser.length >= 3 ? `<div style="margin-top:8px">${lineChart(ser.slice(-12).map(p => ({ label: p.date.slice(5).split('-').reverse().join('/'), value: wNum(p.value), tip: `${p.date}: ${wt(p.value, 1)}` })), { height: 110, fmt: v => v.toFixed(v < 30 ? 1 : 0) })}</div>` : ''}</div>`; }).join('')}
      <div class="card"><h3>Notes</h3><label class="field" style="margin-top:10px"><span>Effort (1–10)</span><div class="row gap-s wrap">${[5, 6, 7, 8, 9, 10].map(n => `<button class="fchip ${l.rpe === n ? 'on' : ''}" data-r="${n}">${n}</button>`).join('')}</div></label>
        <textarea class="input" id="notes" placeholder="How did it feel?">${esc(l.notes || '')}</textarea><button class="btn sm" id="saveN" style="margin-top:10px">Save</button></div>
      ${w ? `<a class="card row gap" href="#/workout/${w.id}">${typeChip(w.type)}<b class="grow">Planned: ${esc(w.name)}</b>${icon('chev')}</a>` : ''}
    </div>`;
  },
  mount(root, { id }) {
    $('#back', root).onclick = () => location.hash.includes('new=1') ? go('#/home') : history.back();
    let rpe = store.get().logs.find(x => x.id === id)?.rpe;
    root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { rpe = +b.dataset.r; root.querySelectorAll('[data-r]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#saveN', root).onclick = () => { store.update(st => { const l = st.logs.find(x => x.id === id); l.rpe = rpe || null; l.notes = $('#notes', root).value.trim(); }); toast('Saved.', 'ok'); };
    $('#del', root).onclick = async () => {
      if (await confirmSheet('Delete this workout?', 'It’ll be removed from your history, stats and load calculations.', 'Delete', true)) {
        store.update(st => { st.logs = st.logs.filter(x => x.id !== id); st.plan?.workouts.forEach(w => { if (w.logId === id) { w.status = 'planned'; delete w.logId; } }); });
        toast('Workout deleted.'); go('#/history');
      }
    };
  },
};
void TYPE_META;
