// Exercise database. equip: list of alternative kits; each kit lists everything required ([] = bodyweight only).
// anchor: estimate starting e1RM from a profile lift (kg, per dumbbell for DB moves) when there's no history.
// optional: can be logged and added by hand, but never picked when generating a programme.
// start: like anchor, but only for the first suggested weight; it doesn't affect which exercises get picked.
// noBench: only picked for a programme when there's no bench.
// stress: joints loaded heavily, used to steer around injuries.
export const EQUIPMENT = {
  barbell: 'Barbell & plates', rack: 'Squat rack', bench: 'Bench', dumbbell: 'Dumbbells', kettlebell: 'Kettlebells',
  cable: 'Cable machine', machine: 'Resistance machines', pullupbar: 'Pull-up bar', dipbar: 'Dip bars / rings', band: 'Resistance bands',
};
export const MUSCLES = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', biceps: 'Biceps', triceps: 'Triceps', core: 'Core', calves: 'Calves', forearms: 'Grip' };
export const PATTERNS = { squat: 'Squat', hinge: 'Hinge', hpush: 'Horizontal push', vpush: 'Vertical push', hpull: 'Horizontal pull', vpull: 'Vertical pull', lunge: 'Single leg', glute: 'Glutes', core: 'Core', biceps: 'Biceps', triceps: 'Triceps', delts: 'Delts', calves: 'Calves', carry: 'Carry' };

const X = (id, name, pattern, muscles, equip, o = {}) => ({ id, name, pattern, muscles, equip, level: 1, main: false, bw: false, stress: [], cues: [], ...o });

