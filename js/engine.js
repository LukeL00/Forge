// Strength science: e1RM, load prescription and programme generation.
import { EX, pickExercise, canLoad, usesDumbbells } from './exercises.js';

export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const GOAL_LABEL = { strength: 'Get stronger', muscle: 'Build muscle', general: 'General fitness', fatloss: 'Lose fat & get fit', calisthenics: 'Bodyweight mastery', powerlifting: 'Peak for a 1RM test or meet' };
export const MAIN_LIFTS = { squat: 'back-squat', bench: 'bench', deadlift: 'deadlift', ohp: 'ohp' };
export const LIFT_LABEL = { squat: 'Squat', bench: 'Bench press', deadlift: 'Deadlift', ohp: 'Overhead press' };

export const TYPE_META = {
  strength: { label: 'Strength session', color: '#FF5A1F' },
  hypertrophy: { label: 'Hypertrophy session', color: '#7A5CFF' },
  general: { label: 'Full-body session', color: '#1F8FFF' },
  circuit: { label: 'Metabolic session', color: '#E0245E' },
  skill: { label: 'Bodyweight session', color: '#0FA37F' },
  deload: { label: 'Deload session', color: '#8C93A3' },
  test: { label: 'Test day', color: '#121417' },
  conditioning: { label: 'Conditioning & mobility', color: '#FFB020' },
  run: { label: 'Run', color: '#0B9BB5' },
  ride: { label: 'Ride', color: '#D9822B' },
  custom: { label: 'Custom session', color: '#3B3F48' },
};

// ---------- dates ----------
export const iso = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
export const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const dow = d => (new Date(d).getDay() + 6) % 7;
export const mondayOf = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, -dow(x)); };
export const daysBetween = (a, b) => Math.round((parseISO(iso(b)) - parseISO(iso(a))) / 864e5);

// ---------- strength maths ----------
export const epley = (w, r) => r <= 0 || w <= 0 ? 0 : r === 1 ? w : w * (1 + r / 30);
// Epley up to 12 reps, then a flatter curve: high-rep sets count towards trends without inflating them.
export const MAX_EST_REPS = 30;
export const estMax = (w, r) => r <= 12 ? epley(w, r) : w <= 0 || r > MAX_EST_REPS ? 0 : w * (1.4 + (r - 12) / 45);
export const repsAt = (pct) => Math.max(1, Math.round(30 * (1 / pct - 1))); // reps possible at % of 1RM
export const pctFor = reps => 1 / (1 + reps / 30);
export function roundLoad(kg, ex, units = 'kg') {
  const step = units === 'lb' ? (ex?.equip?.[0]?.includes('dumbbell') ? 5 : 5) / 2.20462 : ex?.equip?.[0]?.includes('dumbbell') ? 2 : ex?.equip?.[0]?.includes('barbell') ? 2.5 : 2.5;
  return Math.max(0, Math.round(kg / step) * step);
}

