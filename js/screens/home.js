import { store, backupDue } from '../store.js';
import { rerender } from '../nav.js';
import { esc, icon, dur, workoutRow, niceDate, typeChip, toast, todayISO, wt, vol } from '../ui.js';
import { ring } from '../charts.js';
import { iso, addDays, parseISO, mondayOf, missedWorkouts, rescheduleMissed, DAY_NAMES, targetLoad } from '../engine.js';
import { EX } from '../exercises.js';
import { exportBackup } from './profile.js';
import { weekStreak, currentWeek, daysTo, volumeOf, doneSets } from '../stats.js';

export function greeting() { const h = new Date().getHours(); return h < 5 ? 'Good evening' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
export function todaysWorkout(plan) {
  if (!plan) return null;
  const ws = plan.workouts.filter(w => w.date === todayISO());
  return ws.find(w => w.type !== 'conditioning' && w.type !== 'run' && w.status === 'planned') || ws.find(w => w.type === 'run' && w.status === 'planned') || ws.find(w => w.status === 'planned') || ws[0] || null;
}
export function exLine(e, s) {
  const t = targetLoad(e, s.profile, s.logs), ex = EX[e.exId];
  return `${e.sets} × ${esc(e.reps)}${t ? ` · ${wt(t.kg)}${ex.equip.some(o => o.includes('dumbbell')) && !ex.equip.some(o => o.includes('barbell')) ? ' each' : ''}${t.note === 'added' ? ' added' : ''}` : ''}`;
}

// At most one nudge at a time, so Home stays about training.
function nudge(s) {
  const box = (title, sub, act, no) => `<div class="card flat"><b>${title}</b><div class="small muted" style="margin:2px 0 12px">${sub}</div><div class="row gap">${act}<button class="btn sm ghost" id="${no}">Not now</button></div></div>`;
  const p = s.profile, due = backupDue(s);
  if (due) return box('Back up your training', `${due.fresh} workout${due.fresh === 1 ? '' : 's'} since your last backup. They’re only on this phone.`, '<button class="btn sm" id="bkGo">Back up now</button>', 'bkNo');
  if ((p.kit || []).includes('dumbbell') && !p.dumbbells?.length && !(Date.now() < Date.parse(s.settings.dbSnooze))) return box('Set your dumbbell weights', 'So Forge only suggests weights you can actually make.', '<a class="btn sm" href="#/dumbbells">Set weights</a>', 'dbNo');
  return '';
}

export const home = {
  tab: 'home',
  render() {
    const s = store.get(), p = s.profile, plan = s.plan, t = todayISO();
    const today = todaysWorkout(plan), wk = currentWeek(plan);
    const mon = iso(mondayOf(new Date())), sun = iso(addDays(mondayOf(new Date()), 6));
    const also = plan && today ? plan.workouts.filter(w => w.date === t && w.id !== today.id && w.status !== 'skipped') : [], inWeek = l => l.date.slice(0, 10) >= mon && l.date.slice(0, 10) <= sun;
    const weekRuns = s.runs.filter(inWeek), weekRides = s.rides.filter(inWeek);
    const weekLogs = s.logs.filter(inWeek);
    const weekW = plan ? plan.workouts.filter(w => w.date >= mon && w.date <= sun && w.type !== 'conditioning') : [];
    const doneCount = weekW.filter(w => w.status === 'done').length;
    const missed = plan ? missedWorkouts(plan) : [];
    const upcoming = plan ? plan.workouts.filter(w => w.date > t && w.status === 'planned').slice(0, 3) : [];
    const testDays = plan?.testDate ? daysTo(plan.testDate) : null;
    const planOver = plan && plan.workouts.length && t > plan.workouts.at(-1).date;
    const strip = DAY_NAMES.map((d, i) => {
      const di = iso(addDays(mondayOf(new Date()), i)), ws = weekW.filter(w => w.date === di), did = [...weekLogs, ...weekRuns, ...weekRides].some(l => l.date.slice(0, 10) === di);
      const cls = ws.some(w => w.status === 'done') || did ? 'done' : ws.some(w => w.status === 'planned' && di < t) ? 'missed' : ws.length ? 'has' : '';
      return `<div class="wday">${d[0]}<span class="d ${cls} ${di === t ? 'today' : ''}">${parseISO(di).getDate()}</span></div>`;
    }).join('');

    return `<div class="screen">
      <div class="row between" style="margin:6px 0 18px">
        <div><div class="tiny">${new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</div><h1 style="font-size:30px;margin-top:4px">${greeting()}, ${esc(p.name)}</h1></div>
        <a href="#/profile" class="avatar" style="width:46px;height:46px;font-size:18px" aria-label="Profile">${esc((p.name || '?')[0].toUpperCase())}</a></div>
      ${!plan ? `<div class="card center"><h3>No programme yet</h3><p class="muted">Answer a few questions and we’ll build one around your goal.</p><a class="btn" href="#/onboarding">Create my programme</a></div>` : ''}
      ${planOver ? `<div class="card lime"><h3>Block complete 🎉</h3><p>You finished this programme. Rebuild for your next block — loads will start from your latest lifts.</p><a class="btn" href="#/prefs">Start next block</a></div>` : ''}
      ${localStorage.getItem('forge:active') ? `<a class="card row gap" href="#/log" style="background:var(--lime)"><span style="font-size:24px">⏱️</span><div class="grow"><b>Workout in progress</b><div class="small">Tap to resume</div></div>${icon('chev')}</a>` : ''}
      ${missed.length ? `<div class="card flat row gap" style="background:#FFF4DF;border-color:#FFE2A8"><div class="grow"><b>${missed.length} missed session${missed.length > 1 ? 's' : ''}</b><div class="small muted">${esc(missed.map(m => m.name).slice(0, 2).join(', '))}${missed.length > 2 ? '…' : ''}</div></div><button class="btn sm" id="fixMissed">Reschedule</button></div>` : ''}
      ${nudge(s)}
      ${plan && !planOver ? `<div class="card ink">
        <div class="row between"><span class="chip">${wk ? `${esc(wk.phase)} · Week ${wk.index} of ${plan.weeks.length}` : 'Programme'}</span>${today ? typeChip(today.type) : ''}</div>
        ${today ? `<a href="#/workout/${today.id}" style="display:block;margin-top:14px"><div class="muted small">Today${today.status === 'done' ? ' · completed ✓' : ''}</div>
            <h2 style="font-size:26px;margin:4px 0 4px;color:#fff">${esc(today.name)}</h2><div class="small" style="color:#D7D9DF">${esc(today.focus)} · ${dur(today.durationMin)}</div>
            ${today.type === 'run' ? `<div class="small" style="margin-top:12px;color:#D7D9DF">${esc(today.main)}</div>` : ''}${today.exercises?.length ? `<div style="margin-top:12px">${today.exercises.slice(0, 4).map(e => `<div class="row between small" style="padding:5px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span>${esc(EX[e.exId].name)}</span><span style="color:#D7D9DF">${exLine(e, s)}</span></div>`).join('')}${today.exercises.length > 4 ? `<div class="small muted" style="margin-top:6px">+${today.exercises.length - 4} more</div>` : ''}</div>` : ''}</a>`
        : `<div style="margin-top:14px"><div class="muted small">Today</div><h2 style="font-size:26px;margin:4px 0 6px;color:#fff">Rest day</h2><p class="muted" style="margin:0">Muscle is built while you recover. ${upcoming[0] ? `Next: <b style="color:#fff">${esc(upcoming[0].name)}</b> ${esc(niceDate(upcoming[0].date).toLowerCase())}.` : ''}</p></div>`}
        ${also.map(w => `<a href="#/workout/${w.id}" class="row gap" style="margin-top:14px;padding:12px 14px;border-radius:14px;background:rgba(255,255,255,.08)"><div class="grow"><div class="muted small">Also today${w.status === 'done' ? ' · completed ✓' : ''}</div><b>${esc(w.name)}</b><div class="small" style="color:#D7D9DF">${esc(w.focus)} · ${dur(w.durationMin)}</div></div>${icon('chev', 18)}</a>`).join('')}
        <div class="weekstrip">${strip}</div></div>` : ''}
      <button class="start-run" id="startW"><span class="dot">${icon('play', 18)}</span>${today?.status === 'planned' && today.type === 'run' ? 'LOG TODAY’S RUN' : today && today.status === 'planned' && today.exercises?.length ? 'START WORKOUT' : 'START A WORKOUT'}</button>
      <a class="btn ghost block" href="#/paste" style="margin-bottom:10px">Paste workout</a>
      <div class="row gap" style="margin-bottom:14px"><a class="btn ghost grow" href="#/run/log" style="padding:15px 10px">Log a run</a><a class="btn ghost grow" href="#/ride/log" style="padding:15px 10px">Log a ride</a></div>
      <div class="grid2">
        <div class="card" style="margin:0;display:flex;align-items:center;gap:12px">${ring(weekW.length ? doneCount / weekW.length : 0, { size: 84, stroke: 9, label: `${doneCount}/${weekW.length}` })}
          <div><div class="tiny">Sessions</div><b style="font-size:20px">this week</b></div></div>
        <div class="grid2" style="gap:10px">
          <div class="stat"><span>Sets</span><b>${weekLogs.reduce((a, l) => a + doneSets(l), 0)}</b></div>
          <div class="stat"><span>Streak</span><b>${weekStreak([...s.logs, ...s.runs, ...s.rides])}<small style="font-size:13px;font-weight:600"> wk</small></b></div>
          <div class="stat" style="grid-column:span 2"><span>Volume this week</span><b>${vol(weekLogs.reduce((a, l) => a + volumeOf(l), 0))}</b></div></div>
        ${weekRuns.length || p.running?.on ? `<a href="#/progress" class="stat row between" style="grid-column:span 2"><span>Running this week</span><b style="margin:0">${Math.round(weekRuns.reduce((a, r) => a + r.durationSec, 0) / 60)} min</b></a>` : ''}
        ${weekRides.length ? `<a href="#/progress" class="stat row between" style="grid-column:span 2"><span>Cycling this week</span><b style="margin:0">${Math.round(weekRides.reduce((a, r) => a + r.durationSec, 0) / 60)} min</b></a>` : ''}</div>
      ${testDays != null && testDays >= 0 ? `<a class="card lime" href="#/test" style="display:block;margin-top:14px"><div class="row between"><div><div class="tiny" style="color:#5A1A00">${esc(p.testName || 'Test day')}</div>
        <div class="countdown"><span class="big-num">${testDays}</span><b>day${testDays === 1 ? '' : 's'} to go</b></div></div>${icon('chev')}</div><div class="small" style="margin-top:6px">${esc(niceDate(plan.testDate, { full: true, year: true }))} · attempts &amp; peaking plan</div></a>` : ''}
      ${upcoming.length ? `<div class="section-title"><h3>Up next</h3><a href="#/plan">Full programme</a></div>${upcoming.map(w => workoutRow(w)).join('')}` : ''}
      <a class="card row gap" href="#/coach" style="margin-top:14px"><span class="iconbtn" style="background:var(--accent);color:#fff;box-shadow:none">${icon('coach', 20)}</span>
        <div class="grow"><b>Ask your coach</b><div class="small muted">“What weight should I use today?”</div></div>${icon('chev')}</a>
    </div>`;
  },
  mount(root) {
    const s = store.get();
    root.querySelector('#startW').onclick = () => { const w = todaysWorkout(s.plan); location.hash = w?.type === 'run' && w.status === 'planned' ? `#/run/log/${w.id}` : w && w.status === 'planned' && w.exercises?.length ? `#/log/${w.id}` : '#/log'; };
    const on = (id, f) => { const b = root.querySelector(id); if (b) b.onclick = f; };
    const snooze = key => () => { store.update(st => { st.settings[key] = addDays(new Date(), 7).toISOString(); }); rerender(); };
    on('#bkGo', () => { exportBackup(); rerender(); }); on('#bkNo', snooze('backupSnooze')); on('#dbNo', snooze('dbSnooze'));
    const fm = root.querySelector('#fixMissed');
    if (fm) fm.onclick = () => {
      let moved, skipped;
      store.update(st => { ({ moved, skipped } = rescheduleMissed(st.plan)); });
      toast(moved ? `Moved ${moved} session${moved > 1 ? 's' : ''} into this week${skipped ? `, skipped ${skipped}` : ''}.` : 'No free days left this week — marked as skipped.', 'ok'); rerender();
    };
  },
};
