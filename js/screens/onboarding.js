import { store } from '../store.js';
import { step as slideStep, setText } from '../motion.js';
import { esc, icon, toast, U, wNum, fromUnit, wt, $, $$ } from '../ui.js';
import { generatePlan, GOAL_LABEL, LIFT_LABEL, DAY_NAMES, DAY_LONG, parseISO, daysBetween, iso, addDays, epley, SPLIT_LABEL, profileE1rm } from '../engine.js';
import { syncRuns } from '../running.js';
import { EQUIPMENT } from '../exercises.js';

const KITS = {
  gym: ['barbell', 'rack', 'bench', 'dumbbell', 'kettlebell', 'cable', 'machine', 'pullupbar', 'dipbar', 'band'],
  home: ['dumbbell', 'bench', 'pullupbar', 'band'],
  bw: ['pullupbar'],
};
let draft = null, step = 0;
const freshDraft = () => {
  const p = store.get().profile;
  return {
    name: p.name || '', age: p.age || '', gender: p.gender || '', bodyweight: p.bodyweight || '', experience: p.experience || '', goal: p.goal || '',
    kit: [...(p.kit || KITS.gym)], lifts: JSON.parse(JSON.stringify(p.lifts || {})), maxPullups: p.maxPullups ?? '', maxPushups: p.maxPushups ?? '',
    preferredDays: p.preferredDays || [0, 2, 4, 5], sessionMin: p.sessionMin || 60, conditioning: p.conditioning ?? false,
    testDate: p.testDate || '', testName: p.testName || '', injuries: p.injuryNotes ?? '', limitations: p.limitations || [], units: p.units || 'kg',
  };
};
const opt = (key, val, title, sub = '') => `<button type="button" class="opt ${draft[key] === val ? 'on' : ''}" data-set="${key}" data-val="${esc(val)}"><span class="grow"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="tick">${icon('check', 14)}</span></button>`;
const kitHas = items => items.every(i => draft.kit.includes(i)) && draft.kit.length === items.length;