// ---------- dumbbells ----------
// profile.dumbbells lists what one dumbbell can weigh (kg). Until it's set, move in 2 kg (5 lb) steps from the last weight used.
const dbStep = profile => profile.units === 'lb' ? 5 / 2.20462 : 2;
export function nearestDumbbell(kg, profile) {
  const list = profile.dumbbells || [], step = dbStep(profile);
  if (!list.length) return Math.max(step, Math.round(kg / step) * step);
  return list.reduce((best, w) => Math.abs(w - kg) < Math.abs(best - kg) - 1e-6 ? w : best, list[0]);
}
// Next weight up (dir 1) or down (dir -1); null when there isn't one.
export function stepDumbbell(kg, dir, profile) {
  const list = profile.dumbbells || [], step = dbStep(profile);
  if (!list.length) return dir > 0 ? kg + step : kg > step + 0.01 ? kg - step : null;
  return (dir > 0 ? list.find(w => w > kg + 0.01) : list.findLast(w => w < kg - 0.01)) ?? null;
}
// "5, 7, 9" or "5-25 step 2.5" (or both) → sorted numbers, in whatever unit was typed. null if any part can't be read.
export function parseWeights(text) {
  const out = [], n = '(\\d+(?:\\.\\d+)?)';
  let rest = String(text).toLowerCase().replace(/kgs?|lbs?/g, ' ').replace(/[–—]/g, '-');
  rest = rest.replace(new RegExp(`${n}\\s*(?:-|to)\\s*${n}\\s*(?:step|by|in|every)\\s*${n}`, 'g'), (_, a, b, s) => {
    if (+s > 0 && (+b - +a) / +s <= 200) for (let i = 0; +a + i * +s <= +b + 1e-9; i++) out.push(+(+a + i * +s).toFixed(3));
    else out.push(NaN);
    return ' ';
  });
  for (const p of rest.split(/[,;\s]+/).filter(Boolean)) out.push(new RegExp(`^${n}$`).test(p) ? +p : NaN);
  return out.some(x => !(x > 0)) ? null : [...new Set(out)].sort((a, b) => a - b);
}

const STD = { // bodyweight multiples (male) by experience; female ×0.65 (×0.55 upper body)
  new: { squat: 0.5, bench: 0.4, deadlift: 0.7, ohp: 0.3 },
  beginner: { squat: 0.85, bench: 0.65, deadlift: 1.05, ohp: 0.42 },
  intermediate: { squat: 1.25, bench: 0.95, deadlift: 1.5, ohp: 0.6 },
  advanced: { squat: 1.7, bench: 1.25, deadlift: 2.0, ohp: 0.8 },
  elite: { squat: 2.2, bench: 1.6, deadlift: 2.6, ohp: 1.0 },
};
export function profileE1rm(profile, lift) {
  const l = profile.lifts?.[lift];
  if (l?.w > 0 && l?.r > 0) return { kg: epley(l.w, l.r), est: false };
  const bw = profile.bodyweight || (profile.gender === 'Female' ? 62 : 78);
  const f = profile.gender === 'Female' ? (lift === 'bench' || lift === 'ohp' ? 0.55 : 0.68) : 1;
  return { kg: bw * (STD[profile.experience] || STD.beginner)[lift] * f, est: true };
}

// Best e1RM for an exercise: recent logs first, then profile anchors.
export function e1rmFor(exId, profile, logs = [], weeks = 10) {
  const cutoff = iso(addDays(new Date(), -7 * weeks));
  let best = 0, high = 0; // sets over 12 reps are a rougher guide, so only use them when there's nothing heavier
  for (const l of logs) if (l.date >= cutoff) for (const e of l.exercises) if (e.exId === exId) for (const s of e.sets) if (s.done) { if (s.r <= 12) best = Math.max(best, epley(s.w, s.r)); else high = Math.max(high, estMax(s.w, s.r)); }
  best = best || high;
  if (best) return { kg: best, est: false, src: 'history' };
  const ex = EX[exId];
  const liftKey = Object.entries(MAIN_LIFTS).find(([, id]) => id === exId)?.[0];
  if (liftKey) return { ...profileE1rm(profile, liftKey), src: 'profile' };
  const anchor = ex?.anchor || ex?.start;
  if (anchor) { const a = profileE1rm(profile, anchor[0]); return { kg: a.kg * anchor[1], est: true, src: 'anchor' }; }
  return null;
}

// Most recent sets by date (pasted and imported workouts can be saved out of order). working: ignore deload and lightened sessions.
export function lastSets(exId, logs, { working = false } = {}) {
  let last = null;
  for (const l of logs) {
    if ((last && l.date < last.date) || (working && l.type === 'deload')) continue;
    const e = l.exercises.find(x => x.exId === exId && !(working && x.easy) && x.sets.some(s => s.done));
    if (e) last = { date: l.date, sets: e.sets.filter(s => s.done) };
  }
  return last;
}

