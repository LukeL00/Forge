import { store, newId } from '../store.js';
import { rerender, go } from '../nav.js';
import { esc, icon, dur, workoutRow, niceDate, typeChip, toast, sheet, closeSheet, confirmSheet, todayISO, wt, $ } from '../ui.js';
import { barChart } from '../charts.js';
import { iso, addDays, parseISO, mondayOf, DAY_LONG, TYPE_META, reschedule, missedWorkouts, rescheduleMissed, generatePlan, customSession, SESSION_TEMPLATES, targetLoad, fmtRest, estimateDuration } from '../engine.js';
import { EX, EXERCISES, alternatives, available, PATTERNS } from '../exercises.js';
import { currentWeek } from '../stats.js';
import { exLine } from './home.js';
import { syncRuns, easeWeek, customRun, customKinds, liftDays, easyPace, fmtPace, unitOf } from '../running.js';

let viewWeek = null;
const weekSets = (plan, w) => plan.workouts.filter(x => x.week === w.index).reduce((a, x) => a + (x.exercises || []).reduce((b, e) => b + e.sets, 0), 0);

export const planScreen = {
  tab: 'plan',
  render() {
    const s = store.get(), plan = s.plan;
    if (!plan) return `<div class="screen"><div class="topbar"><h2>Programme</h2></div><div class="card empty"><div class="em">🗓️</div><h3>No programme yet</h3><a class="btn" href="#/onboarding">Build my programme</a></div></div>`;
    const cw = currentWeek(plan);
    if (viewWeek == null || viewWeek > plan.weeks.length) viewWeek = cw ? cw.index : (todayISO() < plan.start ? 1 : plan.weeks.length);
    const wk = plan.weeks[viewWeek - 1], start = parseISO(wk.start), t = todayISO(), end = iso(addDays(start, 6));
    const wws = plan.workouts.filter(w => w.date >= wk.start && w.date <= end);
    const done = wws.filter(w => w.status === 'done').length, lifts = wws.filter(w => w.type !== 'conditioning' && w.type !== 'run'), runs = wws.filter(w => w.type === 'run');
    const running = s.profile.running;
    const missed = missedWorkouts(plan);
    const days = [0, 1, 2, 3, 4, 5, 6].map(i => {
      const d = iso(addDays(start, i)), ws = wws.filter(w => w.date === d);
      return `<div style="margin-top:14px"><div class="tiny" style="margin:0 2px 8px;${d === t ? 'color:var(--lime-d)' : ''}">${DAY_LONG[i]} · ${parseISO(d).getDate()} ${parseISO(d).toLocaleDateString('en-GB', { month: 'short' })}${d === t ? ' · Today' : ''}</div>
        ${ws.length ? ws.map(w => workoutRow(w, { showDate: false })).join('') : `<div class="rest-row">${icon('clock', 16)} Rest day <button class="linkbtn" style="margin-left:auto" data-add="${d}">+ Add</button></div>`}</div>`;
    }).join('');
    const overview = barChart(plan.weeks.map(w => ({ label: String(w.index), value: weekSets(plan, w), tip: `Week ${w.index} · ${w.phase} · ${weekSets(plan, w)} sets`, color: w.index === viewWeek ? 'var(--ink)' : w.phase === 'Deload' ? '#C9C2FF' : w.phase === 'Test week' ? 'var(--lime)' : w.phase === 'Peak' ? 'var(--lime-d)' : 'var(--accent)' })), { height: 110, highlightLast: false });
    return `<div class="screen">
      <div class="topbar"><h2>Programme</h2><a class="iconbtn" href="#/prefs" aria-label="Programme settings">${icon('gear', 20)}</a></div>
      <div class="card"><div class="row between"><b>${plan.weeks.length} weeks · ${esc(plan.split)}</b><span class="small muted">Tap a week</span></div>
        <div id="ov" style="margin-top:10px">${overview}</div>
        <div class="row gap-s wrap" style="margin-top:6px"><span class="chip" style="--c:var(--accent)"><i></i>Foundation/Build</span><span class="chip" style="--c:var(--lime-d)"><i></i>Peak</span><span class="chip" style="--c:#C9C2FF"><i></i>Deload</span></div></div>
      <a class="card row gap" href="#/running"><span class="wbar" style="background:${TYPE_META.run.color}"></span><div class="grow"><b>${running?.on ? 'Running' : 'Add running to your week'}</b><div class="small muted">${running?.on ? `${running.days.length} run${running.days.length === 1 ? '' : 's'} a week, building to ${running.target} min` : 'Runs planned around your lifting days'}</div></div>${icon('chev', 18)}</a>
      <div class="row between" style="margin:18px 0 4px">
        <button class="iconbtn" id="prevW" ${viewWeek <= 1 ? 'disabled style="opacity:.3"' : ''} aria-label="Previous week">${icon('back', 18)}</button>
        <div class="center"><div class="tiny">${esc(wk.phase)}</div><h3>Week ${wk.index} · ${start.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</h3></div>
        <button class="iconbtn" id="nextW" ${viewWeek >= plan.weeks.length ? 'disabled style="opacity:.3"' : ''} aria-label="Next week">${icon('chev', 18)}</button></div>
      <div class="card flat" style="margin-top:10px"><div class="row between small"><span>${done} of ${wws.length} sessions done</span><span class="muted">${lifts.length} lifting · ${weekSets(plan, wk)} sets${runs.length ? ` · ${runs.length} run${runs.length === 1 ? '' : 's'}` : ''}</span></div>
        <div class="bar" style="margin-top:8px"><i style="width:${wws.length ? done / wws.length * 100 : 0}%"></i></div></div>
      ${wk.phase === 'Deload' ? '<div class="note-box">Deload week: fewer sets and lighter loads. This is where your body catches up and gets stronger — don’t skip it.</div>' : ''}
      ${missed.length && cw && wk.index === cw.index ? `<button class="btn soft block sm" id="resched" style="margin:8px 0 6px">Reschedule ${missed.length} missed session${missed.length > 1 ? 's' : ''}</button>` : ''}
      ${days}
      <div class="row gap" style="margin-top:16px"><button class="btn ghost grow sm" id="ease">Make this week lighter</button><button class="btn ghost grow sm" id="regen">Rebuild programme</button></div>
    </div>`;
  },
  mount(root) {
    const s = store.get(); if (!s.plan) return;
    $('#prevW', root).onclick = () => { viewWeek--; rerender(); };
    $('#nextW', root).onclick = () => { viewWeek++; rerender(); };
    root.querySelectorAll('#ov .tap').forEach((g, i) => g.addEventListener('click', () => { viewWeek = i + 1; setTimeout(rerender, 350); }));
    const rs = $('#resched', root);
    if (rs) rs.onclick = () => { let m; store.update(st => { m = rescheduleMissed(st.plan).moved; }); toast(m ? `Moved ${m} session${m > 1 ? 's' : ''} into free days.` : 'No free days left — missed sessions skipped.', 'ok'); rerender(); };
    $('#ease', root).onclick = async () => {
      const wk = s.plan.weeks[viewWeek - 1];
      if (await confirmSheet('Make this week lighter?', 'Remaining sessions this week get ~30% fewer sets, slightly lighter loads and an extra rep in reserve. Runs get ~30% shorter. Ideal if you’re run down, sore or short on time.', 'Lighten week')) { store.update(st => easeWeek(st, wk.start, 0.7)); toast('Week lightened.', 'ok'); rerender(); }
    };
    $('#regen', root).onclick = async () => { if (await confirmSheet('Rebuild your programme?', 'Future sessions are regenerated from your current settings. Loads keep updating from your logged lifts. Completed sessions are kept.', 'Rebuild')) { rebuildPlan(); toast('Programme rebuilt.', 'ok'); rerender(); } };
    root.querySelectorAll('[data-add]').forEach(b => b.onclick = () => addSessionSheet(b.dataset.add));
  },
};

