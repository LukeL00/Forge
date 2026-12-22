// Reads a workout written as plain text, e.g. one sent by Claude:
//   Forge workout
//   Name: Shoulders
//   Date: 2026-12-22
//   Lateral raise: 5kg x12, 7kg x12
import { iso, parseISO } from './engine.js';
import { EX, EXERCISES, mapName } from './exercises.js';

const LB = 2.20462;
const SET = /^(?:(\d+(?:\.\d+)?)\s*(kg|lbs?)?\s*[x×*]|[x×*])?\s*(\d+)\s*(?:reps?|secs?|s|m)?$/i;

// "7kg x12" → { w: 7, r: 12 }. Weight is always returned in kg; null if it can't be read.
function parseSet(text, units) {
  const m = text.trim().match(SET); if (!m || !(+m[3] > 0)) return null;
  const w = +(m[1] || 0), lb = m[2] ? /^lb/i.test(m[2]) : units === 'lb';
  return { w: lb ? w / LB : w, r: +m[3], done: true };
}
const findExercise = name => EXERCISES.find(e => e.name.toLowerCase() === name.toLowerCase())?.id || mapName(name);

export function parseWorkoutText(text, { units = 'kg', today = iso(new Date()) } = {}) {
  const out = { name: 'Workout', date: today, notes: '', exercises: [], problems: [] };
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
export function savePasted(state, w, now = new Date()) {
  const id = pasteId(w), i = state.logs.findIndex(l => l.id === id), old = state.logs[i];
  const time = w.date === iso(now) ? now.toTimeString().slice(0, 5) : '12:00';
  const log = {
    id, date: old?.date || `${w.date}T${time}`, workoutId: null, name: w.name, type: 'custom', source: 'paste',
    durationSec: 0, rpe: old?.rpe ?? null, notes: w.notes || old?.notes || '', exercises: w.exercises,
  };
  if (old) state.logs[i] = log; else state.logs.push(log);
  return log;
}
