// Reads a workout written as plain text, e.g. one sent by Claude:
//   Forge workout
//   Name: Shoulders
//   Date: 2026-12-22
//   Lateral raise: 5kg x12, 7kg x12
//   Run: 5.2km in 31:20, easy
//   Ride: 10km in 25:00
import { saveRun, runMatches, KM_PER_MILE } from './running.js';
import { saveRide, validRide } from './riding.js';
import { iso, parseISO, addDays, mondayOf } from './engine.js';
import { EX, EXERCISES, mapName } from './exercises.js';

const LB = 2.20462;
const SET = /^(?:(\d+(?:\.\d+)?)\s*(kg|lbs?)?\s*[x×*]|[x×*])?\s*(\d+)\s*(?:reps?|secs?|s|m)?$/i;

// "7kg x12" → { w: 7, r: 12 }. Weight is always returned in kg; null if it can't be read.
function parseSet(text, units) {
  const m = text.trim().match(SET); if (!m || !(+m[3] > 0)) return null;
  const w = +(m[1] || 0), lb = m[2] ? /^lb/i.test(m[2]) : units === 'lb';
  return { w: lb ? w / LB : w, r: +m[3], done: true };
}
// "5km in 28:30", "10 min" or "3 miles 27:00" → { km, durationSec }, with 0 for anything missing.
function parseEffort(val) {
  const d = val.match(/(\d+(?:\.\d+)?)\s*(km|kilomet\w+|mi|miles?)\b/i), rest = d ? val.replace(d[0], ' ') : val;
  const c = rest.match(/(?:(\d+):)?(\d+):(\d\d)\b/), h = rest.match(/(\d+)\s*h/i), m = rest.match(/(\d+(?:\.\d+)?)\s*m(?:in\w*)?\b/i);
  const durationSec = c ? (+c[1] || 0) * 3600 + +c[2] * 60 + +c[3] : Math.round((h ? +h[1] * 3600 : 0) + (m ? +m[1] * 60 : 0));
  return { km: d ? +d[1] * (/^k/i.test(d[2]) ? 1 : KM_PER_MILE) : 0, durationSec };
}
const RUN_KIND = [[/interval/i, 'intervals'], [/tempo/i, 'tempo'], [/walk/i, 'runwalk'], [/long/i, 'long']];
function parseRun(key, val) {
  const { km, durationSec } = parseEffort(val);
  if (durationSec < 60 || durationSec > 864e2 || (km && (durationSec / km < 120 || durationSec / km > 3600))) return null;
  return { km, durationSec, kind: RUN_KIND.find(([re]) => re.test(`${key} ${val}`))?.[1] || 'easy' };
}
const RIDE = /^(?:(?:stationary|exercise|indoor|spin)\s+)?(?:bike|bike ride|ride|cycle|cycling)$/i;
const findExercise = name => EXERCISES.find(e => e.name.toLowerCase() === name.toLowerCase())?.id || mapName(name);

