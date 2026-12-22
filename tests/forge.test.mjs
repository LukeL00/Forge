// Run with: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { targetLoad, startReps, parseWeights, generatePlan, scaleWeek, estMax, epley, lastSets, iso, addDays } from '../js/engine.js';
import { EX } from '../js/exercises.js';
import { prsIn, repRecords, bestSetE1rm } from '../js/stats.js';
import { parseWorkoutText, planMatches, savePasted } from '../js/paste.js';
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