export function rebuildPlan() {
  store.update(st => {
    const t = todayISO(), kept = st.plan ? st.plan.workouts.filter(w => w.date < t || w.status !== 'planned') : [];
    const fresh = generatePlan(st.profile), keep = new Set(kept.map(w => w.date + w.name));
    fresh.workouts = [...kept, ...fresh.workouts.filter(w => !keep.has(w.date + w.name))].sort((a, b) => a.date.localeCompare(b.date));
    st.plan = fresh;
    syncRuns(st);
  });
  viewWeek = null;
}

export function addWorkout(wo, date) {
  const id = newId();
  store.update(st => {
    const w = { ...JSON.parse(JSON.stringify(wo)), id, date, status: 'planned', custom: true };
    if (!st.plan) st.plan = { id: newId(), weeks: [], workouts: [], start: date, split: 'Custom' };
    const wk = st.plan.weeks.find(x => x.start <= date && iso(addDays(parseISO(x.start), 6)) >= date);
    w.week = wk ? wk.index : null; w.phase = wk ? wk.phase : 'Custom';
    st.plan.workouts.push(w); st.plan.workouts.sort((a, b) => a.date.localeCompare(b.date));
  });
  return id;
}

function addSessionSheet(date) {
  const runs = customKinds(store.get());
  sheet(`<h3>Add a session · ${esc(niceDate(date, { full: true }))}</h3><p class="small muted">Built from your equipment and goal.</p>
    ${[...Object.entries(SESSION_TEMPLATES), ['COND', 'Conditioning & mobility'], ...Object.entries(runs)].map(([k, l]) => `<button class="opt" data-k="${k}"><span class="grow"><b>${l}</b></span>${icon('plus', 18)}</button>`).join('')}
    <p class="small muted center">Or browse the <a class="linkbtn" href="#/explore" data-close>workout library</a></p>`, {
    onMount(el) { el.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; addWorkout(runs[k] ? customRun(store.get(), k) : customSession(k, store.get().profile), date); closeSheet(); toast('Session added.', 'ok'); rerender(); }); },
  });
}

