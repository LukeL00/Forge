// Derived analytics from training logs and plan.
import { iso, parseISO, addDays, mondayOf, estMax, daysBetween } from './engine.js';
import { EX } from './exercises.js';

export const sortedLogs = logs => [...logs].sort((a, b) => b.date.localeCompare(a.date));
const day = l => l.date.slice(0, 10);
const isCardio = l => l.type === 'run' || l.type === 'ride';
export const doneSets = l => l.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0);
export const volumeOf = l => l.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).reduce((b, s) => b + (s.w || 0) * (s.r || 0), 0), 0);
export const repsOf = l => l.exercises.reduce((a, e) => a + e.sets.filter(s => s.done).reduce((b, s) => b + (s.r || 0), 0), 0);

export function weekTotals(logs, nWeeks = 12, end = new Date()) {
  const lastMon = mondayOf(end), out = [];
  for (let i = nWeeks - 1; i >= 0; i--) {
    const s = iso(addDays(lastMon, -7 * i)), e = iso(addDays(lastMon, -7 * i + 6));
    const ls = logs.filter(l => day(l) >= s && day(l) <= e);
    out.push({ start: s, volume: ls.reduce((a, l) => a + volumeOf(l), 0), sets: ls.reduce((a, l) => a + doneSets(l), 0), count: ls.length, sec: ls.reduce((a, l) => a + (l.durationSec || 0), 0) });
  }
  return out;
}
export function monthTotals(logs, nMonths = 6, end = new Date()) {
  const out = [];
  for (let i = nMonths - 1; i >= 0; i--) {
    const d = new Date(end.getFullYear(), end.getMonth() - i, 1), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const ls = logs.filter(l => l.date.startsWith(key));
    out.push({ label: d.toLocaleDateString('en-GB', { month: 'short' }), volume: ls.reduce((a, l) => a + volumeOf(l), 0), count: ls.length });
  }
  return out;
}
export function weekStreak(logs, today = new Date()) {
  const w = weekTotals(logs, 104, today); let n = 0, i = w.length - 1;
  if (w[i].count === 0) i--;
  for (; i >= 0 && w[i].count > 0; i--) n++;
  return n;
}
export const bestSetE1rm = sets => Math.max(0, ...sets.filter(s => s.done && s.w > 0).map(s => estMax(s.w, s.r)));

const sameW = (a, b) => Math.abs((a || 0) - (b || 0)) < 0.05;
const loadedSets = (exId, logs) => logs.flatMap(l => l.exercises.filter(x => x.exId === exId).flatMap(x => x.sets.filter(s => s.done && s.w > 0 && s.r > 0).map(s => ({ w: s.w, r: s.r, date: day(l) }))));
// Most reps ever done at each weight, heaviest first.
export function repRecords(exId, logs) {
  const out = [];
  for (const s of loadedSets(exId, [...logs].sort((a, b) => a.date.localeCompare(b.date)))) {
    const b = out.find(x => sameW(x.w, s.w));
    if (!b) out.push({ ...s }); else if (s.r > b.r) Object.assign(b, { r: s.r, date: s.date });
  }
  return out.sort((a, b) => b.w - a.w);
}

export function e1rmSeries(exId, logs) {
  return [...logs].sort((a, b) => a.date.localeCompare(b.date)).map(l => {
    const e = l.exercises.find(x => x.exId === exId); if (!e) return null;
    const v = bestSetE1rm(e.sets); return v ? { date: day(l), value: v } : null;
  }).filter(Boolean);
}

export function personalRecords(logs) {
  const best = new Map();
  for (const l of [...logs].sort((a, b) => a.date.localeCompare(b.date))) for (const e of l.exercises) {
    const v = bestSetE1rm(e.sets), heavy = Math.max(0, ...e.sets.filter(s => s.done).map(s => s.w || 0)), reps = Math.max(0, ...e.sets.filter(s => s.done).map(s => s.r || 0));
    const b = best.get(e.exId) || { exId: e.exId, e1rm: 0, heavy: 0, reps: 0 };
    if (v > b.e1rm) { b.e1rm = v; b.date = day(l); b.logId = l.id; }
    if (heavy > b.heavy) b.heavy = heavy;
    if (reps > b.reps) b.reps = reps;
    best.set(e.exId, b);
  }
  return [...best.values()].filter(b => b.e1rm || b.reps);
}