// Target load for a prescription: % based if pct given; else repeat last load, +progress if top of range was hit.
export function targetLoad(item, profile, logs) {
  const ex = EX[item.exId]; if (!ex || ex.timed) return null;
  const kit = profile.kit || [];
  if (!ex.bw && !canLoad(ex, kit)) return null; // bodyweight version only with this kit
  const kitDb = usesDumbbells(ex, kit);
  if (kitDb && !ex.bw) return dumbbellTarget(item, profile, logs);
  if (ex.bw && !item.pct) {
    const last = lastSets(item.exId, logs);
    const addW = last ? Math.max(...last.sets.map(s => s.w || 0)) : 0;
    if (addW > 0 && kitDb) return { ...dumbbellTarget(item, profile, logs), note: 'added' };
    return addW > 0 ? { kg: addW, note: 'added' } : null;
  }
  const top = topReps(item.reps);
  if (item.pct) {
    const e = e1rmFor(item.exId, profile, logs); if (!e) return null;
    return { kg: roundLoad(e.kg * item.pct, ex), est: e.est };
  }
  const last = lastSets(item.exId, logs);
  if (last) {
    const w = Math.max(...last.sets.map(s => s.w || 0));
    const hitTop = last.sets.every(s => s.r >= top);
    return { kg: roundLoad(hitTop ? w * 1.05 + 0.01 : w, ex), progressed: hitTop };
  }
  const e = e1rmFor(item.exId, profile, logs); if (!e) return null;
  return { kg: roundLoad(e.kg * pctFor(top + (item.rir ?? 2)), ex), est: true };
}
// Dumbbell jumps are big, so build reps first: move up one weight only after every top-weight set reaches the top of the range.
function dumbbellTarget(item, profile, logs) {
  const top = topReps(item.reps), last = lastSets(item.exId, logs, { working: true });
  const w = last ? Math.max(...last.sets.map(s => s.w || 0)) : 0;
  if (!w) {
    const e = e1rmFor(item.exId, profile, logs);
    return e ? { kg: nearestDumbbell(e.kg * pctFor(top + (item.rir ?? 2)), profile), est: true } : null;
  }
  const now = profile.dumbbells?.length ? nearestDumbbell(w, profile) : w;
  if (item.easy) return { kg: stepDumbbell(now, -1, profile) ?? now, easy: true };
  const work = last.sets.filter(s => Math.abs((s.w || 0) - w) < 0.01);
  const hitTop = work.length >= Math.min(2, item.sets || 2) && work.every(s => s.r >= top);
  const up = hitTop ? stepDumbbell(w, 1, profile) : null;
  if (up) return { kg: up, progressed: true, from: w };
  return { kg: now, atMax: hitTop, same: Math.abs(now - w) < 0.01 };
}
// Reps to start each set from: what you did last time at this weight, otherwise the bottom of the range.
export function startReps(item, target, logs, setIndex) {
  const ex = EX[item.exId], low = lowReps(item.reps);
  if (ex.timed) return low;
  if (item.reps === 'max') return '';
  if (item.easy || !(ex.bw || target?.same)) return low;
  const last = lastSets(item.exId, logs, { working: true }); if (!last) return low;
  const w = target?.kg || 0, at = last.sets.filter(s => Math.abs((s.w || 0) - w) < 0.01);
  return at.length ? at[Math.min(setIndex, at.length - 1)].r : low;
}
export const topReps = reps => { const m = String(reps).match(/(\d+)\D*$/); return m ? +m[1] : 8; };
export const lowReps = reps => { const m = String(reps).match(/^(\d+)/); return m ? +m[1] : 8; };