const STEPS = [
  { title: 'Welcome to Forge', lead: 'A few quick questions and your coach will build a programme around you. Age and gender are optional — they only fine-tune starting weights.',
    body: () => `<label class="field"><span>First name</span><input class="input" data-in="name" value="${esc(draft.name)}" autocomplete="given-name"></label>
      <div class="grid2"><label class="field"><span>Age</span><input class="input" data-in="age" type="number" inputmode="numeric" value="${esc(draft.age)}"></label>
      <label class="field"><span>Gender</span><select class="input" data-in="gender">${['', 'Female', 'Male', 'Non-binary', 'Prefer not to say'].map(g => `<option ${draft.gender === g ? 'selected' : ''} value="${g}">${g || '—'}</option>`).join('')}</select></label></div>
      <div class="grid2"><label class="field"><span>Bodyweight</span><input class="input" data-in="bodyweight" type="number" inputmode="decimal" value="${draft.bodyweight ? +wNum(draft.bodyweight).toFixed(1) : ''}"></label>
      <label class="field"><span>Units</span><div class="seg" id="unitSeg"><button type="button" data-u="kg" class="${draft.units === 'kg' ? 'on' : ''}">kg</button><button type="button" data-u="lb" class="${draft.units === 'lb' ? 'on' : ''}">lb</button></div></label></div>`,
    valid: () => !draft.name.trim() ? 'Please add your name.' : draft.bodyweight && (draft.bodyweight < 30 || draft.bodyweight > 250) ? 'Check your bodyweight.' : '' },
  { title: 'How experienced are you with strength training?', lead: '',
    body: () => opt('experience', 'new', 'Brand new', 'Never followed a programme') + opt('experience', 'beginner', 'Beginner', 'Under a year of regular training') + opt('experience', 'intermediate', 'Intermediate', '1–3 years, know the main lifts') + opt('experience', 'advanced', 'Advanced', '3+ years of structured training') + opt('experience', 'elite', 'Competitive', 'Powerlifting, weightlifting or similar'),
    valid: () => draft.experience ? '' : 'Choose the closest option.' },
  { title: 'What’s your main goal?', lead: 'This sets your sets, reps, loads and rest times.',
    body: () => Object.entries(GOAL_LABEL).map(([k, l]) => opt('goal', k, l, { strength: 'Heavier lifts, lower reps', muscle: 'Hypertrophy-focused volume', general: 'Balanced strength and fitness', fatloss: 'Strength + conditioning, short rests', calisthenics: 'Pull-ups, dips, push-ups, pistols', powerlifting: 'Squat, bench, deadlift — peak on a date' }[k])).join(''),
    valid: () => draft.goal ? '' : 'Choose a goal.' },
  { title: 'What equipment do you have?', lead: 'Pick a preset, then fine-tune. Exercises are chosen from what you have.',
    body: () => `<div class="grid3" style="margin-bottom:14px">${[['gym', 'Full gym'], ['home', 'Home dumbbells'], ['bw', 'Bodyweight']].map(([k, l]) => `<button type="button" class="fchip ${kitHas(KITS[k]) ? 'on' : ''}" data-kit="${k}" style="border-radius:14px;padding:14px 8px">${l}</button>`).join('')}</div>
      <div class="row wrap gap-s">${Object.entries(EQUIPMENT).map(([k, l]) => `<button type="button" class="fchip ${draft.kit.includes(k) ? 'on' : ''}" data-eq="${k}">${l}</button>`).join('')}</div>`,
    valid: () => '' },
  { title: 'Your current strength', lead: 'Your best recent set — weight and reps — for any lift you do. Skip the rest and we’ll estimate from your bodyweight, then learn from your logs.',
    body: () => `${['squat', 'bench', 'deadlift', 'ohp'].map(k => `<div class="row gap" style="margin-bottom:10px"><b style="flex:1.2">${LIFT_LABEL[k]}</b>
        <input class="input" style="flex:1;text-align:center" data-lw="${k}" type="number" inputmode="decimal" placeholder="${U()}" value="${draft.lifts[k]?.w ? +wNum(draft.lifts[k].w).toFixed(1) : ''}"><span class="muted">×</span>
        <input class="input" style="flex:.7;text-align:center" data-lr="${k}" type="number" inputmode="numeric" placeholder="reps" value="${draft.lifts[k]?.r || ''}"></div>`).join('')}
      <div class="grid2" style="margin-top:14px"><label class="field"><span>Max strict pull-ups</span><input class="input" data-in="maxPullups" type="number" inputmode="numeric" value="${esc(draft.maxPullups)}"></label>
      <label class="field"><span>Max push-ups</span><input class="input" data-in="maxPushups" type="number" inputmode="numeric" value="${esc(draft.maxPushups)}"></label></div>
      <div id="e1"></div>`,
    valid: () => {
      for (const [k, l] of Object.entries(draft.lifts)) if (l && ((l.w && !l.r) || (!l.w && l.r))) return `Add both weight and reps for ${LIFT_LABEL[k].toLowerCase()} (or leave both blank).`;
      for (const [k, l] of Object.entries(draft.lifts)) if (l?.r > 20) return `Use a set of 20 reps or fewer for ${LIFT_LABEL[k].toLowerCase()}.`;
      return '';
    } },
  { title: 'When can you train?', lead: 'Pick your lifting days. Your split is chosen from how many you pick.',
    body: () => `<label class="field"><span>Lifting days (${draft.preferredDays.length})</span><div class="daypick">${DAY_NAMES.map((d, i) => `<button type="button" data-d="${i}" class="${draft.preferredDays.includes(i) ? 'on' : ''}">${d.slice(0, 2)}</button>`).join('')}</div></label>
      ${draft.preferredDays.length >= 2 && draft.preferredDays.length <= 6 ? `<div class="note-box" style="margin-bottom:14px">Your split: <b>${SPLIT_LABEL[draft.preferredDays.length]}</b></div>` : ''}
      <label class="field"><span>Session length</span><div class="seg">${[30, 45, 60, 75, 90].map(n => `<button type="button" data-min="${n}" class="${draft.sessionMin === n ? 'on' : ''}">${n}</button>`).join('')}</div></label>
      <div class="card row between" style="margin-top:6px"><div><b>Add conditioning days</b><div class="small muted">Cardio + mobility on rest days</div></div><label class="switch"><input type="checkbox" data-chk="conditioning" ${draft.conditioning ? 'checked' : ''}><i></i></label></div>`,
    valid: () => draft.preferredDays.length < 2 ? 'Pick at least 2 days.' : draft.preferredDays.length > 6 ? 'Pick 6 days at most — you need a rest day.' : '' },
  { title: 'Testing your max?', lead: 'Optional. Add a test day or meet date and we’ll peak your strength for it, with a deload and attempt plan.',
    body: () => `<label class="field"><span>Test or meet date</span><input class="input" type="date" data-in="testDate" min="${iso(addDays(new Date(), 21))}" value="${esc(draft.testDate)}"></label>
      <label class="field"><span>Name (optional)</span><input class="input" data-in="testName" placeholder="e.g. Club powerlifting meet" value="${esc(draft.testName)}"></label>
      ${draft.testDate ? '<button type="button" class="linkbtn" id="clrTest">Remove test date</button>' : '<p class="small muted">Leave blank for a standard training block with deloads every 4th week.</p>'}`,
    valid: () => draft.testDate && daysBetween(new Date(), parseISO(draft.testDate)) < 21 ? 'Give yourself at least 3 weeks to peak.' : '' },
  { title: 'Any injuries or limitations?', lead: 'We’ll steer around exercises that load sore joints.',
    body: () => `<div class="row wrap gap-s" style="margin-bottom:14px">${['Knee', 'Lower back', 'Shoulder', 'Wrist / elbow', 'Hip', 'Returning from injury'].map(x => `<button type="button" class="fchip ${draft.limitations.includes(x) ? 'on' : ''}" data-lim="${x}">${x}</button>`).join('')}</div>
      <label class="field"><span>Anything else your coach should know?</span><textarea class="input" data-in="injuries" placeholder="e.g. left shoulder clicks overhead">${esc(draft.injuries)}</textarea></label>`,
    valid: () => '' },
];