// PRs set in a given log: more reps at a weight used before, or an estimated 1RM above everything before it.
export function prsIn(log, logs) {
  const before = logs.filter(l => l.date < log.date && l.id !== log.id), out = [];
  for (const e of log.exercises) {
    const v = bestSetE1rm(e.sets); if (!v) {
      const r = Math.max(0, ...e.sets.filter(s => s.done).map(s => s.r || 0));
      const prev = Math.max(0, ...before.flatMap(l => l.exercises.filter(x => x.exId === e.exId).flatMap(x => x.sets.filter(s => s.done && !s.w).map(s => s.r || 0))));
      if (EX[e.exId]?.bw && r > prev && prev > 0) out.push({ exId: e.exId, kind: 'reps', value: r, prev });
      continue;
    }
    const prev = Math.max(0, ...before.flatMap(l => l.exercises.filter(x => x.exId === e.exId).map(x => bestSetE1rm(x.sets))));
    if (EX[e.exId]?.timed) continue;
    const old = loadedSets(e.exId, before);
    const rep = repRecords(e.exId, [{ ...log, exercises: [e] }]).map(s => ({ ...s, prev: Math.max(0, ...old.filter(o => sameW(o.w, s.w)).map(o => o.r)) }))
      .find(s => s.prev > 0 && s.r > s.prev && !old.some(o => o.w > s.w && o.r >= s.r));
    if (rep) out.push({ exId: e.exId, kind: 'repsAt', w: rep.w, value: rep.r, prev: rep.prev });
    if (prev > 0 && v > prev + 0.1 && !(rep && Math.abs(estMax(rep.w, rep.r) - v) < 0.01)) out.push({ exId: e.exId, kind: 'e1rm', value: v, prev });
  }
  return out;
}

export function muscleSets(logs, days = 7, today = new Date()) {
  const cutoff = iso(addDays(today, -days + 1)), out = {};
  for (const l of logs) if (day(l) >= cutoff) for (const e of l.exercises) {
    const ex = EX[e.exId]; if (!ex) continue;
    const n = e.sets.filter(s => s.done).length;
    ex.muscles.forEach((m, i) => { out[m] = (out[m] || 0) + n * (i === 0 ? 1 : 0.5); });
  }
  return out;
}

export function completion(plan, today = new Date()) {
  if (!plan) return { rate: null, done: 0, total: 0 };
  const t = iso(today), past = plan.workouts.filter(w => w.date < t || w.status !== 'planned');
  const done = past.filter(w => w.status === 'done').length;
  return { rate: past.length ? done / past.length : null, done, total: past.length };
}
export function heatCells(logs, nWeeks = 12, today = new Date()) {
  const start = addDays(mondayOf(today), -7 * (nWeeks - 1)), m = new Map(), cells = [];
  for (const l of logs) m.set(day(l), (m.get(day(l)) || 0) + (isCardio(l) ? l.durationSec / 180 : doneSets(l)));
  const what = d => { const ls = logs.filter(l => day(l) === d), sets = ls.reduce((a, l) => a + doneSets(l), 0), mins = type => Math.round(ls.reduce((a, l) => a + (l.type === type ? l.durationSec : 0), 0) / 60), run = mins('run'), ride = mins('ride'); return [sets && `${sets} sets`, run && `${run} min run`, ride && `${ride} min ride`].filter(Boolean).join(', ') || 'rest'; };
  for (let i = 0; i < nWeeks * 7; i++) {
    const d = iso(addDays(start, i)), v = m.get(d) || 0;
    cells.push({ date: d, km: v, future: d > iso(today), label: `${parseISO(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${what(d)}` });
  }
  return cells;
}
export const consistency = (logs, n = 12) => weekTotals(logs, n).filter(w => w.count > 0).length / n;
export function totals(logs) {
  return { volume: logs.reduce((a, l) => a + volumeOf(l), 0), sets: logs.reduce((a, l) => a + doneSets(l), 0), count: logs.length, sec: logs.reduce((a, l) => a + (l.durationSec || 0), 0) };
}
export function currentWeek(plan, today = new Date()) {
  if (!plan) return null; const t = iso(today);
  return plan.weeks.find(w => w.start <= t && iso(addDays(parseISO(w.start), 6)) >= t) || null;
}
export const daysTo = date => daysBetween(new Date(), parseISO(date));