// ---------- programme generation ----------
const SCHEMES = {
  strength: { Foundation: [[4, 6, .72], [3, 8, .68], [3, '10-12']], Build: [[5, 5, .78], [3, 6, .72], [3, '8-10']], Peak: [[5, 3, .85], [3, 5, .76], [2, '8-10']] },
  powerlifting: { Foundation: [[4, 6, .72], [3, 8, .68], [3, '10-12']], Build: [[5, 4, .80], [3, 6, .72], [3, '8-10']], Peak: [[4, 2, .88], [3, 4, .78], [2, '8']] },
  muscle: { Foundation: [[3, 12, .65], [3, 12, .62], [3, '12-15']], Build: [[4, 10, .69], [3, 10, .66], [3, '10-12']], Peak: [[4, 8, .74], [4, 10, .68], [4, '10-12']] },
  general: { Foundation: [[3, 10, .66], [3, 10, .62], [2, '12-15']], Build: [[3, 8, .72], [3, 10, .65], [3, '10-12']], Peak: [[4, 6, .77], [3, 8, .70], [3, '10']] },
  fatloss: { Foundation: [[3, 12, .64], [3, 12, .6], [2, '15']], Build: [[3, 10, .69], [3, 12, .63], [3, '12-15']], Peak: [[4, 8, .73], [3, 10, .66], [3, '12']] },
  calisthenics: { Foundation: [[3, '5-8'], [3, '8-10'], [2, '10-12']], Build: [[4, '6-10'], [3, '8-12'], [3, '12-15']], Peak: [[5, '8-12'], [3, '10-15'], [3, '15']] },
};
const REST = { strength: [180, 120, 75], powerlifting: [210, 150, 75], muscle: [120, 90, 60], general: [90, 75, 60], fatloss: [75, 45, 40], calisthenics: [120, 90, 60] };

const T = (name, focus, slots) => ({ name, focus, slots });
const SESS = {
  FA: T('Full body A', 'Squat · Push · Pull', [['squat', 'main'], ['hpush', 'main'], ['hpull', 'sec'], ['lunge', 'acc'], ['core', 'acc'], ['delts', 'acc'], ['calves', 'acc']]),
  FB: T('Full body B', 'Hinge · Press · Pull-up', [['hinge', 'main'], ['vpush', 'main'], ['vpull', 'sec'], ['glute', 'acc'], ['core', 'acc'], ['biceps', 'acc'], ['triceps', 'acc']]),
  FC: T('Full body C', 'Squat · Bench · Row', [['squat', 'sec', 1], ['hpush', 'sec', 1], ['hpull', 'main'], ['hinge', 'acc', 2], ['carry', 'acc'], ['triceps', 'acc'], ['biceps', 'acc']]),
  UA: T('Upper A', 'Chest · Back · Arms', [['hpush', 'main'], ['hpull', 'main'], ['vpush', 'sec'], ['vpull', 'sec'], ['triceps', 'acc'], ['biceps', 'acc'], ['delts', 'acc']]),
  LA: T('Lower A', 'Quads · Glutes', [['squat', 'main'], ['hinge', 'sec', 1], ['lunge', 'acc'], ['calves', 'acc'], ['core', 'acc'], ['glute', 'acc']]),
  UB: T('Upper B', 'Shoulders · Lats', [['vpush', 'main'], ['vpull', 'main'], ['hpush', 'sec', 1], ['hpull', 'sec', 1], ['delts', 'acc'], ['core', 'acc'], ['biceps', 'acc', 1]]),
  LB: T('Lower B', 'Hamstrings · Glutes', [['hinge', 'main'], ['squat', 'sec', 1], ['glute', 'acc'], ['lunge', 'acc', 1], ['core', 'acc', 1], ['calves', 'acc']]),
  PU: T('Push', 'Chest · Shoulders · Triceps', [['hpush', 'main'], ['vpush', 'sec'], ['hpush', 'acc', 1], ['delts', 'acc'], ['triceps', 'acc'], ['triceps', 'acc', 1]]),
  PL: T('Pull', 'Back · Biceps', [['vpull', 'main'], ['hpull', 'sec'], ['hpull', 'acc', 2], ['biceps', 'acc'], ['delts', 'acc', 1], ['core', 'acc']]),
  LG: T('Legs', 'Quads · Hamstrings · Glutes', [['squat', 'main'], ['hinge', 'sec', 1], ['lunge', 'acc'], ['glute', 'acc'], ['calves', 'acc'], ['core', 'acc', 1]]),
};
const SPLITS = { 2: ['FA', 'FB'], 3: ['FA', 'FB', 'FC'], 4: ['UA', 'LA', 'UB', 'LB'], 5: ['UA', 'LA', 'PU', 'PL', 'LG'], 6: ['PU', 'PL', 'LG', 'PU', 'PL', 'LG'] };
export const SPLIT_LABEL = { 2: 'Full body ×2', 3: 'Full body ×3', 4: 'Upper / Lower', 5: 'Upper / Lower + Push / Pull / Legs', 6: 'Push / Pull / Legs ×2' };
const SLOTS_BY_TIME = { 30: 3, 45: 4, 60: 5, 75: 6, 90: 7 };