export const onboarding = {
  full: true, tabs: false,
  render() {
    if (!draft) { draft = freshDraft(); step = 0; }
    if (step >= STEPS.length) return `<div class="ob screen" style="justify-content:center;align-items:center;text-align:center"><div style="width:84px;height:84px;border-radius:50%;background:var(--lime);display:grid;place-items:center;margin:0 auto 20px">${icon('dumbbell', 40)}</div><h1>Building your programme…</h1><p class="muted" id="bs">Analysing your strength</p></div>`;
    const s = STEPS[step];
    return `<div class="ob screen">
      <div class="ob-top">${step > 0 ? `<button class="iconbtn" id="obBack" aria-label="Back">${icon('back')}</button>` : '<span style="width:40px"></span>'}
        <div class="ob-prog bar"><i style="width:${(step + 1) / (STEPS.length + 1) * 100}%;background:var(--ink)"></i></div><span class="small muted">${step + 1}/${STEPS.length}</span></div>
      <div class="ob-body"><h1>${esc(s.title)}</h1>${s.lead ? `<p class="lead">${esc(s.lead)}</p>` : ''}${s.body()}</div>
      <div class="ob-foot"><p class="err" id="oberr"></p><button class="btn block" id="obNext">${step === STEPS.length - 1 ? 'Build my programme' : 'Continue'}</button></div></div>`;
  },
  mount(root) {
    if (step >= STEPS.length) return runBuild(root);
    const rr = (dir = 0) => slideStep(root, dir, () => { root.innerHTML = this.render(); this.mount(root); });
    const uOf = () => draft.units;
    $$('[data-set]', root).forEach(b => b.onclick = () => { draft[b.dataset.set] = b.dataset.val; $$(`[data-set="${b.dataset.set}"]`, root).forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-in]', root).forEach(i => i.oninput = () => {
      const k = i.dataset.in;
      draft[k] = i.type === 'number' ? (i.value === '' ? '' : +i.value) : i.value;
      if (k === 'bodyweight' && draft[k] !== '') draft[k] = uOf() === 'lb' ? draft[k] / 2.20462 : draft[k];
    });
    $$('[data-u]', root).forEach(b => b.onclick = () => { draft.units = b.dataset.u; store.update(s => { s.profile.units = draft.units; }); rr(); });
    $$('[data-kit]', root).forEach(b => b.onclick = () => { draft.kit = [...KITS[b.dataset.kit]]; rr(); });
    $$('[data-eq]', root).forEach(b => b.onclick = () => { const k = b.dataset.eq; draft.kit = draft.kit.includes(k) ? draft.kit.filter(x => x !== k) : [...draft.kit, k]; rr(); });
    const showE1 = () => {
      const el = $('#e1', root); if (!el) return;
      const rows = Object.entries(draft.lifts).filter(([, l]) => l?.w && l?.r).map(([k, l]) => `${LIFT_LABEL[k]} ≈ <b>${wt(epley(l.w, l.r), 0)}</b>`);
      el.innerHTML = rows.length ? `<div class="note-box">Estimated 1RM: ${rows.join(' · ')}</div>` : '';
    };
    $$('[data-lw],[data-lr]', root).forEach(i => i.oninput = () => {
      const k = i.dataset.lw || i.dataset.lr; draft.lifts[k] = draft.lifts[k] || {};
      if (i.dataset.lw) draft.lifts[k].w = i.value ? fromUnit(+i.value) : 0; else draft.lifts[k].r = i.value ? +i.value : 0;
      showE1();
    });
    showE1();
    $$('[data-d]', root).forEach(b => b.onclick = () => { const d = +b.dataset.d; draft.preferredDays = draft.preferredDays.includes(d) ? draft.preferredDays.filter(x => x !== d) : [...draft.preferredDays, d].sort(); rr(); });
    $$('[data-min]', root).forEach(b => b.onclick = () => { draft.sessionMin = +b.dataset.min; $$('[data-min]', root).forEach(x => x.classList.toggle('on', x === b)); });
    $$('[data-chk]', root).forEach(i => i.onchange = () => { draft[i.dataset.chk] = i.checked; });
    $$('[data-lim]', root).forEach(b => b.onclick = () => { const x = b.dataset.lim; draft.limitations = draft.limitations.includes(x) ? draft.limitations.filter(y => y !== x) : [...draft.limitations, x]; b.classList.toggle('on'); });
    const ct = $('#clrTest', root); if (ct) ct.onclick = () => { draft.testDate = ''; rr(); };
    const back = $('#obBack', root); if (back) back.onclick = () => { step--; rr(-1); };
    $('#obNext', root).onclick = () => {
      const err = STEPS[step].valid(); if (err) { $('#oberr', root).textContent = err; return; }
      if (step === 3 && !draft.kit.length) draft.kit = [];
      window.scrollTo(0, 0); step++; rr(1);
    };
  },
};