// How a planned run sits next to that day's and the next day's lifting, plus a pace guide.
function runTip(w, s) {
  const d = parseISO(w.date), mon = iso(mondayOf(d)), i = (d.getDay() + 6) % 7, lifts = liftDays(s.plan, mon);
  const tomorrow = i < 6 ? lifts[i + 1] : liftDays(s.plan, iso(addDays(d, 1)))[0], pace = ['easy', 'long'].includes(w.run.kind) && easyPace(s.runs);
  return [
    lifts[i] ? 'You lift today too. Lift first, and leave a few hours before you run if you can.' : tomorrow === 'legs' ? 'Legs are tomorrow, so keep this one easy on yourself.' : '',
    pace ? `Your recent easy pace is about ${fmtPace(pace, unitOf(s))}.` : '',
  ].filter(Boolean).join(' ');
}

// ---------- workout detail ----------
export const workoutScreen = {
  tab: 'plan',
  render({ id }) {
    const s = store.get(), w = s.plan?.workouts.find(x => x.id === id);
    if (!w) return `<div class="screen"><div class="topbar"><a class="iconbtn" href="#/plan">${icon('back')}</a></div><div class="card empty"><h3>Session not found</h3><p class="muted">It may have been removed when the programme was rebuilt.</p><a class="btn" href="#/plan">Back to programme</a></div></div>`;
    const m = TYPE_META[w.type] || TYPE_META.custom, log = w.logId && s.logs.find(l => l.id === w.logId);
    const sets = (w.exercises || []).reduce((a, e) => a + e.sets, 0), isRun = w.type === 'run', run = isRun && s.runs.find(r => r.id === w.logId);
    const near = isRun && w.status === 'planned' ? runTip(w, s) : '';
    return `<div class="screen">
      <div class="topbar"><button class="iconbtn" onclick="history.back()" aria-label="Back">${icon('back')}</button><span class="grow"></span><button class="iconbtn" id="more" aria-label="More">•••</button></div>
      <div class="wd-hero" style="--c:${m.color}"><div class="row gap-s wrap">${typeChip(w.type)}<span class="chip">${esc(niceDate(w.date))}</span>${w.status !== 'planned' ? `<span class="pill">${w.status === 'done' ? 'Completed' : 'Skipped'}</span>` : ''}</div>
        <h1>${esc(w.name)}</h1>
        <div class="wd-stats">${isRun ? '' : `<div><span>Exercises</span><b>${w.exercises?.length || '—'}</b></div><div><span>Sets</span><b>${sets || '—'}</b></div>`}<div><span>Time</span><b>${dur(w.durationMin)}</b></div></div></div>
      ${w.notes ? `<div class="note-box" style="margin-bottom:14px">${esc(w.notes)}</div>` : ''}
      ${near ? `<div class="note-box" style="margin-bottom:14px">${near}</div>` : ''}
      <div class="card"><div class="phase-step"><span class="n">1</span><div><b>Warm-up</b><p>${esc(w.warmup)}</p></div></div>
        ${w.main ? `<div class="phase-step"><span class="n" style="background:var(--lime)">2</span><div><b>Main</b><p>${esc(w.main)}</p></div></div>` : ''}</div>
      ${(w.exercises || []).map((e, i) => { const ex = EX[e.exId]; return `<div class="ex-card"><div class="ex-head"><span class="n" style="width:30px;height:30px;border-radius:50%;background:${e.role === 'main' ? 'var(--lime)' : 'var(--bg)'};display:grid;place-items:center;font-weight:800;font-size:13px;flex-shrink:0">${i + 1}</span>
          <div class="grow"><h3>${esc(ex.name)}</h3><div class="tgt">${exLine(e, s)} · rest ${fmtRest(e.rest)}${e.test ? '' : ` · ${e.rir} in reserve`}</div></div>
          ${w.status === 'planned' ? `<button class="iconbtn" data-swap="${i}" aria-label="Swap exercise" style="width:36px;height:36px">${icon('swap', 16)}</button>` : ''}</div>
          <details><summary class="small muted" style="cursor:pointer">How to do it</summary><ul class="small" style="margin:8px 0 0;padding-left:18px;line-height:1.6">${ex.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ul></details></div>`; }).join('')}
      ${w.finisher ? `<div class="card flat"><b>Finisher</b><p class="small" style="margin:4px 0 0">${esc(w.finisher.replace('Finisher: ', ''))}</p></div>` : ''}
      <div class="card"><div class="phase-step"><span class="n">✓</span><div><b>Cool-down</b><p>${esc(w.cooldown)}</p></div></div></div>
      ${log ? `<a class="card row gap" href="#/session/${log.id}"><span class="iconbtn" style="background:var(--lime);box-shadow:none">${icon('check', 18)}</span><div class="grow"><b>Logged</b><div class="small muted">View session summary</div></div>${icon('chev')}</a>` : ''}
      ${run ? `<a class="card row gap" href="#/run/${run.id}"><span class="iconbtn" style="background:var(--lime);box-shadow:none">${icon('check', 18)}</span><div class="grow"><b>Logged</b><div class="small muted">View run</div></div>${icon('chev')}</a>` : ''}
      ${run ? '' : w.status === 'planned' ? `${isRun ? `<a class="start-run" href="#/run/log/${w.id}"><span class="dot">${icon('check', 18)}</span>LOG THIS RUN</a>` : ''}${w.exercises?.length ? `<button class="start-run" id="go"><span class="dot">${icon('play', 18)}</span>START WORKOUT</button>` : ''}
        <div class="row gap">${isRun ? '' : '<button class="btn ghost grow sm" id="quick">Mark complete</button>'}<button class="btn ghost grow sm" id="move">Move</button><button class="btn ghost grow sm" id="skip">Skip</button></div>`
        : `<button class="btn ghost block" id="undo">${w.status === 'done' ? 'Mark as not done' : 'Restore session'}</button>`}
    </div>`;
  },
  mount(root, { id }) {
    const s = store.get(), w = s.plan?.workouts.find(x => x.id === id); if (!w) return;
    const g = $('#go', root); if (g) g.onclick = () => go(`#/log/${w.id}`);
    const q = $('#quick', root);
    if (q) q.onclick = async () => {
      if (!w.exercises?.length) { store.update(st => { st.plan.workouts.find(x => x.id === id).status = 'done'; }); toast('Session complete.', 'ok'); return rerender(); }
      if (await confirmSheet('Mark complete without logging?', 'Your weights won’t be recorded, so loads can’t auto-progress from this session. Use Start workout to log sets.', 'Mark complete')) { store.update(st => { st.plan.workouts.find(x => x.id === id).status = 'done'; }); toast('Marked complete.', 'ok'); rerender(); }
    };
    const mv = $('#move', root); if (mv) mv.onclick = () => moveSheet(w);
    const sk = $('#skip', root); if (sk) sk.onclick = async () => { if (await confirmSheet('Skip this session?', 'It’ll be marked as skipped. Missing one session won’t cost you strength.', 'Skip')) { store.update(st => { st.plan.workouts.find(x => x.id === id).status = 'skipped'; }); rerender(); } };
    const un = $('#undo', root); if (un) un.onclick = () => { store.update(st => { st.plan.workouts.find(x => x.id === id).status = 'planned'; }); rerender(); };
    root.querySelectorAll('[data-swap]').forEach(b => b.onclick = () => swapSheet(w, +b.dataset.swap));
    $('#more', root).onclick = () => sheet(`<h3>${esc(w.name)}</h3>
      ${w.type === 'run' ? '' : '<button class="btn ghost block" id="addEx">Add an exercise</button>'}
      <button class="btn ghost block" id="mvB" style="margin-top:10px">Move to another day</button>
      <button class="btn block danger" id="delB" style="margin-top:10px">Delete session</button>`, {
      onMount(el) {
        const ax = el.querySelector('#addEx'); if (ax) ax.onclick = () => { closeSheet(); setTimeout(() => addExerciseSheet(w), 260); };
        el.querySelector('#mvB').onclick = () => { closeSheet(); setTimeout(() => moveSheet(w), 260); };
        el.querySelector('#delB').onclick = async () => { closeSheet(); if (await confirmSheet('Delete this session?', 'This removes it from your programme.', 'Delete', true)) { store.update(st => { st.plan.workouts = st.plan.workouts.filter(x => x.id !== id); }); toast('Session deleted.'); go('#/plan'); } };
      },
    });
  },
};

export function swapSheet(w, i, onDone) {
  const kit = store.get().profile.kit || [], cur = w.exercises[i], alts = alternatives(cur.exId, kit);
  sheet(`<h3>Swap ${esc(EX[cur.exId].name)}</h3><p class="small muted">Same movement pattern, using your equipment.</p>
    ${alts.length ? alts.map(a => `<button class="opt" data-ex="${a.id}"><span class="grow"><b>${esc(a.name)}</b><small>${a.muscles.map(m => m[0].toUpperCase() + m.slice(1)).join(', ')}</small></span></button>`).join('') : '<p class="muted">No alternatives with your equipment.</p>'}`, {
    onMount(el) {
      el.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => {
        if (onDone) { onDone(b.dataset.ex); closeSheet(); return; }
        store.update(st => { const x = st.plan.workouts.find(y => y.id === w.id).exercises[i]; const nx = EX[b.dataset.ex]; x.exId = nx.id; if (nx.bw || nx.iso || !(nx.main || nx.anchor)) x.pct = null; if (nx.timed) x.reps = '30-45 s'; });
        closeSheet(); toast('Exercise swapped.', 'ok'); rerender();
      });
    },
  });
}

