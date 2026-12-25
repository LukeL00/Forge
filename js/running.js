// Running: plans runs around lifting days, adapts them to what gets logged, and works out running stats.
import { iso, parseISO, addDays, mondayOf, scaleWeek, fmtTime } from './engine.js';
import { EX } from './exercises.js';

export const KM_PER_MILE = 1.609344;
export const RUN_KINDS = { easy: 'Easy run', long: 'Long run', runwalk: 'Run/walk', tempo: 'Tempo run', intervals: 'Intervals' };
export const FEELS = { easy: 'Easy', right: 'About right', hard: 'Too hard' };
export const START_OPTIONS = { 0: 'I’m new to running', 10: '10 minutes', 20: '20 minutes', 30: '30 minutes', 45: '45 minutes', 60: '60 minutes' };
export const TARGET_OPTIONS = [30, 45, 60, 90];
export const DEFAULT_RUNNING = { on: false, days: [], auto: true, perWeek: 2, longest: 10, target: 30, unit: 'km', setAt: '' };

// ---------- fitness level ----------
// One number: 0–7 is a run/walk step, 20 and up is the longest easy run in minutes.
const STEPS = [[1, 1.5, 8], [1.5, 2, 6], [2, 2, 5], [3, 2, 4], [5, 2.5, 3], [6, 2, 3], [8, 2, 2], [10, 2, 2]]; // run min, walk min, rounds
const startLevel = longest => longest >= 20 ? longest : longest >= 10 ? 4 : 0;
export const nextLevel = (level, target) => level < STEPS.length - 1 ? level + 1 : level < 20 ? 20 : Math.max(Math.min(level, target), Math.min(target, Math.round(level * 1.1)));
const savedMs = r => r.savedAt || Date.parse(r.date) || 0;

// The level a logged run proves: the planned one if at least 90% of it was done, otherwise what was actually run without stopping.
function levelOf(r) {
  const min = r.durationSec / 60, planned = r.plannedMin && min >= r.plannedMin * 0.9 ? r.level : null;
  if (r.kind === 'runwalk') return planned ?? null;
  const ran = r.kind !== 'tempo' && r.kind !== 'intervals' && min >= 20 ? Math.floor(min) : null;
  return planned == null && ran == null ? null : Math.max(planned ?? 0, ran ?? 0);
}

// Level for this week: goes up only after last week's was managed, holds after a "too hard", and eases off after a long gap.
export function currentLevel(running, runs = [], today = new Date()) {
  const set = Date.parse(running.setAt) || 0, monday = iso(mondayOf(today));
  const recent = runs.filter(r => r.date.slice(0, 10) >= iso(addDays(today, -28)) && savedMs(r) >= set).map(r => ({ r, level: levelOf(r) })).filter(x => x.level != null);
  if (!recent.length) {
    const base = startLevel(running.longest);
    const stale = set && set < +addDays(today, -28) && !runs.some(r => r.date.slice(0, 10) >= iso(addDays(today, -28)));
    return Math.min(running.target, !stale ? base : base >= 20 ? Math.max(20, Math.round(base * 0.7)) : Math.max(0, base - 2));
  }
  const top = Math.max(...recent.map(x => x.level));
  const last = recent.filter(x => x.level === top).sort((a, b) => a.r.date.localeCompare(b.r.date)).at(-1).r, day = last.date.slice(0, 10);
  const ready = last.feel !== 'hard' && day < monday && day >= iso(addDays(today, -21));
  return Math.min(running.target, ready ? nextLevel(top, running.target) : top);
}

// ---------- fitting runs around lifting ----------
const LEG = new Set(['squat', 'hinge', 'lunge', 'glute']);
export const isLift = w => w.type !== 'run' && w.type !== 'conditioning';
export const isLegDay = w => (w.exercises || []).some(e => LEG.has(EX[e.exId]?.pattern));
// What each day of a week holds: 'legs', 'lift' or null (Mon–Sun).
export function liftDays(plan, weekStart) {
  return Array.from({ length: 7 }, (_, i) => {
    const ws = (plan?.workouts || []).filter(w => w.date === iso(addDays(parseISO(weekStart), i)) && isLift(w) && w.status !== 'skipped');
    return ws.some(isLegDay) ? 'legs' : ws.length ? 'lift' : null;
  });
}
const around = (d, n) => (d + n + 7) % 7;
const apart = (a, b) => Math.min(Math.abs(a - b), 7 - Math.abs(a - b));
// Cost of a demanding run (long or fast) on a day.
const hardCost = (d, lifts) => (lifts[d] === 'legs' ? 4 : lifts[d] ? 2 : 0) + (lifts[around(d, 1)] === 'legs' ? 3 : 0) + (lifts[around(d, -1)] === 'legs' ? 1 : 0);