let seq = 0;
const uid = () => Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export function avoidList(profile) {
  const t = `${profile.injuries || ''} ${(profile.limitations || []).join(' ')}`.toLowerCase();
  return [/knee|patell|acl|menisc/.test(t) && 'knee', /back|spine|disc|sciatic/.test(t) && 'back', /shoulder|rotator|ac joint/.test(t) && 'shoulder', /wrist|elbow/.test(t) && 'wrist'].filter(Boolean);
}

export function generatePlan(profile, opts = {}) {
  const today = opts.today ? new Date(opts.today) : new Date(); today.setHours(0, 0, 0, 0);
  const start = mondayOf(today);
  const goal = profile.goal || 'general';
  const kit = profile.kit?.length ? profile.kit : [];
  const avoid = avoidList(profile);
  const days = [...(profile.preferredDays || [0, 2, 4])].sort((a, b) => a - b);
  const n = Math.max(2, Math.min(6, days.length));
  const split = SPLITS[n];
  let nWeeks = { strength: 12, powerlifting: 12, muscle: 12, general: 8, fatloss: 8, calisthenics: 10 }[goal] || 10;
  if (profile.testDate) nWeeks = Math.max(2, Math.min(20, Math.floor(daysBetween(start, parseISO(profile.testDate)) / 7) + 1));
  const hasTest = !!profile.testDate;
  const loadWeeks = nWeeks - (hasTest ? 1 : 0);
  const fEnd = Math.max(1, Math.round(loadWeeks * 0.35)), bEnd = Math.max(fEnd + 1, Math.round(loadWeeks * 0.75));
  const isDeload = w => (w + 1) % 4 === 0 && w < loadWeeks - 1 && profile.experience !== 'new';
  const newbie = profile.experience === 'new' || profile.experience === 'beginner';

  const weeks = [], workouts = [];
  for (let w = 0; w < nWeeks; w++) {
    const wkStart = addDays(start, w * 7);
    const test = hasTest && w === nWeeks - 1;
    const deload = !test && isDeload(w);
    const phase = test ? 'Test week' : deload ? 'Deload' : w < fEnd ? 'Foundation' : w < bEnd ? 'Build' : 'Peak';
    const schemePhase = phase === 'Deload' || phase === 'Test week' ? (w < fEnd ? 'Foundation' : w < bEnd ? 'Build' : 'Peak') : phase;
    const phaseStartW = phase === 'Foundation' || schemePhase === 'Foundation' ? 0 : schemePhase === 'Build' ? fEnd : bEnd;
    const inPhase = Math.max(0, w - phaseStartW - Math.floor((w - phaseStartW) / 4));
    weeks.push({ index: w + 1, start: iso(wkStart), phase });

    if (test) {
      const tDay = dow(parseISO(profile.testDate));
      const prior = days.slice(0, n).filter(d => d <= tDay - 2);
      if (prior.length) {
        const d = prior[0], date = addDays(wkStart, d);
        if (date >= today) workouts.push({ ...buildSession(SESS[split[0]], { goal, kit, avoid, schemePhase: 'Peak', inPhase: 0, deload: true, slots: 3, newbie, sharpen: true }), name: 'Primer · light singles & triples', id: uid(), date: iso(date), week: w + 1, phase, status: 'planned' });
      }
      if (parseISO(profile.testDate) >= today) workouts.push({ ...testSession(profile, kit), id: uid(), date: profile.testDate, week: w + 1, phase, status: 'planned' });
    } else days.slice(0, n).forEach((d, i) => {
      const date = addDays(wkStart, d);
      if (date < today) return;
      const wo = buildSession(SESS[split[i]], { goal, kit, avoid, schemePhase, inPhase, deload, slots: SLOTS_BY_TIME[profile.sessionMin] || 5, newbie, pplRound: n === 6 && i >= 3 });
      workouts.push({ ...wo, id: uid(), date: iso(date), week: w + 1, phase, status: 'planned' });
    });
    if (profile.conditioning && !test) {
      const free = [0, 1, 2, 3, 4, 5, 6].filter(d => !days.slice(0, n).includes(d));
      free.slice(0, n >= 5 ? 1 : 2).forEach(d => {
        const date = addDays(wkStart, d); if (date < today) return;
        workouts.push({ ...conditioningSession(goal, kit, deload), id: uid(), date: iso(date), week: w + 1, phase, status: 'planned' });
      });
    }
  }
  workouts.sort((a, b) => a.date.localeCompare(b.date));
  return { id: uid(), createdAt: new Date().toISOString(), start: iso(start), split: SPLIT_LABEL[n], weeks, workouts, testDate: profile.testDate || '' };
}