async function runBuild(root) {
  for (const m of ['Analysing your strength', 'Choosing your exercises', 'Setting loads and progressions', 'Scheduling deloads']) { setText($('#bs', root), m); await new Promise(r => setTimeout(r, 420)); }
  const st = store.get();
  const lifts = Object.fromEntries(Object.entries(draft.lifts).filter(([, l]) => l?.w > 0 && l?.r > 0));
  const profile = {
    ...st.profile, ...draft, lifts, onboarded: true, age: draft.age ? +draft.age : null, bodyweight: draft.bodyweight ? +draft.bodyweight : null,
    maxPullups: draft.maxPullups === '' ? null : +draft.maxPullups, maxPushups: draft.maxPushups === '' ? null : +draft.maxPushups,
    daysPerWeek: draft.preferredDays.length, injuryNotes: draft.injuries, injuries: [draft.limitations.join(', '), draft.injuries].filter(Boolean).join('. '),
  };
  let plan;
  try { plan = generatePlan(profile); } catch (e) { console.error(e); toast('Something went wrong building your programme. Please try again.', 'err'); step--; root.innerHTML = onboarding.render(); onboarding.mount(root); return; }
  store.update(s => { s.profile = profile; s.plan = plan; syncRuns(s); if (profile.bodyweight && !s.bodyweight.length) s.bodyweight.push({ date: iso(new Date()), kg: profile.bodyweight }); });
  draft = null; step = 0;
  const phases = [...new Set(plan.weeks.map(w => w.phase))];
  root.innerHTML = `<div class="screen"><p class="tiny" style="margin-top:20px">Your programme is ready</p>
    <h1 style="margin:8px 0 18px">${esc(profile.name)}, here’s your ${plan.weeks.length}-week programme</h1>
    <div class="card ink"><div class="grid3">
      <div><div class="muted small">Weeks</div><div class="big-num" style="font-size:34px">${plan.weeks.length}</div></div>
      <div><div class="muted small">Sessions / wk</div><div class="big-num" style="font-size:34px">${profile.daysPerWeek}</div></div>
      <div><div class="muted small">Minutes</div><div class="big-num" style="font-size:34px">${profile.sessionMin}</div></div></div>
      <hr class="sep" style="border-color:rgba(255,255,255,.12)"><div class="row between"><span class="muted">Split</span><b>${esc(plan.split)}</b></div>
      <div class="row between" style="margin-top:6px"><span class="muted">Goal</span><b>${esc(GOAL_LABEL[profile.goal])}</b></div></div>
    <div class="card"><h3>Training phases</h3>${phases.map(ph => { const n = plan.weeks.filter(w => w.phase === ph).length; return `<div class="kv"><span>${ph}</span><b>${n} week${n > 1 ? 's' : ''}</b></div>`; }).join('')}</div>
    <div class="card"><h3>Starting estimates</h3><p class="small muted" style="margin:4px 0 6px">Loads update automatically from what you log.</p>${['squat', 'bench', 'deadlift', 'ohp'].map(k => { const e = profileE1rm(profile, k); return `<div class="kv"><span>${LIFT_LABEL[k]} 1RM</span><b>${wt(e.kg, 0)}${e.est ? ' <span class="muted small">est.</span>' : ''}</b></div>`; }).join('')}</div>
    <button class="btn block lime" id="go">Start training</button></div>`;
  $('#go', root).onclick = () => { location.hash = '#/home'; };
}
export function resetOnboarding() { draft = null; step = 0; }
void DAY_LONG;