export function assignRoles(days, lifts) {
  let best = null;
  for (const long of days) for (const quality of days.length >= 3 ? days.filter(d => d !== long) : [null]) {
    const cost = hardCost(long, lifts) - (long >= 5 ? 0.5 : 0) + (quality == null ? 0 : hardCost(quality, lifts) + (apart(long, quality) === 1 ? 3 : 0));
    if (!best || cost < best.cost) best = { cost, long, quality };
  }
  return Object.fromEntries(days.map(d => [d, d === best.long ? 'long' : d === best.quality ? 'quality' : 'easy']));
}
export function suggestDays(n, lifts) {
  let best = null;
  const visit = (from, picked) => {
    if (picked.length === n) {
      const roles = assignRoles(picked, lifts);
      let cost = 0;
      for (const d of picked) cost += (lifts[d] === 'legs' ? 4 : lifts[d] ? 2 : 0) + (roles[d] === 'easy' ? 0 : hardCost(d, lifts)) + (picked.includes(around(d, 1)) ? 1.5 : 0) - (d >= 5 ? 0.3 : 0);
      if (![0, 1, 2, 3, 4, 5, 6].some(d => !lifts[d] && !picked.includes(d))) cost += 3; // keep one full rest day if possible
      if (!best || cost < best.cost - 1e-9) best = { cost, days: [...picked] };
      return;
    }
    for (let d = from; d < 7; d++) visit(d + 1, [...picked, d]);
  };
  visit(0, []);
  return best.days;
}
// A normal week's lifting: the first full week still ahead, or the lifting days in the profile.
export function typicalLifts(plan, profile, today = new Date()) {
  const next = liftDays(plan, iso(addDays(mondayOf(today), 7)));
  return next.some(Boolean) ? next : next.map((_, i) => (profile.preferredDays || []).includes(i) ? 'lift' : null);
}

// ---------- building a run ----------
const mins = m => m === 1 ? '1 min' : m % 1 ? `${Math.floor(m) ? Math.floor(m) + ' min ' : ''}30 s` : `${m} min`;
const EASY_FOCUS = 'Easy, able to chat';
export function buildRun(role, level, { deload = false, ease = 1, weekIndex = 0 } = {}) {
  const f = (deload ? 0.7 : 1) * ease, full = f === 1;
  const make = (kind, focus, durationMin, warmup, main, cooldown, notes = '') => ({
    type: 'run', name: `${RUN_KINDS[kind]}${deload ? ' · Easy week' : ''}`, focus, exercises: [], warmup, main, cooldown, notes, durationMin: Math.round(durationMin),
    run: { role, kind, ...(ease !== 1 ? { ease } : {}), level: full && (kind === 'runwalk' || kind === 'long') ? level : null },
  });
  if (level < STEPS.length) {
    const [run, walk, n0] = STEPS[level], n = Math.max(2, Math.round(n0 * f));
    return make('runwalk', `${n} × ${mins(run)} running`, 10 + n * run + (n - 1) * walk, '5 min brisk walk.',
      `${n} rounds: run ${mins(run)}, then walk ${mins(walk)}. Skip the last walk. Run slowly enough to talk in full sentences.`, '5 min easy walk.', 'If a run feels too long, walk early and carry on with the next round.');
  }
  const long = Math.max(15, Math.round(level * f)), easy = Math.max(15, Math.round(level * 0.7 * f));
  if (role === 'quality' && level >= 30 && full) {
    const big = level >= 40;
    if (weekIndex % 2) return big
      ? make('intervals', '6 × 2 min fast', 37, '10 min easy.', '6 rounds: run 2 min fast (8 out of 10 effort), then jog 2 min very easy. Skip the last jog.', '5 min easy.', 'Aim for the same speed on every round.')
      : make('intervals', '6 × 1 min fast', 27, '8 min easy.', '6 rounds: run 1 min fast (8 out of 10 effort), then jog 90 s very easy. Skip the last jog.', '5 min easy.', 'Aim for the same speed on every round.');
    return big
      ? make('tempo', '2 × 8 min steady-hard', 33, '10 min easy.', 'Run 8 min at a pace where you can only say a few words. Jog 2 min, then repeat once.', '5 min easy.', 'It should feel controlled, not like a race.')
      : make('tempo', '2 × 5 min steady-hard', 25, '8 min easy.', 'Run 5 min at a pace where you can only say a few words. Jog 2 min, then repeat once.', '5 min easy.', 'It should feel controlled, not like a race.');
  }
  const kind = role === 'long' ? 'long' : 'easy', total = kind === 'long' ? long : easy;
  return make(kind, EASY_FOCUS, total, 'Walk briskly or jog very slowly for the first few minutes.',
    `Run ${total} min in total at a pace where you can talk in full sentences. Slow down on hills.`, 'Walk for 3–5 min.', kind === 'long' ? 'Your longest run of the week. Going slowly is the point.' : '');
}