function buildSession(tpl, { goal, kit, avoid, schemePhase, inPhase, deload, slots, newbie, pplRound, sharpen }) {
  const sch = SCHEMES[goal] || SCHEMES.general, rest = REST[goal] || REST.general;
  const used = [], exercises = [];
  for (const [pattern, role, variant = 0] of tpl.slots.slice(0, slots)) {
    const ex = pickExercise(pattern, role === 'main' ? 'main' : 'acc', kit, { avoid, variant: variant + (pplRound ? 1 : 0), exclude: used, preferLoaded: goal !== 'calisthenics' });
    if (!ex) continue;
    used.push(ex.id);
    const ri = role === 'main' ? 0 : role === 'sec' ? 1 : 2;
    let [sets, reps, pct] = sch[schemePhase][ri];
    if (newbie && ri === 0 && pct) { pct = Math.min(pct, 0.75); }
    if (pct) pct = Math.min(0.92, pct + 0.025 * inPhase);
    if (ex.bw || ex.iso || ex.ballistic || !pct || ri === 2 || !canLoad(ex, kit) || !(ex.main || ex.anchor)) pct = null;
    if (ex.id === 'deadlift' && typeof reps === 'number' && reps > 8) { reps = 8; if (pct) pct = Math.min(0.8, pct + 0.04); }
    if (ex.bw && typeof reps === 'number') reps = ex.level >= 2 ? `${Math.max(3, reps - 3)}-${reps + 2}` : `${reps}-${reps + 4}`;
    if (!ex.bw && usesDumbbells(ex, kit)) { pct = null; if (typeof reps === 'number') reps = reps >= 8 ? `${reps - 2}-${reps + 2}` : `${reps}-${reps + 3}`; }
    if (ex.timed) reps = ex.pattern === 'carry' ? '30-40 m' : schemePhase === 'Peak' ? '45-60 s' : '30-45 s';
    if (deload) { sets = Math.max(2, Math.round(sets * 0.6)); if (pct) pct = Math.max(0.55, pct - 0.12); }
    if (sharpen && pct) { sets = 2; reps = 3; pct = 0.75; }
    const rir = deload ? 4 : pct ? Math.max(0, repsAt(pct) - (typeof reps === 'number' ? reps : lowReps(reps))) : schemePhase === 'Peak' ? 1 : 2;
    exercises.push({ exId: ex.id, sets, reps: String(reps), pct, rir: Math.min(4, rir), rest: rest[ri], role, ...(deload ? { easy: true } : {}) });
  }
  const type = deload ? 'deload' : goal === 'calisthenics' ? 'skill' : goal === 'fatloss' ? 'circuit' : goal === 'muscle' ? 'hypertrophy' : goal === 'general' ? 'general' : 'strength';
  const first = EX[exercises[0]?.exId];
  const wo = {
    type, name: `${tpl.name}${deload ? ' · Deload' : ''}`, focus: tpl.focus, exercises,
    warmup: `5 min easy cardio, then dynamic mobility (hips, thoracic spine, shoulders).${first && !first.bw && exercises[0].pct ? ` Ramp up on ${first.name.toLowerCase()}: empty bar/light × 8, ~50% × 5, ~70% × 3, ~85% × 1.` : ''}`,
    cooldown: 'Easy 3–5 min walk or bike, then stretch the muscles you trained. Log how the session felt.',
    notes: deload ? 'Deload week: lighter loads, fewer sets. Leave the gym feeling fresh — this is where you adapt.' : goal === 'fatloss' ? 'Keep rests short and the pace brisk. Finish with the finisher.' : '',
  };
  if (goal === 'fatloss' && !deload) wo.finisher = kit.includes('kettlebell') || kit.includes('dumbbell') ? 'Finisher: 6 rounds — 30 s kettlebell/dumbbell swings, 30 s rest.' : 'Finisher: 6 rounds — 20 s burpees, 40 s rest.';
  wo.durationMin = estimateDuration(wo);
  return wo;
}

