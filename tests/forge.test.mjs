// Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { targetLoad, startReps, parseWeights, generatePlan, scaleWeek, estMax, epley, lastSets, iso, addDays, parseISO, rescheduleMissed } from '../js/engine.js';
import { EX } from '../js/exercises.js';
import { prsIn, repRecords, bestSetE1rm, weekStreak, heatCells } from '../js/stats.js';
import { parseWorkoutText, planMatches, savePasted, savePastedRun, savePastedRide } from '../js/paste.js';
import { DEFAULT_RUNNING, syncRuns, tuneRuns, currentLevel, nextLevel, saveRun, deleteRun, easeWeek } from '../js/running.js';
import { saveRide, deleteRide, speedOf } from '../js/riding.js';
import { backupDue } from '../js/store.js';

const P = { goal: 'muscle', experience: 'beginner', kit: ['dumbbell'], preferredDays: [0, 1, 3, 4], sessionMin: 60, bodyweight: 75, dumbbells: [5, 7, 9, 12] };
const day = n => iso(addDays(new Date(), n));
const log = (sets, o = {}) => ({ id: 'l' + Math.random(), date: `${day(-3)}T12:00`, type: 'custom', name: 'x', ...o, exercises: [{ exId: 'lat-raise', ...(o.easy ? { easy: true } : {}), sets: sets.map(([w, r]) => ({ w, r, done: true })) }] });
const item = { exId: 'lat-raise', sets: 3, reps: '12-15', rir: 2 };