export function addExerciseSheet(w, onPick) {
  const kit = store.get().profile.kit || [];
  const list = EXERCISES.filter(e => available(e, kit));
  const groups = Object.keys(PATTERNS).filter(p => list.some(e => e.pattern === p));
  sheet(`<h3>Add an exercise</h3><input class="input" id="exq" placeholder="Search exercises" style="margin-bottom:10px">
    <div id="exl">${groups.map(p => `<div class="tiny" style="margin:12px 0 6px">${PATTERNS[p]}</div>${list.filter(e => e.pattern === p).map(e => `<button class="opt" data-ex="${e.id}" data-n="${esc(e.name.toLowerCase())}" style="padding:12px 14px;margin-bottom:6px"><b class="grow">${esc(e.name)}</b>${icon('plus', 16)}</button>`).join('')}`).join('')}</div>`, {
    onMount(el) {
      el.querySelector('#exq').oninput = e => { const q = e.target.value.toLowerCase(); el.querySelectorAll('[data-n]').forEach(b => { b.style.display = b.dataset.n.includes(q) ? '' : 'none'; }); };
      el.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => {
        const ex = EX[b.dataset.ex];
        const item = { exId: ex.id, sets: 3, reps: ex.timed ? '30-45 s' : ex.bw ? '8-12' : '8-12', pct: null, rir: 2, rest: 90, role: 'acc' };
        if (onPick) { onPick(item); closeSheet(); return; }
        store.update(st => { const x = st.plan.workouts.find(y => y.id === w.id); x.exercises = x.exercises || []; x.exercises.push(item); x.durationMin = estimateDuration(x); });
        closeSheet(); toast(`${ex.name} added.`, 'ok'); rerender();
      });
    },
  });
}