function testSession(profile, kit) {
  const lifts = Object.entries(MAIN_LIFTS).filter(([, id]) => EX[id].equip.some(o => o.every(i => kit.includes(i)))).map(([, id]) => id).slice(0, 3);
  const exercises = (lifts.length ? lifts : ['pullup', 'pushup'].filter(id => EX[id].equip.some(o => o.every(i => kit.includes(i))))).map(id => ({ exId: id, sets: EX[id].bw ? 1 : 3, reps: EX[id].bw ? 'max' : '1', pct: EX[id].bw ? null : 1.0, rir: 0, rest: 240, role: 'main', test: true }));
  const wo = {
    type: 'test', name: profile.testName || 'Test day', focus: 'Max effort', exercises,
    warmup: 'Thorough 10-minute warm-up. For each lift: bar × 8, 40% × 5, 55% × 3, 70% × 2, 80% × 1, 87% × 1 — then your attempts.',
    cooldown: 'Easy walk and light stretching. Eat a proper meal — you earned it.',
    notes: 'Three attempts per lift: opener (~91%), second (~96%), third (100%+). Rest 3–5 min between attempts. See Test-day prep for your numbers.',
  };
  wo.durationMin = 75;
  return wo;
}

function conditioningSession(goal, kit, deload) {
  return {
    type: 'conditioning', name: deload ? 'Easy mobility' : 'Conditioning & mobility', focus: 'Heart · Mobility', exercises: [],
    warmup: '5 min easy on a bike, rower, treadmill or brisk walk.',
    main: deload ? '20 min easy walk or bike, then 15 min mobility flow: 90/90 hips, couch stretch, thoracic rotations, deep squat hold, dead hangs.'
      : goal === 'fatloss' ? '8 rounds of 40 s hard / 80 s easy (bike, rower, run or skipping), then 10 min mobility.' : '20–30 min steady cardio (Zone 2 — you can still talk), then 10 min mobility: hips, ankles, thoracic spine, shoulders.',
    cooldown: 'Box breathing for 2 min to switch off.', durationMin: deload ? 35 : 40,
  };
}

export function estimateDuration(wo) {
  if (!wo.exercises?.length) return wo.durationMin || 30;
  const s = wo.exercises.reduce((a, e) => a + e.sets * (45 + e.rest), 0);
  return Math.round(8 + s / 60 + (wo.finisher ? 6 : 0) + 4);
}