test('dumbbell weight holds until every top set hits the range, then moves one real weight', () => {
  assert.equal(targetLoad(item, P, [log([[5, 12], [7, 12], [7, 12]])]).kg, 7);
  assert.equal(targetLoad(item, P, [log([[5, 15], [7, 15], [7, 15]])]).kg, 9);
  assert.equal(targetLoad(item, P, [log([[9, 15], [9, 15], [9, 15]])]).kg, 12);
  assert.equal(targetLoad(item, P, [log([[7, 15]])]).kg, 7, 'one set is not enough');
  const max = targetLoad(item, P, [log([[12, 15], [12, 15]])]);
  assert.equal(max.kg, 12); assert.equal(max.atMax, true);
});
test('without a weight list every weight can still progress', () => {
  for (let w = 1; w <= 40; w++) {
    const p = { ...P, dumbbells: undefined };
    assert.equal(targetLoad(item, p, [log([[w, 15], [w, 15]])]).kg, w + 2);
    assert.equal(targetLoad(item, p, [log([[w, 12], [w, 12]])]).kg, w);
  }
});
test('plans saved before this change (percentages) also use dumbbell steps', () => {
  assert.equal(targetLoad({ exId: 'db-row', sets: 3, reps: '10', pct: 0.69 }, P, [{ ...log([]), exercises: [{ exId: 'db-row', sets: [{ w: 9, r: 10, done: true }, { w: 9, r: 10, done: true }] }] }]).kg, 12);
});
test('light sessions go down a weight and never reset progress', () => {
  const heavy = log([[9, 12], [9, 12]]);
  assert.equal(targetLoad({ ...item, easy: true }, P, [heavy]).kg, 7);
  const light = { date: `${day(-1)}T12:00` };
  assert.equal(targetLoad(item, P, [heavy, log([[7, 15], [7, 15]], { ...light, easy: true })]).kg, 9);
  assert.equal(targetLoad(item, P, [heavy, log([[7, 15], [7, 15]], { ...light, type: 'deload' })]).kg, 9);
});
test('sets start from last time’s reps, or the bottom of the range after moving up', () => {
  const held = [log([[7, 14], [7, 13]])], up = [log([[7, 15], [7, 15]])];
  assert.deepEqual([0, 1, 2].map(i => startReps(item, targetLoad(item, P, held), held, i)), [14, 13, 13]);
  assert.equal(startReps(item, targetLoad(item, P, up), up, 0), 12);
});
test('latest session wins even if saved out of order', () => {
  assert.equal(lastSets('lat-raise', [log([[9, 12]], { date: `${day(-1)}T12:00` }), log([[5, 12]], { date: `${day(-9)}T12:00` })]).sets[0].w, 9);
});
test('weight lists', () => {
  assert.deepEqual(parseWeights('9, 5kg 7'), [5, 7, 9]);
  assert.deepEqual(parseWeights('2.5-10 step 2.5, 12'), [2.5, 5, 7.5, 10, 12]);
  assert.deepEqual(parseWeights(''), []);
  for (const bad of ['5, abc', '0, 5', '-5', '5-10', '5-10 step 0']) assert.equal(parseWeights(bad), null, bad);
});
test('no-bench plan is loaded and trains chest with dumbbells; a bench or gym plan is not affected', () => {
  const ids = kit => new Set(generatePlan({ ...P, kit }).workouts.flatMap(w => w.exercises.map(e => e.exId)));
  const db = ids(['dumbbell']);
  for (const id of ['floor-press', 'floor-fly', 'db-rdl', 'goblet-squat']) assert.ok(db.has(id), id);
  for (const id of ['bw-squat', 'pushup']) assert.ok(!db.has(id), id);
  for (const kit of [['dumbbell', 'bench'], ['barbell', 'rack', 'bench', 'dumbbell', 'cable', 'machine', 'pullupbar']]) for (const id of ids(kit)) assert.ok(!EX[id].noBench, id);
});
test('every split builds, and lightening a week marks it easy', () => {
  for (const days of [[0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]]) for (const goal of ['muscle', 'strength', 'calisthenics']) {
    const p = generatePlan({ ...P, goal, preferredDays: days });
    assert.ok(p.workouts.every(w => w.exercises.length >= 2));
    scaleWeek(p, p.weeks[1].start, 0.7);
    assert.ok(p.workouts.filter(w => w.week === 2).every(w => w.exercises.every(e => e.easy)));
  }
});
test('higher-rep sets count, without jumping at 13 reps', () => {
  assert.equal(estMax(10, 12), epley(10, 12));
  for (let r = 1; r < 30; r++) assert.ok(estMax(10, r + 1) > estMax(10, r));
  assert.ok(estMax(10, 13) - estMax(10, 12) < 0.4);
  assert.ok(bestSetE1rm([{ w: 7, r: 15, done: true }]) > 0);
});
test('rep PRs at a weight', () => {
  const a = log([[5, 12], [7, 12], [7, 12]]), b = log([[5, 12], [7, 15], [7, 14]], { date: `${day(0)}T12:00` });
  assert.deepEqual(prsIn(b, [a, b]), [{ exId: 'lat-raise', kind: 'repsAt', w: 7, value: 15, prev: 12 }]);
  assert.deepEqual(prsIn(a, [a, b]), []);
  assert.deepEqual(repRecords('lat-raise', [a, b]).map(x => [x.w, x.r]), [[7, 15], [5, 12]]);
});
test('pasted workout ticks off the plan, and re-pasting can move or remove the link', () => {
  const today = iso(new Date()), s = { logs: [], plan: { workouts: [{ id: 'a', date: today, status: 'planned', type: 'hypertrophy', exercises: [{ exId: 'lat-raise' }, { exId: 'floor-press' }] }, { id: 'c', date: today, status: 'planned', type: 'conditioning', exercises: [] }] } };
  const w = parseWorkoutText(`Name: Shoulders\nDate: ${today}\nLateral raise: 5kg x12, 7kg x12\nDumbbell floor press: 9kg x10\nFloor fly: 5kg x12`);
  assert.deepEqual(w.problems, []); assert.deepEqual(w.exercises.map(e => e.exId), ['lat-raise', 'floor-press', 'floor-fly']);
  assert.deepEqual([planMatches(s, w).options.length, planMatches(s, w).selected], [1, 'a']);
  const l = savePasted(s, w, { workoutId: 'a' });
  assert.equal(s.plan.workouts[0].status, 'done'); assert.equal(s.plan.workouts[0].logId, l.id);
  assert.equal(planMatches(s, w).selected, 'a');
  savePasted(s, w, {});
  assert.equal(s.logs.length, 1); assert.equal(s.plan.workouts[0].status, 'planned'); assert.equal(s.plan.workouts[0].logId, undefined);
});
test('a pasted shoulder workout is not preselected as leg day', () => {
  const today = iso(new Date()), s = { logs: [], plan: { workouts: [{ id: 'a', date: today, status: 'planned', type: 'hypertrophy', exercises: [{ exId: 'goblet-squat' }] }] } };
  const m = planMatches(s, parseWorkoutText('Lateral raise: 5kg x12'));
  assert.deepEqual([m.options.length, m.selected], [1, null]);
});
test('backup reminder', () => {
  const s = (n, settings) => ({ settings, logs: Array.from({ length: n }, () => log([[5, 12]])) });
  assert.equal(backupDue(s(4, {})), null);
  assert.equal(backupDue(s(5, {})).fresh, 5);
  assert.equal(backupDue(s(9, { lastBackup: new Date().toISOString() })), null);
  assert.equal(backupDue(s(1, { lastBackup: addDays(new Date(), -15).toISOString() })).fresh, 1);
  assert.equal(backupDue(s(9, { backupSnooze: addDays(new Date(), 2).toISOString() })), null);
});