export const EXERCISES = [
  // squat
  X('back-squat', 'Back squat', 'squat', ['quads', 'glutes'], [['barbell', 'rack']], { main: true, level: 2, stress: ['knee', 'back'], cues: ['Brace hard before you descend', 'Knees track over toes', 'Hit depth with a neutral spine', 'Drive up through the whole foot'] }),
  X('front-squat', 'Front squat', 'squat', ['quads', 'core'], [['barbell', 'rack']], { level: 3, stress: ['knee', 'wrist'], anchor: ['squat', 0.8], cues: ['Elbows high', 'Stay upright', 'Sit between your heels'] }),
  X('goblet-squat', 'Goblet squat', 'squat', ['quads', 'glutes'], [['dumbbell'], ['kettlebell']], { stress: ['knee'], anchor: ['squat', 0.35], cues: ['Hold the weight at your chest', 'Elbows inside knees at the bottom', 'Chest proud'] }),
  X('leg-press', 'Leg press', 'squat', ['quads', 'glutes'], [['machine']], { stress: ['knee'], anchor: ['squat', 1.6], cues: ['Feet shoulder-width', 'Lower until hips start to tuck', 'Don’t lock the knees hard'] }),
  X('bw-squat', 'Bodyweight squat', 'squat', ['quads', 'glutes'], [[]], { bw: true, stress: ['knee'], cues: ['Slow 3-second lower', 'Pause at the bottom', 'Arms forward for balance'] }),
  X('pistol', 'Pistol squat (assisted)', 'squat', ['quads', 'glutes'], [[]], { bw: true, level: 3, stress: ['knee'], cues: ['Hold a doorframe for balance', 'Control the lower', 'Progress by using less assistance'] }),
  // hinge
  X('deadlift', 'Deadlift', 'hinge', ['hamstrings', 'glutes', 'back'], [['barbell']], { main: true, level: 2, stress: ['back'], cues: ['Bar over mid-foot', 'Lats tight, take the slack out', 'Push the floor away', 'Lock out with glutes, not lower back'] }),
  X('rdl', 'Romanian deadlift', 'hinge', ['hamstrings', 'glutes'], [['barbell']], { stress: ['back'], anchor: ['deadlift', 0.65], cues: ['Soft knees', 'Push hips back', 'Bar stays close to legs', 'Stop when hamstrings are fully stretched'] }),
  X('db-rdl', 'Dumbbell Romanian deadlift', 'hinge', ['hamstrings', 'glutes'], [['dumbbell']], { stress: ['back'], anchor: ['deadlift', 0.28], cues: ['Hips back, flat back', 'Dumbbells skim your thighs'] }),
  X('kb-swing', 'Kettlebell swing', 'hinge', ['glutes', 'hamstrings'], [['kettlebell'], ['dumbbell']], { ballistic: true, stress: ['back'], anchor: ['deadlift', 0.18], cues: ['Hike the bell back', 'Snap the hips', 'Arms are just ropes'] }),
  X('sl-rdl', 'Single-leg RDL', 'hinge', ['hamstrings', 'glutes'], [[], ['dumbbell']], { level: 2, start: ['deadlift', 0.14], cues: ['Square hips to the floor', 'Reach long through the back heel'] }),
  X('nordic', 'Nordic curl (eccentric)', 'hinge', ['hamstrings'], [[]], { bw: true, level: 3, stress: ['knee'], cues: ['Anchor your heels', 'Lower as slowly as you can', 'Catch with your hands'] }),
  X('leg-curl', 'Leg curl', 'hinge', ['hamstrings'], [['machine']], { iso: true, anchor: ['deadlift', 0.25], cues: ['Hips pressed down', 'Squeeze at the top'] }),
  // glutes
  X('hip-thrust', 'Barbell hip thrust', 'glute', ['glutes'], [['barbell', 'bench']], { anchor: ['deadlift', 0.75], cues: ['Upper back on the bench', 'Chin tucked', 'Full lockout, squeeze 1 s'] }),
  X('glute-bridge', 'Glute bridge', 'glute', ['glutes'], [[], ['dumbbell']], { iso: true, bw: true, cues: ['Drive through heels', 'Ribs down', 'Pause at the top'] }),
  // horizontal push
  X('bench', 'Bench press', 'hpush', ['chest', 'triceps', 'shoulders'], [['barbell', 'bench']], { main: true, level: 2, stress: ['shoulder'], cues: ['Shoulder blades pinned', 'Feet planted', 'Touch low chest', 'Press back towards the rack'] }),
  X('db-bench', 'Dumbbell bench press', 'hpush', ['chest', 'triceps'], [['dumbbell', 'bench']], { stress: ['shoulder'], anchor: ['bench', 0.37], cues: ['Elbows ~45°', 'Full stretch at the bottom'] }),
  X('incline-db', 'Incline dumbbell press', 'hpush', ['chest', 'shoulders'], [['dumbbell', 'bench']], { stress: ['shoulder'], anchor: ['bench', 0.32], cues: ['Bench at 30°', 'Press up and slightly in'] }),
  X('floor-press', 'Dumbbell floor press', 'hpush', ['chest', 'triceps'], [['dumbbell']], { noBench: true, anchor: ['bench', 0.34], cues: ['Lie on the floor with your knees bent', 'Elbows ~45° from your sides', 'Pause when your upper arms touch the floor', 'Press up and slightly in'] }),
  X('floor-fly', 'Dumbbell floor fly', 'hpush', ['chest'], [['dumbbell']], { iso: true, noBench: true, anchor: ['bench', 0.17], cues: ['Lie on the floor, slight bend in the elbows', 'Open wide until your upper arms touch the floor', 'Squeeze your chest to bring them back up'] }),
  X('chest-press', 'Machine chest press', 'hpush', ['chest', 'triceps'], [['machine']], { anchor: ['bench', 0.85], cues: ['Handles at mid-chest', 'Control the return'] }),
  X('pushup', 'Push-up', 'hpush', ['chest', 'triceps'], [[]], { bw: true, stress: ['wrist'], cues: ['Body in one straight line', 'Chest to the floor', 'Elbows at 45°'] }),
  X('dip', 'Dips', 'hpush', ['chest', 'triceps'], [['dipbar']], { bw: true, level: 2, stress: ['shoulder'], cues: ['Slight forward lean', 'Lower until shoulders are below elbows'] }),
  X('cable-fly', 'Cable fly', 'hpush', ['chest'], [['cable'], ['band']], { iso: true, cues: ['Soft elbows', 'Hug a big tree'] }),
  // vertical push
  X('ohp', 'Overhead press', 'vpush', ['shoulders', 'triceps'], [['barbell']], { main: true, level: 2, stress: ['shoulder', 'back'], cues: ['Glutes squeezed', 'Bar path straight up', 'Head through at the top'] }),
  X('db-ohp', 'Dumbbell shoulder press', 'vpush', ['shoulders', 'triceps'], [['dumbbell']], { stress: ['shoulder'], anchor: ['ohp', 0.4], cues: ['Ribs down', 'Press to just in front of your head'] }),
  X('pike-pushup', 'Pike push-up', 'vpush', ['shoulders', 'triceps'], [[]], { bw: true, level: 2, stress: ['shoulder', 'wrist'], cues: ['Hips high', 'Head travels in front of hands'] }),
  X('landmine', 'Half-kneeling landmine press', 'vpush', ['shoulders', 'chest'], [['barbell']], { anchor: ['ohp', 0.5], cues: ['Squeeze the down-side glute', 'Press up and forward'] }),
  // horizontal pull
  X('bb-row', 'Barbell row', 'hpull', ['back', 'biceps'], [['barbell']], { stress: ['back'], anchor: ['bench', 0.75], cues: ['Hinge to ~45°', 'Pull to your belly button', 'No jerking'] }),
  X('db-row', 'One-arm dumbbell row', 'hpull', ['back', 'biceps'], [['dumbbell']], { anchor: ['bench', 0.4], cues: ['Support yourself on a bench, chair or your thigh', 'Pull elbow to hip', 'Pause at the top'] }),
  X('db-bent-row', 'Bent-over dumbbell row', 'hpull', ['back', 'biceps'], [['dumbbell']], { noBench: true, stress: ['back'], anchor: ['bench', 0.34], cues: ['Hinge to ~45° with a flat back', 'Row both dumbbells to your hips', 'Lower slowly'] }),
  X('cable-row', 'Seated cable row', 'hpull', ['back', 'biceps'], [['cable'], ['machine']], { anchor: ['bench', 0.7], cues: ['Tall chest', 'Shoulder blades back then down'] }),
  X('inverted-row', 'Inverted row', 'hpull', ['back', 'biceps'], [['pullupbar'], ['barbell', 'rack']], { bw: true, cues: ['Body straight', 'Pull chest to the bar', 'Lower feet to make it easier'] }),
  X('band-row', 'Band row', 'hpull', ['back'], [['band']], { bw: true, cues: ['Anchor the band at chest height', 'Squeeze shoulder blades'] }),
  X('face-pull', 'Face pull', 'hpull', ['shoulders', 'back'], [['cable'], ['band']], { iso: true, cues: ['Pull to your forehead', 'Thumbs back', 'Great for shoulder health'] }),
  // vertical pull
  X('pullup', 'Pull-up', 'vpull', ['back', 'biceps'], [['pullupbar']], { bw: true, main: true, level: 2, cues: ['Start from a dead hang', 'Chest to the bar', 'Control the lower'] }),
  X('chinup', 'Chin-up', 'vpull', ['back', 'biceps'], [['pullupbar']], { bw: true, level: 2, cues: ['Palms facing you', 'Chin clearly over the bar'] }),
  X('neg-pullup', 'Negative pull-up', 'vpull', ['back', 'biceps'], [['pullupbar']], { bw: true, cues: ['Jump to the top', 'Lower over 4–5 seconds'] }),
  X('band-pullup', 'Band-assisted pull-up', 'vpull', ['back', 'biceps'], [['pullupbar', 'band']], { bw: true, cues: ['Use the lightest band that gets the reps'] }),
  X('pulldown', 'Lat pulldown', 'vpull', ['back', 'biceps'], [['cable'], ['machine']], { anchor: ['bench', 0.65], cues: ['Pull to the top of your chest', 'Lean back slightly', 'Elbows down to your ribs'] }),
  X('band-pulldown', 'Band pulldown', 'vpull', ['back'], [['band']], { bw: true, cues: ['Anchor the band high', 'Drive elbows down'] }),
  // single leg
  X('bss', 'Bulgarian split squat', 'lunge', ['quads', 'glutes'], [[], ['dumbbell']], { level: 2, stress: ['knee'], anchor: ['squat', 0.2], cues: ['Rear foot on a bench, sofa or chair', 'Front shin fairly vertical', 'Drop straight down'] }),
  X('rev-lunge', 'Reverse lunge', 'lunge', ['quads', 'glutes'], [[], ['dumbbell']], { stress: ['knee'], anchor: ['squat', 0.18], cues: ['Step back long', 'Back knee kisses the floor'] }),
  X('walk-lunge', 'Walking lunge', 'lunge', ['quads', 'glutes'], [[], ['dumbbell']], { stress: ['knee'], anchor: ['squat', 0.18], cues: ['Tall torso', 'Push through the front heel'] }),
  X('step-up', 'Step-up', 'lunge', ['quads', 'glutes'], [[], ['dumbbell']], { anchor: ['squat', 0.18], cues: ['Knee-height box', 'Don’t push off the back foot'] }),
  // core
  X('plank', 'Plank', 'core', ['core'], [[]], { bw: true, timed: true, cues: ['Squeeze glutes', 'Ribs down', 'Breathe'] }),
  X('side-plank', 'Side plank', 'core', ['core'], [[]], { bw: true, timed: true, cues: ['Stack hips', 'Push the floor away'] }),
  X('dead-bug', 'Dead bug', 'core', ['core'], [[]], { bw: true, cues: ['Lower back pressed down', 'Slow opposite arm and leg'] }),
  X('hollow', 'Hollow hold', 'core', ['core'], [[]], { bw: true, timed: true, level: 2, cues: ['Lower back glued to the floor', 'Bend knees to make it easier'] }),
  X('hang-knee', 'Hanging knee raise', 'core', ['core'], [['pullupbar']], { bw: true, level: 2, cues: ['No swinging', 'Curl the pelvis up'] }),
  X('pallof', 'Pallof press', 'core', ['core'], [['cable'], ['band']], { iso: true, cues: ['Resist the rotation', 'Press out and hold 2 s'] }),
  X('ab-wheel', 'Ab rollout', 'core', ['core'], [['barbell']], { bw: true, level: 3, stress: ['back'], cues: ['Hips tucked', 'Only go as far as you can control'] }),
  // arms / delts / calves / carry
  X('db-curl', 'Dumbbell curl', 'biceps', ['biceps'], [['dumbbell']], { iso: true, anchor: ['bench', 0.15], cues: ['Elbows pinned', 'Full range'] }),
  X('bb-curl', 'Barbell curl', 'biceps', ['biceps'], [['barbell']], { iso: true, anchor: ['bench', 0.35], cues: ['No swinging', 'Squeeze at the top'] }),
  X('hammer-curl', 'Hammer curl', 'biceps', ['biceps', 'forearms'], [['dumbbell']], { iso: true, anchor: ['bench', 0.16], cues: ['Thumbs up', 'Slow lower'] }),
  X('band-curl', 'Band curl', 'biceps', ['biceps'], [['band']], { iso: true, bw: true, cues: ['Stand on the band', 'Full squeeze'] }),
  X('pushdown', 'Triceps pushdown', 'triceps', ['triceps'], [['cable'], ['band']], { iso: true, anchor: ['bench', 0.3], cues: ['Elbows at your sides', 'Lock out fully'] }),
  X('oh-ext', 'Overhead triceps extension', 'triceps', ['triceps'], [['dumbbell'], ['cable']], { iso: true, anchor: ['bench', 0.2], cues: ['Elbows point forward', 'Deep stretch'] }),
  X('diamond', 'Close-grip push-up', 'triceps', ['triceps', 'chest'], [[]], { bw: true, stress: ['wrist'], cues: ['Hands under shoulders', 'Elbows brush ribs'] }),
  X('lat-raise', 'Lateral raise', 'delts', ['shoulders'], [['dumbbell'], ['cable'], ['band']], { iso: true, anchor: ['ohp', 0.12], cues: ['Lead with elbows', 'Stop at shoulder height', 'Slow lower'] }),
  X('front-raise', 'Front raise', 'delts', ['shoulders'], [['dumbbell'], ['cable'], ['band']], { iso: true, optional: true, cues: ['Slight bend in the elbows', 'Stop at shoulder height', 'No swinging'] }),
  X('rear-fly', 'Rear-delt fly', 'delts', ['shoulders', 'back'], [['dumbbell'], ['band'], ['cable']], { iso: true, anchor: ['ohp', 0.1], cues: ['Hinge forward', 'Pinkies lead'] }),
  X('calf-raise', 'Standing calf raise', 'calves', ['calves'], [[], ['dumbbell'], ['machine']], { iso: true, cues: ['Full stretch at the bottom', 'Pause at the top'] }),
  X('farmer', 'Farmer’s carry', 'carry', ['forearms', 'core'], [['dumbbell'], ['kettlebell']], { timed: true, anchor: ['deadlift', 0.3], cues: ['Tall posture', 'Short quick steps', 'Crush the handles'] }),
];
export const EX = Object.fromEntries(EXERCISES.map(e => [e.id, e]));