function moveSheet(w) {
  const base = mondayOf(parseISO(w.date) < new Date() ? new Date() : parseISO(w.date));
  const opts = Array.from({ length: 14 }, (_, i) => iso(addDays(base, i))).filter(d => d >= todayISO());
  const plan = store.get().plan;
  sheet(`<h3>Move session</h3><div style="max-height:50dvh;overflow:auto">${opts.map(d => { const busy = plan.workouts.filter(x => x.date === d && x.id !== w.id); return `<button class="opt" data-d="${d}"><span class="grow"><b>${esc(niceDate(d, { full: true }))}</b><small>${busy.length ? esc(busy.map(b => b.name).join(', ')) : 'Free'}</small></span>${d === w.date ? '<span class="pill gray">Current</span>' : ''}</button>`; }).join('')}</div>
    <label class="field" style="margin-top:8px"><span>Or choose a date</span><input type="date" class="input" id="mvDate" min="${todayISO()}"></label>`, {
    onMount(el) {
      const doMove = d => { const busy = plan.workouts.some(x => x.date === d && x.id !== w.id && x.type !== 'conditioning'); store.update(st => reschedule(st.plan, w.id, d)); closeSheet(); toast(`Moved to ${niceDate(d, { full: true })}${busy ? ' — that day already has a session' : ''}.`, busy ? '' : 'ok'); rerender(); };
      el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => doMove(b.dataset.d));
      el.querySelector('#mvDate').onchange = e => e.target.value && doMove(e.target.value);
    },
  });
}
void targetLoad; void wt;