// ---------- running ----------
const FRI = new Date(2026, 11, 25, 9), at = (n, h = 12) => `${iso(addDays(FRI, n))}T${h}:00`;
const runner = (running = {}, profile = {}) => {
  const pr = { ...P, ...profile, running: { ...DEFAULT_RUNNING, on: true, setAt: new Date(2026, 11, 1).toISOString(), ...running } };
  const s = { profile: pr, logs: [], runs: [], plan: generatePlan(pr, { today: FRI }) };
  syncRuns(s, FRI); return s;
};
const runsOf = s => s.plan.workouts.filter(w => w.type === 'run');
const done = (s, w, o = {}) => saveRun(s, { date: w.date, kind: w.run.kind, km: 0, durationSec: w.durationMin * 60, feel: 'right', ...o }, { workoutId: w.id, now: parseISO(w.date) });

test('runs sit around lifting and leave lifting sessions alone', () => {
  for (const days of [[0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]]) for (const perWeek of [1, 2, 3, 4]) {
    const s = runner({ perWeek }, { preferredDays: days }), lifts = JSON.stringify(s.plan.workouts.filter(w => w.type !== 'run'));
    const full = runsOf(s).filter(w => w.week === 2);
    assert.equal(full.length, perWeek);
    assert.equal(new Set(full.map(w => w.date)).size, perWeek);
    if (days.length + perWeek < 7) assert.ok(full.every(w => !s.plan.workouts.some(x => x.type !== 'run' && x.date === w.date)), `${days} ${perWeek}`);
    syncRuns(s, FRI);
    assert.equal(JSON.stringify(s.plan.workouts.filter(w => w.type !== 'run')), lifts);
    assert.ok(runsOf(s).every(w => w.date >= iso(FRI) && w.durationMin > 0 && w.main && Array.isArray(w.exercises)));
  }
  assert.ok(runsOf(runner()).length > 15);
});
test('a 10-minute runner starts on run/walk; an experienced one gets one fast run a week', () => {
  assert.ok(runsOf(runner()).filter(w => w.week <= 2).every(w => w.run.kind === 'runwalk'));
  const wk = runsOf(runner({ longest: 45, target: 60, perWeek: 3 })).filter(w => w.week === 2).map(w => w.run.kind);
  assert.equal(wk.filter(k => k === 'long').length, 1); assert.equal(wk.filter(k => k === 'tempo' || k === 'intervals').length, 1);
});
test('levels only climb, up to the target', () => {
  for (const target of [30, 45, 60, 90]) { let l = 0, n = 0; while (l < target) { const x = nextLevel(l, target); assert.ok(x > l && x <= target); l = x; assert.ok(++n < 40); } assert.equal(nextLevel(l, target), target); }
});
test('next week moves up only after this week’s run was managed', () => {
  const next = addDays(FRI, 7), s = runner({ longest: 20 }), first = runsOf(s).find(w => w.run.kind === 'long');
  const lv = () => currentLevel(s.profile.running, s.runs, next);
  assert.equal(lv(), 20, 'nothing logged');
  const r = done(s, first); assert.equal(first.status, 'done'); assert.equal(lv(), 22);
  assert.equal(currentLevel(s.profile.running, s.runs, parseISO(first.date)), 20, 'same week holds');
  r.feel = 'hard'; assert.equal(lv(), 20);
  Object.assign(r, { feel: 'right', durationSec: 600 }); assert.equal(lv(), 20);
  s.profile.running.setAt = next.toISOString(); s.profile.running.longest = 0; assert.equal(lv(), 0, 'a new starting point wins');
});
test('weekly update keeps days, moves and skips', () => {
  const s = runner(), next = addDays(FRI, 7), up = runsOf(s).filter(w => w.date > iso(next));
  up[0].date = iso(addDays(parseISO(up[0].date), 1)); up[1].status = 'skipped';
  const before = runsOf(s).map(w => [w.id, w.date, w.status]).join();
  tuneRuns(s, next);
  assert.equal(runsOf(s).map(w => [w.id, w.date, w.status]).join(), before);
});
test('editing, unlinking and deleting a run keep the plan in step', () => {
  const s = runner(), w = runsOf(s)[0], r = done(s, w);
  saveRun(s, { date: w.date, kind: 'runwalk', km: 3, durationSec: 1500 }, { id: r.id, workoutId: w.id });
  assert.deepEqual([s.runs.length, s.runs[0].km, w.status, w.logId], [1, 3, 'done', r.id]);
  saveRun(s, { date: w.date, kind: 'runwalk', km: 3, durationSec: 1500 }, { id: r.id });
  assert.equal(w.status, 'planned');
  deleteRun(s, r.id); assert.equal(s.runs.length, 0);
});
test('turning running off removes only upcoming runs; lightening shortens them', () => {
  const s = runner({ longest: 30, target: 30 }), w = runsOf(s)[0], keep = done(s, w), long = runsOf(s).find(x => x.week === 2 && x.run.kind === 'long');
  easeWeek(s, s.plan.weeks[1].start, 0.7); assert.equal(long.durationMin, 21);
  s.profile.running.on = false; syncRuns(s, FRI);
  assert.deepEqual(runsOf(s).map(x => x.id), [w.id]); assert.equal(s.runs[0].id, keep.id);
});
test('missed lifting gets free days before missed runs', () => {
  const mk = (id, date, type) => ({ id, date, type, status: 'planned', exercises: [] }), d = n => iso(addDays(FRI, n));
  const plan = { workouts: [mk('old', d(-9), 'run'), mk('r', d(-3), 'run'), mk('l', d(-2), 'general'), mk('x', d(0), 'general'), mk('y', d(2), 'general')] };
  assert.deepEqual(rescheduleMissed(plan, FRI), { moved: 1, skipped: 2 });
  assert.equal(plan.workouts.find(w => w.id === 'l').date, d(1));
});
test('pasted runs', () => {
  const p = t => parseWorkoutText(`Name: Jog\nDate: 2026-12-24\n${t}`, { today: '2026-12-25' });
  assert.deepEqual(p('Run: 10 min').run, { km: 0, durationSec: 600, kind: 'easy' });
  assert.deepEqual(p('Long run: 5.2km in 31:20').run, { km: 5.2, durationSec: 1880, kind: 'long' });
  assert.deepEqual(p('Run: 12 km 1:05:00, tempo').run, { km: 12, durationSec: 3900, kind: 'tempo' });
  assert.equal(p('Run: 1h 5min').run.durationSec, 3900);
  assert.ok(Math.abs(p('Run: 3 miles in 27:00').run.km - 4.828) < 0.001);
  for (const bad of ['Run: 5km', 'Run: fast', 'Run: 5km in 2:00']) assert.equal(p(bad).problems.length, 1, bad);
  const s = runner(), w = p('Run: 10 min\nLateral raise: 5kg x12');
  assert.equal(w.exercises.length, 1);
  savePastedRun(s, w); savePastedRun(s, { ...w, run: { ...w.run, km: 1.5 } });
  assert.deepEqual([s.runs.length, s.runs[0].km, s.runs[0].date], [1, 1.5, '2026-12-24T12:00']);
});
test('streaks and the calendar count runs', () => {
  const run = { type: 'run', date: at(0), durationSec: 600, km: 0, exercises: [] };
  assert.equal(weekStreak([run], FRI), 1);
  assert.match(heatCells([run], 1, FRI)[4].label, /10 min run/);
});