// ---------- plan upkeep ----------
const isAuto = w => w.type === 'run' && w.status === 'planned' && !w.custom;
let seq = 0;
const uid = () => `run-${Date.now().toString(36)}-${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// Update the length of every upcoming run from the current level. Days, moves and skips stay as they are.
export function tuneRuns(state, today = new Date()) {
  const { plan } = state, running = state.profile.running;
  if (!plan || !running?.on) return;
  const t = iso(today), monday = iso(mondayOf(today));
  let level = currentLevel(running, state.runs, today), first = true;
  for (const wk of plan.weeks) {
    if (wk.start < monday) continue;
    const deload = wk.phase === 'Deload';
    if (!first && !deload) level = nextLevel(level, running.target);
    first = false;
    const end = iso(addDays(parseISO(wk.start), 6));
    for (const w of plan.workouts) if (isAuto(w) && w.date >= wk.start && w.date <= end && w.date >= t) Object.assign(w, buildRun(w.run.role, level, { deload, ease: w.run.ease || 1, weekIndex: wk.index }));
  }
  plan.runsTuned = monday;
}

// Lay out runs across the rest of the plan. Lifting sessions, finished runs and runs added by hand aren't touched.
export function syncRuns(state, today = new Date()) {
  const { plan, profile } = state, running = profile.running;
  if (!plan) return;
  const t = iso(today), monday = iso(mondayOf(today));
  plan.workouts = plan.workouts.filter(w => !(isAuto(w) && w.date >= t));
  if (!running?.on) return;
  // Runs replace the generic conditioning days.
  plan.workouts = plan.workouts.filter(w => !(w.type === 'conditioning' && w.status === 'planned' && !w.custom && w.date >= t));
  if (running.auto || !running.days?.length) running.days = suggestDays(running.perWeek, typicalLifts(plan, profile, today));
  for (const wk of plan.weeks) {
    if (wk.start < monday || wk.phase === 'Test week') continue;
    const dates = Array.from({ length: 7 }, (_, i) => iso(addDays(parseISO(wk.start), i)));
    const roles = assignRoles(running.days, liftDays(plan, wk.start));
    const there = plan.workouts.filter(w => w.type === 'run' && dates.includes(w.date));
    let left = running.days.length - there.filter(w => w.status !== 'planned').length;
    // Later days first, so a week that's already under way keeps the right number of runs.
    for (const d of [...running.days].sort((a, b) => b - a)) {
      if (left <= 0 || dates[d] < t || there.some(w => w.date === dates[d])) continue;
      plan.workouts.push({ ...buildRun(roles[d], 20), id: uid(), date: dates[d], week: wk.index, phase: wk.phase, status: 'planned' });
      left--;
    }
  }
  plan.workouts.sort((a, b) => a.date.localeCompare(b.date));
  tuneRuns(state, today);
}
export const needsTuning = (state, today = new Date()) => !!(state.profile?.running?.on && state.plan && state.plan.runsTuned !== iso(mondayOf(today)));

// "Make this week lighter" for lifting and running together.
export function easeWeek(state, weekStart, factor) {
  const { plan } = state, end = iso(addDays(parseISO(weekStart), 6));
  scaleWeek(plan, weekStart, factor);
  for (const w of plan.workouts) if (w.type === 'run' && w.status === 'planned' && w.date >= weekStart && w.date <= end) w.run.ease = +((w.run.ease || 1) * factor).toFixed(2);
  tuneRuns(state);
}
// One-off runs that can be added by hand. Someone still on run/walk only has the one kind.
export const customKinds = state => currentLevel({ ...DEFAULT_RUNNING, ...state.profile.running }, state.runs) < 20 ? { easy: 'Run/walk' } : { easy: 'Easy run', long: 'Long run', quality: 'Faster run' };
export function customRun(state, role) {
  const level = currentLevel({ ...DEFAULT_RUNNING, ...state.profile.running }, state.runs);
  return buildRun(role, role === 'quality' && level >= 20 ? Math.max(30, level) : level);
}

// ---------- logging ----------
// data: { date, time, kind, km, durationSec, feel, notes }. Edits the run when id is given; ticks off workoutId.
export function saveRun(state, data, { id = null, workoutId = null, source = 'manual', now = new Date() } = {}) {
  state.runs ||= [];
  const i = state.runs.findIndex(r => r.id === id), old = state.runs[i];
  const planned = state.plan?.workouts.find(w => w.id === workoutId && w.type === 'run');
  const link = planned ? { workoutId, plannedMin: planned.durationMin, level: planned.run.level } : { workoutId: null, plannedMin: null, level: null };
  if (old && planned && old.workoutId === workoutId) Object.assign(link, { plannedMin: old.plannedMin, level: old.level });
  const time = old?.date.slice(0, 10) === data.date ? old.date.slice(11) : data.date === iso(now) ? now.toTimeString().slice(0, 5) : '12:00';
  const run = {
    id: id || uid(), type: 'run', name: RUN_KINDS[data.kind], exercises: [], date: `${data.date}T${time}`, kind: data.kind, km: data.km || 0, durationSec: data.durationSec,
    feel: data.feel || null, notes: data.notes || '', source: old?.source || source, savedAt: old?.savedAt || now.getTime(), ...link,
  };
  if (old) state.runs[i] = run; else state.runs.push(run);
  for (const w of state.plan?.workouts || []) {
    if (w === planned) { w.status = 'done'; w.logId = run.id; }
    else if (w.type === 'run' && w.logId === run.id) { w.status = 'planned'; delete w.logId; }
  }
  tuneRuns(state, now);
  return run;
}
export function deleteRun(state, id) {
  state.runs = state.runs.filter(r => r.id !== id);
  for (const w of state.plan?.workouts || []) if (w.type === 'run' && w.logId === id) { w.status = 'planned'; delete w.logId; }
  tuneRuns(state);
}
// Planned runs a logged run could tick off: that week's, preferring the same day.
export function runMatches(state, date, linkedId = null) {
  const mon = iso(mondayOf(parseISO(date))), sun = iso(addDays(parseISO(mon), 6));
  const options = (state.plan?.workouts || []).filter(w => w.type === 'run' && (w.id === linkedId || (w.status === 'planned' && w.date >= mon && w.date <= sun)));
  return { options, selected: (options.find(w => w.id === linkedId) || options.find(w => w.date === date))?.id || null };
}

// ---------- formatting & stats ----------
export const unitOf = s => s.profile.running?.unit || 'km';
export const toUnit = (km, unit) => unit === 'mi' ? km / KM_PER_MILE : km;
export const fromDist = (v, unit) => unit === 'mi' ? v * KM_PER_MILE : v;
export const fmtDist = (km, unit) => `${+toUnit(km, unit).toFixed(2)} ${unit}`;
export const paceOf = r => r.km > 0 && r.durationSec > 0 ? r.durationSec / r.km : null; // seconds per km
export const fmtPace = (secPerKm, unit) => secPerKm ? `${fmtTime(unit === 'mi' ? secPerKm * KM_PER_MILE : secPerKm)} /${unit}` : '–';
export const isSteady = r => r.kind === 'easy' || r.kind === 'long';
const day = r => r.date.slice(0, 10);

// Middle pace of recent easy running, as a guide for the next easy run.
export function easyPace(runs, today = new Date()) {
  const p = runs.filter(r => isSteady(r) && paceOf(r) && day(r) >= iso(addDays(today, -42))).map(paceOf).sort((a, b) => a - b);
  return p.length >= 2 ? p[Math.floor(p.length / 2)] : null;
}
export function runWeeks(runs, n = 12, end = new Date()) {
  const last = mondayOf(end);
  return Array.from({ length: n }, (_, k) => {
    const start = iso(addDays(last, -7 * (n - 1 - k))), stop = iso(addDays(parseISO(start), 6)), rs = runs.filter(r => day(r) >= start && day(r) <= stop);
    return { start, count: rs.length, km: rs.reduce((a, r) => a + r.km, 0), sec: rs.reduce((a, r) => a + r.durationSec, 0) };
  });
}
export function runBests(runs) {
  const top = (list, f) => list.reduce((b, r) => !b || f(r) > f(b) ? r : b, null);
  return { longest: top(runs, r => r.durationSec), furthest: top(runs.filter(r => r.km > 0), r => r.km), fastest: top(runs.filter(r => r.km >= 3), r => -paceOf(r)) };
}