// Match exercise names from other apps or pasted text to ours.
const NAME_MAP = [[/front squat/, 'front-squat'], [/goblet/, 'goblet-squat'], [/leg press/, 'leg-press'], [/pistol/, 'pistol'], [/squat/, 'back-squat'], [/romanian|rdl|stiff/, 'rdl'], [/deadlift/, 'deadlift'], [/hip thrust/, 'hip-thrust'], [/glute bridge/, 'glute-bridge'], [/leg curl|hamstring curl/, 'leg-curl'], [/swing/, 'kb-swing'],
  [/floor press/, 'floor-press'], [/floor fly/, 'floor-fly'], [/bent.*(dumbbell|db).*row|(dumbbell|db).*bent.*row/, 'db-bent-row'],
  [/incline.*(dumbbell|db)/, 'incline-db'], [/(dumbbell|db).*bench|bench.*(dumbbell|db)/, 'db-bench'], [/chest press/, 'chest-press'], [/bench/, 'bench'], [/fly|flye|pec deck/, 'cable-fly'], [/dip/, 'dip'], [/push.?up/, 'pushup'],
  [/(dumbbell|db|seated).*(shoulder|overhead) press|arnold/, 'db-ohp'], [/overhead press|military|ohp|shoulder press/, 'ohp'], [/landmine/, 'landmine'],
  [/(dumbbell|db|one.arm).*row/, 'db-row'], [/cable row|seated row/, 'cable-row'], [/inverted row/, 'inverted-row'], [/row/, 'bb-row'], [/face pull/, 'face-pull'],
  [/chin.?up/, 'chinup'], [/pull.?up/, 'pullup'], [/pulldown|lat pull/, 'pulldown'], [/bulgarian|split squat/, 'bss'], [/lunge/, 'rev-lunge'], [/step.?up/, 'step-up'],
  [/plank/, 'plank'], [/knee raise|leg raise/, 'hang-knee'], [/pallof/, 'pallof'], [/rollout|ab wheel/, 'ab-wheel'], [/hammer/, 'hammer-curl'], [/(barbell|ez).*curl/, 'bb-curl'], [/curl/, 'db-curl'],
  [/pushdown|push down/, 'pushdown'], [/tricep|skull/, 'oh-ext'], [/lateral raise|side raise/, 'lat-raise'], [/front raise/, 'front-raise'], [/rear delt|reverse fly/, 'rear-fly'], [/calf/, 'calf-raise'], [/farmer/, 'farmer']];
