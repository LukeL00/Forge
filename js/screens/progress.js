import { store } from '../store.js';
import { rerender } from '../nav.js';
import { esc, icon, niceDate, wt, wNum, vol, bigNum, U, dur, $ } from '../ui.js';
import { barChart, lineChart, ring, heatmap } from '../charts.js';
import { parseISO, MAIN_LIFTS, LIFT_LABEL, e1rmFor, strengthLevel, TYPE_META } from '../engine.js';
import { EX, MUSCLES } from '../exercises.js';
import { runProgress, runRow } from './running.js';
import { rideProgress, rideRow } from './riding.js';
import { unitOf } from '../running.js';
import { weekTotals, monthTotals, personalRecords, completion, heatCells, consistency, totals, weekStreak, sortedLogs, e1rmSeries, muscleSets, volumeOf, doneSets } from '../stats.js';

let range = 12, liftSel = null, view = null;
const lbl = d => parseISO(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric' });

export const progress = {
  tab: 'progress',
  render() {
    const s = store.get(), logs = s.logs, p = s.profile;
    const showRuns = s.runs.length || p.running?.on, showRides = s.rides.length > 0;
    const views = [['lift', 'Strength'], showRuns && ['run', 'Running'], showRides && ['ride', 'Cycling']].filter(Boolean), has = k => views.some(([v]) => v === k);
    const mode = has(view) ? view : logs.length || views.length === 1 ? 'lift' : s.runs.length || !showRides ? 'run' : 'ride';
    const tabs = views.length > 1 ? `<div class="seg" id="view" style="margin-bottom:12px">${views.map(([k, l]) => `<button data-v="${k}" class="${mode === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : '';
    const ranges = `<div class="seg" id="rng" style="margin-bottom:16px">${[[4, '4 wk'], [12, '12 wk'], [26, '6 mo'], [52, '1 yr']].map(([n, l]) => `<button data-n="${n}" class="${range === n ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    if (mode === 'run') return `<div class="screen"><div class="topbar"><h2>Progress</h2><a class="iconbtn" href="#/history" aria-label="Training history">${icon('clock', 20)}</a></div>${tabs}${s.runs.length ? ranges : ''}${runProgress(s, range)}</div>`;
    if (mode === 'ride') return `<div class="screen"><div class="topbar"><h2>Progress</h2><a class="iconbtn" href="#/history" aria-label="Training history">${icon('clock', 20)}</a></div>${tabs}${ranges}${rideProgress(s, range)}</div>`;
    if (!logs.length) return `<div class="screen"><div class="topbar"><h2>Progress</h2></div>${tabs}<div class="card empty"><div class="em">📊</div><h3>No workouts yet</h3><p class="muted">Log your first workout and your strength analytics will appear here.</p><a class="btn" href="#/log">Start a workout</a><p class="small muted" style="margin-top:16px">Moving from another app? <a class="linkbtn" href="#/imports">Import from Strong or Hevy</a></p></div></div>`;
    const wk = weekTotals(logs, range), inRange = logs.filter(l => l.date.slice(0, 10) >= wk[0].start), tt = totals(inRange);
    const recs = personalRecords(logs).filter(r => r.e1rm).sort((a, b) => b.date.localeCompare(a.date));
    const tracked = [...new Set(logs.flatMap(l => l.exercises.map(e => e.exId)))].filter(id => !EX[id]?.timed && e1rmSeries(id, logs).length);
    if (!liftSel || !tracked.includes(liftSel)) liftSel = Object.values(MAIN_LIFTS).find(id => tracked.includes(id)) || tracked[0];
    const ser = liftSel ? e1rmSeries(liftSel, logs) : [];
    const ms = muscleSets(logs, 7), comp = completion(s.plan), all = [...logs, ...s.runs, ...s.rides], cons = consistency(all, range);
    return `<div class="screen">
      <div class="topbar"><h2>Progress</h2><a class="iconbtn" href="#/history" aria-label="Training history">${icon('clock', 20)}</a></div>
      ${tabs}${ranges}
      <div class="grid3" style="margin-bottom:14px">
        <div class="stat"><span>Workouts</span><b>${tt.count}</b><span>${(tt.count / range).toFixed(1)}/wk</span></div>
        <div class="stat"><span>Volume</span><b>${bigNum(wNum(tt.volume))}</b><span>${U()} lifted</span></div>
        <div class="stat"><span>Sets</span><b>${tt.sets}</b><span>${Math.round(tt.sec / 3600)} h total</span></div></div>

      ${liftSel ? `<div class="card"><div class="row between"><h3>Strength trend</h3><span class="small muted">estimated 1RM</span></div>
        <div class="chips" style="margin:12px -18px 10px">${tracked.slice(0, 12).map(id => `<button class="fchip ${id === liftSel ? 'on' : ''}" data-lift="${id}">${esc(EX[id].name)}</button>`).join('')}</div>
        ${lineChart(ser.slice(-24).map(pt => ({ label: lbl(pt.date), value: wNum(pt.value), tip: `${lbl(pt.date)}: ${wt(pt.value, 1)}` })), { fmt: v => v.toFixed(v < 30 ? 1 : 0), color: 'var(--lime)' })}
        ${ser.length >= 2 ? `<p class="small muted" style="margin:8px 0 0">${ser.at(-1).value >= ser[0].value ? '▲' : '▼'} ${wt(Math.abs(ser.at(-1).value - ser[0].value), 1)} since ${esc(niceDate(ser[0].date, { full: true }))}</p>` : ''}</div>` : ''}

      <div class="card"><div class="row between"><h3>Weekly volume</h3><span class="small muted">${U()} lifted</span></div><div style="margin-top:12px">${barChart(wk.map(w => ({ label: lbl(w.start), value: wNum(w.volume), tip: `w/c ${lbl(w.start)}: ${vol(w.volume)} · ${w.sets} sets · ${w.count} workouts` })), { height: 150, color: 'var(--accent)' })}</div></div>

      <div class="card"><div class="row between"><h3>Sets per muscle</h3><span class="small muted">last 7 days</span></div><p class="small muted" style="margin:4px 0 10px">10–20 hard sets per muscle per week is the sweet spot for growth.</p>
        ${Object.keys(MUSCLES).filter(m => m !== 'forearms').map(m => { const n = ms[m] || 0; return `<div class="row gap" style="margin:7px 0"><span style="width:84px" class="small">${MUSCLES[m]}</span><div class="bar grow" style="height:12px"><i style="width:${Math.min(100, n / 20 * 100)}%;background:${n >= 10 ? 'var(--ok)' : n >= 5 ? 'var(--accent)' : 'var(--muted)'}"></i></div><b class="small" style="width:30px;text-align:right">${n % 1 ? n.toFixed(1) : n}</b></div>`; }).join('')}</div>

      <div class="grid2">
        <div class="card center" style="margin:0"><div class="tiny" style="margin-bottom:8px">Plan completion</div>${ring(comp.rate ?? 0, { size: 104, label: comp.rate == null ? '–' : Math.round(comp.rate * 100) + '%', sub: `${comp.done}/${comp.total} done` })}</div>
        <div class="card center" style="margin:0"><div class="tiny" style="margin-bottom:8px">Consistency</div>${ring(cons, { size: 104, label: Math.round(cons * 100) + '%', sub: 'weeks trained' })}</div></div>

      <div class="card" style="margin-top:14px"><div class="row between"><h3>Training calendar</h3><span class="pill">${weekStreak(all)}-week streak</span></div><div style="margin-top:12px">${heatmap(heatCells(all, Math.min(range, 16)))}</div></div>
      <div class="card"><h3>Workouts per week</h3><div style="margin-top:12px">${barChart(wk.map(w => ({ label: lbl(w.start), value: w.count, tip: `${w.count} workout${w.count === 1 ? '' : 's'}` })), { height: 110, color: 'var(--lime)' })}</div></div>
      <div class="card"><h3>Monthly volume</h3><div style="margin-top:12px">${barChart(monthTotals(logs, range <= 12 ? 6 : 12).map(m => ({ label: m.label, value: wNum(m.volume), tip: `${m.label}: ${vol(m.volume)} · ${m.count} workouts` })), { height: 120, color: '#C9C2FF' })}</div></div>

      <div class="card ink"><h3 style="color:#fff">Strength levels</h3><p class="muted small" style="margin:4px 0 10px">${p.bodyweight ? `Estimated 1RM relative to your bodyweight (${wt(p.bodyweight, 1)})` : 'Add your bodyweight in Profile to see strength levels'}</p>
        ${Object.entries(MAIN_LIFTS).map(([k, id]) => { const e = e1rmFor(id, p, logs, 26), lv = e && strengthLevel(k, e.kg, p); return `<div class="kv" style="border-color:rgba(255,255,255,.1)"><span>${LIFT_LABEL[k]}</span><span><b>${e ? wt(e.kg, 0) : '–'}</b>${e?.est ? ' <span class="muted small">est.</span>' : ''}${lv ? ` <span class="pill" style="margin-left:6px">${lv.level} · ${lv.ratio.toFixed(2)}×</span>` : ''}</span></div>`; }).join('')}</div>

      <div class="section-title"><h3>Personal records</h3><span class="small muted">best estimated 1RM</span></div>
      <div class="list">${recs.length ? recs.slice(0, 15).map(r => `<a class="li" href="#/session/${r.logId}"><span class="ic">🏆</span><span class="tx"><b>${esc(EX[r.exId]?.name || r.exId)}</b><small>${esc(niceDate(r.date, { full: true, year: true }))} · heaviest ${wt(r.heavy)}</small></span><b>${wt(r.e1rm, r.e1rm < 30 ? 1 : 0)}</b></a>`).join('') : '<div class="li"><span class="tx"><small>Log weighted sets to start setting records.</small></span></div>'}</div>
    </div>`;
  },
  mount(root) {
    root.querySelectorAll('#rng [data-n]').forEach(b => b.onclick = () => { range = +b.dataset.n; rerender(); });
    root.querySelectorAll('#view [data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; rerender(); });
    root.querySelectorAll('[data-lift]').forEach(b => b.onclick = () => { liftSel = b.dataset.lift; rerender(); });
  },
};

const monthLine = ls => {
  const runs = ls.filter(l => l.type === 'run').length, rides = ls.filter(l => l.type === 'ride').length, lifts = ls.length - runs - rides;
  return [lifts && `${lifts} workout${lifts === 1 ? '' : 's'} · ${vol(ls.reduce((a, l) => a + volumeOf(l), 0))}`, runs && `${runs} run${runs === 1 ? '' : 's'}`, rides && `${rides} ride${rides === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
};
export const historyScreen = {
  tab: 'profile',
  render() {
    const s = store.get(), logs = sortedLogs([...s.logs, ...s.runs, ...s.rides]), byMonth = new Map();
    for (const l of logs) { const k = l.date.slice(0, 7); if (!byMonth.has(k)) byMonth.set(k, []); byMonth.get(k).push(l); }
    return `<div class="screen"><div class="topbar"><button class="iconbtn" onclick="history.back()">${icon('back')}</button><h2>Training history</h2><a class="iconbtn" href="#/log" aria-label="New workout">${icon('plus', 20)}</a></div>
      ${!logs.length ? `<div class="card empty"><div class="em">🏋️</div><h3>Nothing logged yet</h3><a class="btn" href="#/log">Start a workout</a></div>` : ''}
      ${[...byMonth.entries()].map(([k, ls]) => `<div class="section-title"><h3>${parseISO(k + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h3><span class="small muted">${monthLine(ls)}</span></div>
        ${ls.map(l => l.type === 'run' ? runRow(l, unitOf(s)) : l.type === 'ride' ? rideRow(l, unitOf(s)) : `<a class="wrow" href="#/session/${l.id}"><span class="wbar" style="background:${(TYPE_META[l.type] || TYPE_META.custom).color}"></span><div class="wbody"><div class="wdate">${esc(niceDate(l.date.slice(0, 10)))}</div><div class="wname">${esc(l.name)}</div><div class="wmeta">${l.exercises.length} exercises · ${doneSets(l)} sets · ${vol(volumeOf(l))}${l.durationSec ? ` · ${dur(l.durationSec / 60)}` : ''}</div></div>${icon('chev', 18)}</a>`).join('')}`).join('')}
    </div>`;
  },
};
void $;