export function scaleWeek(plan, weekStartIso, factor) { // factor < 1 → fewer sets, lighter
  const end = iso(addDays(parseISO(weekStartIso), 6));
  for (const w of plan.workouts) if (w.date >= weekStartIso && w.date <= end && w.status === 'planned' && w.exercises?.length && w.type !== 'test') {
    for (const e of w.exercises) { e.sets = Math.max(2, Math.round(e.sets * factor)); if (e.pct) e.pct = Math.max(0.5, +(e.pct - 0.07).toFixed(3)); e.rir = Math.min(4, (e.rir ?? 2) + 1); if (factor < 1) e.easy = true; }
    w.durationMin = estimateDuration(w);
  }
}
export function reschedule(plan, id, newDate) { const w = plan.workouts.find(x => x.id === id); if (w) { w.date = newDate; w.status = 'planned'; plan.workouts.sort((a, b) => a.date.localeCompare(b.date)); } }
export function missedWorkouts(plan, today = new Date()) { const t = iso(today); return plan.workouts.filter(w => w.status === 'planned' && w.date < t && w.type !== 'test'); }
export function nextFreeDay(plan, w, today = new Date()) {
  const wkEnd = iso(addDays(mondayOf(today), 6));
  for (let d = new Date(today); iso(d) <= wkEnd; d = addDays(d, 1)) if (!plan.workouts.some(x => x.date === iso(d) && x.id !== w.id && x.type !== 'conditioning')) return iso(d);
  return null;
}

// Put missed sessions into free days left this week, lifting first. Conditioning, runs from earlier weeks and anything that doesn't fit is skipped.
export function rescheduleMissed(plan, today = new Date()) {
  const monday = iso(mondayOf(today)); let moved = 0, skipped = 0;
  for (const w of missedWorkouts(plan, today).sort((a, b) => (a.type === 'run') - (b.type === 'run'))) {
    const d = w.type === 'conditioning' || (w.type === 'run' && w.date < monday) ? null : nextFreeDay(plan, w, today);
    if (d) { reschedule(plan, w.id, d); moved++; } else { w.status = 'skipped'; skipped++; }
  }
  return { moved, skipped };
}

export function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return '–';
  sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
export const fmtRest = s => s >= 60 ? `${Math.floor(s / 60)}${s % 60 ? `:${String(s % 60).padStart(2, '0')}` : ''} min` : `${s} s`;

// Strength level from e1RM / bodyweight.
export function strengthLevel(lift, e1rm, profile) {
  const bw = profile.bodyweight; if (!bw || !e1rm) return null;
  const ratio = e1rm / bw, f = profile.gender === 'Female' ? (lift === 'bench' || lift === 'ohp' ? 0.55 : 0.68) : 1;
  const tiers = ['beginner', 'intermediate', 'advanced', 'elite'];
  let level = 'Novice';
  for (const t of tiers) if (ratio >= STD[t][lift] * f) level = t[0].toUpperCase() + t.slice(1);
  return { ratio, level };
}

// Build a one-off session (used for "add session" and the template library).
export const SESSION_TEMPLATES = { FA: 'Full body', UA: 'Upper body', LA: 'Lower body', PU: 'Push', PL: 'Pull', LG: 'Legs' };
export function customSession(key, profile, phase = 'Build') {
  if (key === 'COND') return { ...conditioningSession(profile.goal, profile.kit || [], false), type: 'conditioning' };
  const wo = buildSession(SESS[key], { goal: profile.goal || 'general', kit: profile.kit || [], avoid: avoidList(profile), schemePhase: phase, inPhase: 0, deload: false, slots: SLOTS_BY_TIME[profile.sessionMin] || 5, newbie: profile.experience === 'new' || profile.experience === 'beginner' });
  wo.name = SESSION_TEMPLATES[key];
  return wo;
}