// ---------- bike rides ----------
test('pasted rides', () => {
  const p = t => parseWorkoutText(`Name: Bike\nDate: 2026-12-24\n${t}`, { today: '2026-12-25' });
  assert.deepEqual(p('Ride: 30 min').ride, { km: 0, durationSec: 1800 });
  assert.deepEqual(p('Stationary bike: 10km in 25:00').ride, { km: 10, durationSec: 1500 });
  assert.ok(Math.abs(p('Bike ride: 6 miles in 25:30').ride.km - 9.656) < 0.001);
  for (const bad of ['Ride: 10km', 'Ride: fast', 'Ride: 50km in 10:00', 'Ride: 10 min\nBike: 5 min']) assert.equal(p(bad).problems.length, 1, bad);
  const s = runner(), w = p('Ride: 30 min\nRun: 10 min');
  assert.ok(w.run);
  savePastedRide(s, w); savePastedRide(s, { ...w, ride: { ...w.ride, km: 12 } });
  assert.deepEqual([s.rides.length, s.rides[0].km, s.rides[0].date, speedOf(s.rides[0])], [1, 12, '2026-12-24T12:00', 24]);
});
test('rides count for streaks, the calendar and backups, but leave the running plan alone', () => {
  const s = runner(), plan = JSON.stringify(s.plan);
  const ride = saveRide(s, { date: at(0), durationSec: 2400, km: 0, feel: 'hard' }, { now: FRI });
  assert.equal(JSON.stringify(s.plan), plan); assert.equal(s.runs.length, 0);
  tuneRuns(s, FRI); assert.equal(JSON.stringify(s.plan), plan);
  assert.equal(weekStreak(s.rides, FRI), 1);
  assert.match(heatCells(s.rides, 1, FRI)[4].label, /40 min ride/);
  const many = { settings: {}, logs: [], rides: Array.from({ length: 5 }, () => ride) };
  assert.deepEqual(backupDue(many, +FRI), { fresh: 5 });
  deleteRide(s, ride.id); assert.equal(s.rides.length, 0);
});