export function parseWorkoutText(text, { units = 'kg', today = iso(new Date()) } = {}) {
  const out = { name: 'Workout', date: today, notes: '', exercises: [], run: null, ride: null, problems: [] };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/^[\s>*•-]+/, '').trim();
    if (!line || /^```/.test(line) || /^forge workout$/i.test(line)) continue;
    const i = line.indexOf(':');
    if (i < 1) { out.problems.push(`Couldn’t read “${line}”.`); continue; }
    const key = line.slice(0, i).trim(), val = line.slice(i + 1).trim();
    if (/^name$/i.test(key)) { out.name = val || out.name; continue; }
    if (/^notes?$/i.test(key)) { out.notes = val; continue; }
    if (/^date$/i.test(key)) {
      if (!/^\d{4}-\d\d-\d\d$/.test(val) || iso(parseISO(val)) !== val) out.problems.push(`“${val}” isn’t a date like 2026-12-22.`);
      else if (val > today) out.problems.push(`${val} is in the future.`);
      else out.date = val;
      continue;
    }
    if (/^(?:(?:easy|long|tempo|interval)\s+)?(?:run|jog)$|^run\s*\/\s*walk$|^intervals$/i.test(key)) {
      const run = parseRun(key, val);
      if (!run) out.problems.push(`Couldn’t read the run: “${val}”. Write it like “5km in 28:30” or “10 min”.`);
      else if (out.run) out.problems.push('Paste one run at a time.');
      else out.run = run;
      continue;
    }
    if (RIDE.test(key)) {
      const ride = parseEffort(val);
      if (!validRide(ride.km, ride.durationSec)) out.problems.push(`Couldn’t read the ride: “${val}”. Write it like “10km in 25:00” or “30 min”.`);
      else if (out.ride) out.problems.push('Paste one ride at a time.');
      else out.ride = ride;
      continue;
    }
    const exId = findExercise(key);
    if (!exId || !EX[exId]) { out.problems.push(`Forge has no exercise called “${key}”.`); continue; }
    const sets = val.split(',').map(s => parseSet(s, units));
    if (sets.some(s => !s)) { out.problems.push(`Couldn’t read the sets for ${key}: “${val}”.`); continue; }
    const e = out.exercises.find(x => x.exId === exId);
    if (e) e.sets.push(...sets); else out.exercises.push({ exId, sets });
  }
  return out;
}

// One pasted workout per day and name, so pasting a longer version later updates it instead of duplicating it.
export const pasteId = w => `paste-${w.date}-${w.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
// Same kind of session: at least half the pasted exercises train a muscle the planned one is built around.
const similar = (planned, w) => {
  const main = new Set(planned.exercises.map(e => EX[e.exId]?.muscles[0]));
  return w.exercises.filter(e => main.has(EX[e.exId].muscles[0])).length * 2 >= w.exercises.length;
};
// Planned sessions a pasted workout could count as: anything still to do that week, plus the one it's already linked to.
export function planMatches(state, w) {
  const linked = state.logs.find(l => l.id === pasteId(w))?.workoutId || null;
  const mon = iso(mondayOf(parseISO(w.date))), sun = iso(addDays(parseISO(mon), 6));
  const options = (state.plan?.workouts || []).filter(x => x.id === linked || (x.status === 'planned' && x.exercises?.length && x.type !== 'test' && x.date >= mon && x.date <= sun));
  const pick = options.find(x => x.id === linked) || options.find(x => x.date === w.date && similar(x, w));
  return { options, selected: pick?.id || null };
}
// A pasted run is kept separately from the lifting, one per day and name.
export const pasteRunId = w => `${pasteId(w)}-run`;
export const pastedRunMatches = (state, w) => runMatches(state, w.date, state.runs?.find(r => r.id === pasteRunId(w))?.workoutId || null);
export const savePastedRun = (state, w, { workoutId = null, now = new Date() } = {}) => {
  const old = state.runs?.find(r => r.id === pasteRunId(w));
  return saveRun(state, { ...w.run, date: w.date, feel: old?.feel, notes: w.notes || old?.notes || '' }, { id: pasteRunId(w), workoutId, source: 'paste', now });
};
export const pasteRideId = w => `${pasteId(w)}-ride`;
export const savePastedRide = (state, w, { now = new Date() } = {}) => {
  const old = state.rides?.find(r => r.id === pasteRideId(w));
  return saveRide(state, { ...w.ride, date: w.date, feel: old?.feel, notes: w.notes || old?.notes || '' }, { id: pasteRideId(w), source: 'paste', now });
};
export function savePasted(state, w, { workoutId = null, now = new Date() } = {}) {
  const id = pasteId(w), i = state.logs.findIndex(l => l.id === id), old = state.logs[i];
  const planned = state.plan?.workouts.find(x => x.id === workoutId);
  const time = w.date === iso(now) ? now.toTimeString().slice(0, 5) : '12:00';
  const log = {
    id, date: old?.date || `${w.date}T${time}`, workoutId: planned?.id || null, name: w.name, type: planned?.type || 'custom', source: 'paste', savedAt: now.getTime(),
    durationSec: 0, rpe: old?.rpe ?? null, notes: w.notes || old?.notes || '', exercises: w.exercises,
  };
  if (old) state.logs[i] = log; else state.logs.push(log);
  // Tick off the planned session, and release any other one this workout was linked to before.
  for (const x of state.plan?.workouts || []) {
    if (x === planned) { x.status = 'done'; x.logId = id; }
    else if (x.logId === id) { x.status = 'planned'; delete x.logId; }
  }
  return log;
}