export const mapName = n => { const t = n.toLowerCase(); return NAME_MAP.find(([re]) => re.test(t))?.[1] || null; };

export const available = (ex, kit) => ex.equip.some(opt => opt.every(item => kit.includes(item)));
export const canLoad = (ex, kit) => !ex.timed && ex.equip.some(opt => opt.length && opt.every(item => kit.includes(item)));

// True when the weight for this exercise comes from dumbbells: the first loaded option your kit covers.
export const usesDumbbells = (ex, kit) => !ex.timed && !!ex.equip.find(opt => opt.length && opt.every(i => kit.includes(i)))?.includes('dumbbell');

// Rank candidates for a pattern slot.
export function pickExercise(pattern, role, kit, { avoid = [], variant = 0, exclude = [], preferLoaded = false } = {}) {
  let c = EXERCISES.filter(e => e.pattern === pattern && !e.optional && available(e, kit) && !exclude.includes(e.id));
  if (kit.includes('bench')) c = c.filter(e => !e.noBench);
  if (!c.length) return null;
  // Dumbbell-only homes: choose moves you can keep adding weight to over bodyweight ones, unless they'd load a sore joint.
  const home = preferLoaded && kit.includes('dumbbell') && !['barbell', 'machine', 'cable'].some(i => kit.includes(i));
  if (home) {
    const loaded = c.filter(e => canLoad(e, kit) && !e.ballistic && !e.stress.some(s => avoid.includes(s)));
    if (loaded.length) c = loaded;
  }
  const bandOnly = e => e.equip.every(o => o.includes('band'));
  const weighted = e => e.equip.some(o => o.length && o.every(i => kit.includes(i)));
  const score = e => (role === 'main'
    ? (e.main ? 30 : 0) + (e.iso ? -25 : 0) + (e.ballistic ? -10 : 0) + (weighted(e) ? 5 : -5) + (e.level >= 2 ? 3 : 0) + (home && e.anchor ? 4 : 0)
    : (e.main ? -8 : 0) + (e.iso ? -2 : 0) + (e.ballistic ? -6 : 0) + (weighted(e) ? 3 : 0) + (e.anchor ? 2 : 0) + (e.level === 1 ? 2 : 0))
    - (bandOnly(e) ? 6 : 0) - (e.stress.some(s => avoid.includes(s)) ? 40 : 0) + (e.level === 3 ? -6 : 0);
  c = c.sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
  return c[Math.min(variant, c.length - 1)];
}
export const alternatives = (exId, kit) => {
  const e = EX[exId]; if (!e) return [];
  return EXERCISES.filter(x => x.pattern === e.pattern && x.id !== exId && available(x, kit));
};
