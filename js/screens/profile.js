import { store, newId, resetAll } from '../store.js';
import { rerender, go } from '../nav.js';
import { esc, icon, toast, confirmSheet, sheet, closeSheet, download, pickFile, niceDate, wt, wNum, fromUnit, vol, U, todayISO, $, $$ } from '../ui.js';
import { lineChart } from '../charts.js';
import { GOAL_LABEL, LIFT_LABEL, DAY_NAMES, iso, addDays, parseISO, epley, daysBetween } from '../engine.js';
import { EQUIPMENT, EX } from '../exercises.js';
import { totals, weekStreak } from '../stats.js';
import { rebuildPlan } from './plan.js';

const back = `<button class="iconbtn" onclick="history.back()" aria-label="Back">${icon('back')}</button>`;

export const profile = {
  tab: 'profile',
  render() {
    const s = store.get(), p = s.profile, t = totals(s.logs), bw = [...s.bodyweight].sort((a, b) => a.date.localeCompare(b.date));
    const li = (href, ic, title, sub = '') => `<a class="li" href="${href}"><span class="ic">${icon(ic, 18)}</span><span class="tx"><b>${title}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${icon('chev', 18)}</a>`;
    return `<div class="screen">
      <div class="row gap" style="margin:8px 0 20px"><div class="avatar">${esc((p.name || '?')[0].toUpperCase())}</div>
        <div class="grow"><h2>${esc(p.name)}</h2><div style="margin-top:6px"><span class="pill">${esc(GOAL_LABEL[p.goal] || 'No goal set')}</span></div></div>
        <a class="iconbtn" href="#/profile/edit" aria-label="Edit profile">${icon('edit', 18)}</a></div>
      <div class="grid3" style="margin-bottom:10px">
        <div class="stat"><span>Workouts</span><b>${t.count}</b><span>logged</span></div>
        <div class="stat"><span>Volume</span><b>${vol(t.volume).split(' ')[0]}</b><span>${U()} lifted</span></div>
        <div class="stat"><span>Time</span><b>${Math.round(t.sec / 3600)}</b><span>hours</span></div>
        <div class="stat"><span>Sets</span><b>${t.sets}</b><span>total</span></div>
        <div class="stat"><span>Streak</span><b>${weekStreak(s.logs)}</b><span>weeks</span></div>
        <div class="stat"><span>Bodyweight</span><b style="font-size:20px">${bw.length ? wt(bw.at(-1).kg) : '–'}</b><span>&nbsp;</span></div></div>
      <div class="card"><div class="row between"><h3>Bodyweight</h3><button class="btn sm" id="bwAdd">Log weight</button></div>
        ${bw.length >= 2 ? `<div style="margin-top:10px">${lineChart(bw.slice(-30).map(x => ({ label: x.date.slice(5).split('-').reverse().join('/'), value: wNum(x.kg), tip: `${niceDate(x.date, { full: true })}: ${wt(x.kg)}` })), { height: 120, fmt: v => v.toFixed(1), color: 'var(--accent)' })}</div>` : `<p class="small muted" style="margin:8px 0 0">${bw.length ? 'Log again to see your trend.' : 'Track your bodyweight to see trends and strength-to-weight levels.'}</p>`}</div>
      <div class="section-title"><h3>Training</h3></div>
      <div class="list">${li('#/prefs', 'plan', 'Programme settings', `${p.daysPerWeek || '–'} days · ${p.sessionMin || 60} min${p.testDate ? ' · test ' + niceDate(p.testDate, { full: true }) : ''}`)}${li('#/history', 'clock', 'Training history', `${t.count} workouts`)}${li('#/test', 'calc', 'Tools & test day')}</div>
      <div class="section-title"><h3>App</h3></div>
      <div class="list">
        ${li('#/imports', 'dumbbell', 'Import workouts', 'From Strong or Hevy')}
        ${li('#/notifications', 'bell', 'Notifications', s.settings.notifications ? `Daily reminder ${s.settings.reminderTime}` : 'Off')}
        ${li('#/coach-settings', 'coach', 'AI coach', s.settings.coachKey ? 'Claude connected' : 'Built-in coach')}
        <div class="li"><span class="ic">${icon('progress', 18)}</span><span class="tx"><b>Units</b></span><div class="seg" style="width:130px" id="units"><button data-u="kg" class="${U() === 'kg' ? 'on' : ''}">kg</button><button data-u="lb" class="${U() === 'lb' ? 'on' : ''}">lb</button></div></div>
        <label class="li"><span class="ic">${icon('timer', 18)}</span><span class="tx"><b>Rest timer sound</b><small>Beep and vibrate when rest is over</small></span><span class="switch"><input type="checkbox" id="snd" ${s.settings.restSound ? 'checked' : ''}><i></i></span></label></div>
      <div class="section-title"><h3>Your data</h3></div>
      <div class="list">
        <button class="li" id="exp"><span class="ic">⬇️</span><span class="tx"><b>Export backup</b><small>Download all your data as a file</small></span></button>
        <button class="li" id="imp"><span class="ic">⬆️</span><span class="tx"><b>Restore from backup</b><small>Replace data on this device</small></span></button>
        <button class="li" id="reset"><span class="ic">🗑️</span><span class="tx"><b style="color:var(--danger)">Reset app</b><small>Erase your programme, workouts and settings</small></span></button></div>
      <p class="small muted center">Forge · your data stays on this device</p></div>`;
  },
  mount(root) {
    $$('[data-u]', root).forEach(b => b.onclick = () => { store.update(s => { s.profile.units = b.dataset.u; }); rerender(); });
    $('#snd', root).onchange = e => store.update(s => { s.settings.restSound = e.target.checked; });
    $('#bwAdd', root).onclick = () => sheet(`<h3>Log bodyweight</h3><div class="grid2"><label class="field"><span>Weight (${U()})</span><input class="input" id="bwv" type="number" inputmode="decimal" step="0.1"></label><label class="field"><span>Date</span><input class="input" id="bwd" type="date" max="${todayISO()}" value="${todayISO()}"></label></div><p class="err" id="bwe"></p><button class="btn block" id="bwGo">Save</button>`, {
      onMount(el) { el.querySelector('#bwGo').onclick = () => { const kg = fromUnit(+el.querySelector('#bwv').value), d = el.querySelector('#bwd').value; if (!(kg >= 30 && kg <= 250)) return el.querySelector('#bwe').textContent = 'Enter a realistic bodyweight.'; store.update(s => { s.bodyweight = s.bodyweight.filter(x => x.date !== d); s.bodyweight.push({ date: d, kg }); const last = [...s.bodyweight].sort((a, b) => a.date.localeCompare(b.date)).at(-1); s.profile.bodyweight = last.kg; }); closeSheet(); toast('Bodyweight saved.', 'ok'); rerender(); }; },
    });
    $('#exp', root).onclick = () => { download(`forge-backup-${iso(new Date())}.json`, store.exportJSON()); toast('Backup downloaded.', 'ok'); };
    $('#imp', root).onclick = async () => {
      const f = await pickFile('.json,application/json'); if (!f) return;
      if (!(await confirmSheet('Restore this backup?', 'Your current data on this device will be replaced.', 'Restore'))) return;
      try { store.importJSON(await f.text()); toast('Backup restored.', 'ok'); go('#/home'); } catch (e) { toast(e.message || 'Could not read that file.', 'err'); }
    };
    $('#reset', root).onclick = async () => { if (await confirmSheet('Reset Forge?', 'This permanently erases your programme, every workout and your settings. Export a backup first if you want to keep anything.', 'Erase everything', true)) { resetAll(); toast('App reset.'); go('#/onboarding'); } };
  },
};

export const editProfile = {
  tab: 'profile',
  render() {
    const p = store.get().profile;
    return `<div class="screen"><div class="topbar">${back}<h2>Edit profile</h2></div><form id="pf" novalidate>
      <label class="field"><span>Name</span><input class="input" name="name" value="${esc(p.name)}"></label>
      <div class="grid2"><label class="field"><span>Age</span><input class="input" name="age" type="number" inputmode="numeric" value="${p.age || ''}"></label>
      <label class="field"><span>Gender</span><select class="input" name="gender">${['', 'Female', 'Male', 'Non-binary', 'Prefer not to say'].map(g => `<option ${p.gender === g ? 'selected' : ''} value="${g}">${g || '—'}</option>`).join('')}</select></label></div>
      <div class="tiny" style="margin:8px 0 10px">Best recent sets (weight × reps)</div>
      ${['squat', 'bench', 'deadlift', 'ohp'].map(k => `<div class="row gap" style="margin-bottom:10px"><b style="flex:1.2">${LIFT_LABEL[k]}</b><input class="input" style="flex:1;text-align:center" name="w_${k}" type="number" inputmode="decimal" placeholder="${U()}" value="${p.lifts?.[k]?.w ? +wNum(p.lifts[k].w).toFixed(1) : ''}"><span class="muted">×</span><input class="input" style="flex:.7;text-align:center" name="r_${k}" type="number" inputmode="numeric" placeholder="reps" value="${p.lifts?.[k]?.r || ''}"></div>`).join('')}
      <div class="grid2"><label class="field"><span>Max pull-ups</span><input class="input" name="maxPullups" type="number" inputmode="numeric" value="${p.maxPullups ?? ''}"></label><label class="field"><span>Max push-ups</span><input class="input" name="maxPushups" type="number" inputmode="numeric" value="${p.maxPushups ?? ''}"></label></div>
      <p class="small muted">Your logged workouts always take priority over these starting numbers.</p>
      <p class="err" id="pe"></p><button class="btn block">Save</button></form></div>`;
  },
  mount(root) {
    const f = $('#pf', root);
    f.onsubmit = e => {
      e.preventDefault(); const err = $('#pe', root);
      const name = f.name.value.trim(); if (!name) return err.textContent = 'Name can’t be empty.';
      const lifts = {};
      for (const k of ['squat', 'bench', 'deadlift', 'ohp']) { const w = +f['w_' + k].value, r = +f['r_' + k].value; if ((w && !r) || (!w && r)) return err.textContent = `Add both weight and reps for ${LIFT_LABEL[k].toLowerCase()}.`; if (r > 20) return err.textContent = 'Use sets of 20 reps or fewer.'; if (w) lifts[k] = { w: fromUnit(w), r }; }
      store.update(s => Object.assign(s.profile, { name, age: +f.age.value || null, gender: f.gender.value, lifts, maxPullups: f.maxPullups.value === '' ? null : +f.maxPullups.value, maxPushups: f.maxPushups.value === '' ? null : +f.maxPushups.value }));
      toast('Profile saved.', 'ok'); history.back();
    };
    void epley;
  },
};

export const prefs = {
  tab: 'profile',
  render() {
    const p = store.get().profile, kit = p.kit || [];
    return `<div class="screen"><div class="topbar">${back}<h2>Programme settings</h2></div><form id="tf" novalidate>
      <label class="field"><span>Goal</span><select class="input" name="goal">${Object.entries(GOAL_LABEL).map(([k, l]) => `<option value="${k}" ${p.goal === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Experience</span><select class="input" name="experience">${[['new', 'Brand new'], ['beginner', 'Beginner'], ['intermediate', 'Intermediate'], ['advanced', 'Advanced'], ['elite', 'Competitive']].map(([k, l]) => `<option value="${k}" ${p.experience === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="field"><span>Equipment</span><div class="row wrap gap-s">${Object.entries(EQUIPMENT).map(([k, l]) => `<button type="button" class="fchip ${kit.includes(k) ? 'on' : ''}" data-eq="${k}">${l}</button>`).join('')}</div></label>
      <label class="field"><span>Lifting days</span><div class="daypick">${DAY_NAMES.map((d, i) => `<button type="button" data-d="${i}" class="${(p.preferredDays || []).includes(i) ? 'on' : ''}">${d.slice(0, 2)}</button>`).join('')}</div></label>
      <label class="field"><span>Session length (min)</span><select class="input" name="sessionMin">${[30, 45, 60, 75, 90].map(n => `<option ${p.sessionMin === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="row between card flat" style="margin-bottom:14px"><span><b>Conditioning days</b><div class="small muted">Cardio + mobility on rest days</div></span><span class="switch"><input type="checkbox" name="conditioning" ${p.conditioning ? 'checked' : ''}><i></i></span></label>
      <div class="grid2"><label class="field"><span>Test / meet date</span><input class="input" name="testDate" type="date" min="${iso(addDays(new Date(), 21))}" value="${esc(p.testDate || '')}"></label><label class="field"><span>Name</span><input class="input" name="testName" value="${esc(p.testName || '')}" placeholder="optional"></label></div>
      <label class="field"><span>Injuries & limitations</span><textarea class="input" name="injuries">${esc(p.injuries || '')}</textarea></label>
      <p class="err" id="te"></p><button class="btn block">Save & rebuild programme</button><p class="small muted center">Completed sessions are kept. Future sessions are regenerated.</p></form>
      <button class="btn ghost block" id="redo" style="margin-top:8px">Redo full onboarding</button></div>`;
  },
  mount(root) {
    const f = $('#tf', root), p = store.get().profile;
    let days = [...(p.preferredDays || [])], kit = [...(p.kit || [])];
    $$('[data-d]', root).forEach(b => b.onclick = () => { const d = +b.dataset.d; days = days.includes(d) ? days.filter(x => x !== d) : [...days, d]; b.classList.toggle('on'); });
    $$('[data-eq]', root).forEach(b => b.onclick = () => { const k = b.dataset.eq; kit = kit.includes(k) ? kit.filter(x => x !== k) : [...kit, k]; b.classList.toggle('on'); });
    f.onsubmit = e => {
      e.preventDefault(); const err = $('#te', root);
      if (days.length < 2 || days.length > 6) return err.textContent = 'Choose between 2 and 6 lifting days.';
      if (f.testDate.value && daysBetween(new Date(), parseISO(f.testDate.value)) < 21) return err.textContent = 'Test date must be at least 3 weeks away.';
      store.update(s => Object.assign(s.profile, { goal: f.goal.value, experience: f.experience.value, kit, preferredDays: days.sort(), daysPerWeek: days.length, sessionMin: +f.sessionMin.value, conditioning: f.conditioning.checked, testDate: f.testDate.value, testName: f.testName.value.trim(), injuries: f.injuries.value.trim(), injuryNotes: f.injuries.value.trim(), limitations: [] }));
      rebuildPlan(); toast('Saved — programme rebuilt.', 'ok'); go('#/plan');
    };
    $('#redo', root).onclick = () => go('#/onboarding');
  },
};

// ---------- imports from Strong / Hevy ----------
const NAME_MAP = [[/front squat/, 'front-squat'], [/goblet/, 'goblet-squat'], [/leg press/, 'leg-press'], [/pistol/, 'pistol'], [/squat/, 'back-squat'], [/romanian|rdl|stiff/, 'rdl'], [/deadlift/, 'deadlift'], [/hip thrust/, 'hip-thrust'], [/glute bridge/, 'glute-bridge'], [/leg curl|hamstring curl/, 'leg-curl'], [/swing/, 'kb-swing'],
  [/incline.*(dumbbell|db)/, 'incline-db'], [/(dumbbell|db).*bench|bench.*(dumbbell|db)/, 'db-bench'], [/chest press/, 'chest-press'], [/bench/, 'bench'], [/fly|flye|pec deck/, 'cable-fly'], [/dip/, 'dip'], [/push.?up/, 'pushup'],
  [/(dumbbell|db|seated).*(shoulder|overhead) press|arnold/, 'db-ohp'], [/overhead press|military|ohp|shoulder press/, 'ohp'], [/landmine/, 'landmine'],
  [/(dumbbell|db|one.arm).*row/, 'db-row'], [/cable row|seated row/, 'cable-row'], [/inverted row/, 'inverted-row'], [/row/, 'bb-row'], [/face pull/, 'face-pull'],
  [/chin.?up/, 'chinup'], [/pull.?up/, 'pullup'], [/pulldown|lat pull/, 'pulldown'], [/bulgarian|split squat/, 'bss'], [/lunge/, 'rev-lunge'], [/step.?up/, 'step-up'],
  [/plank/, 'plank'], [/knee raise|leg raise/, 'hang-knee'], [/pallof/, 'pallof'], [/rollout|ab wheel/, 'ab-wheel'], [/hammer/, 'hammer-curl'], [/(barbell|ez).*curl/, 'bb-curl'], [/curl/, 'db-curl'],
  [/pushdown|push down/, 'pushdown'], [/tricep|skull/, 'oh-ext'], [/lateral raise|side raise/, 'lat-raise'], [/rear delt|reverse fly/, 'rear-fly'], [/calf/, 'calf-raise'], [/farmer/, 'farmer']];
const mapName = n => { const t = n.toLowerCase(); return NAME_MAP.find(([re]) => re.test(t))?.[1] || null; };
function parseCsv(text) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ',' || c === ';') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (cur || row.length) { row.push(cur); rows.push(row); row = []; cur = ''; } if (c === '\r' && text[i + 1] === '\n') i++; } else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
function importWorkouts(text) {
  const rows = parseCsv(text.replace(/^﻿/, '')); if (rows.length < 2) throw new Error('That file is empty.');
  const h = rows[0].map(x => x.trim().toLowerCase()), col = (...n) => h.findIndex(x => n.includes(x));
  const hevy = col('exercise_title') >= 0;
  const iDate = hevy ? col('start_time') : col('date'), iName = hevy ? col('title') : col('workout name'), iEx = hevy ? col('exercise_title') : col('exercise name');
  const iW = hevy ? (col('weight_kg') >= 0 ? col('weight_kg') : col('weight_lbs')) : col('weight'), iR = col('reps'), iSec = hevy ? col('duration_seconds') : col('seconds'), iType = hevy ? col('set_type') : -1;
  const lbs = hevy ? col('weight_kg') < 0 : U() === 'lb';
  if (iDate < 0 || iEx < 0 || iR < 0) throw new Error('Unrecognised CSV — export from Strong (Settings → Export data) or Hevy (Settings → Export workouts).');
  const by = new Map(); let unknown = new Set();
  for (const r of rows.slice(1)) {
    if (!r[iEx]) continue;
    if (iType >= 0 && /warm/i.test(r[iType])) continue;
    const exId = mapName(r[iEx]); if (!exId) { unknown.add(r[iEx]); continue; }
    const d = new Date(r[iDate].replace(/(\d+) (\w+) (\d{4}),? /, '$1 $2 $3 ')); if (isNaN(d)) continue;
    const key = r[iDate] + '|' + (r[iName] || '');
    if (!by.has(key)) by.set(key, { id: newId(), date: `${iso(d)}T${d.toTimeString().slice(0, 5)}`, name: r[iName] || 'Imported workout', type: 'custom', source: 'import', durationSec: 0, exercises: [] });
    const l = by.get(key); let e = l.exercises.find(x => x.exId === exId); if (!e) { e = { exId, sets: [] }; l.exercises.push(e); }
    const w = parseFloat(r[iW]) || 0, reps = parseFloat(r[iR]) || (EX[exId].timed ? parseFloat(r[iSec]) || 0 : 0);
    if (reps > 0) e.sets.push({ w: lbs ? w / 2.20462 : w, r: Math.round(reps), done: true });
  }
  const logs = [...by.values()].filter(l => l.exercises.some(e => e.sets.length));
  let n = 0;
  store.update(s => { const have = new Set(s.logs.map(l => l.date)); for (const l of logs) if (!have.has(l.date)) { s.logs.push(l); n++; } });
  return { n, unknown: [...unknown] };
}

export const imports = {
  tab: 'profile',
  render: () => `<div class="screen"><div class="topbar">${back}<h2>Import workouts</h2></div>
    <div class="list">
      <div class="li"><span class="ic">💪</span><span class="tx"><b>Strong</b><small>Settings → Export data → CSV</small></span><button class="btn sm ghost" data-imp>Choose</button></div>
      <div class="li"><span class="ic">🏋️</span><span class="tx"><b>Hevy</b><small>Settings → Export &amp; import data → Export workouts</small></span><button class="btn sm ghost" data-imp>Choose</button></div></div>
    <div class="note-box">Imported sets feed your loads, PRs, analytics and coach straight away. Warm-up sets are skipped. Strong weights are read as ${U()} — switch units in Profile first if needed.</div>
    <div id="impOut" style="margin-top:14px"></div></div>`,
  mount(root) {
    root.querySelectorAll('[data-imp]').forEach(b => b.onclick = async () => {
      const f = await pickFile('.csv,text/csv'); if (!f) return;
      try {
        const { n, unknown } = importWorkouts(await f.text());
        toast(n ? `Imported ${n} workouts.` : 'No new workouts found.', n ? 'ok' : '');
        $('#impOut', root).innerHTML = unknown.length ? `<div class="warn-box">Skipped ${unknown.length} exercise${unknown.length > 1 ? 's' : ''} we don’t recognise yet: ${esc(unknown.slice(0, 8).join(', '))}${unknown.length > 8 ? '…' : ''}</div>` : '';
      } catch (e) { toast(e.message || 'That file couldn’t be read.', 'err'); }
    });
  },
};

// ---------- notifications & coach settings ----------
export const notifications = {
  tab: 'profile',
  render() {
    const st = store.get().settings, perm = 'Notification' in window ? Notification.permission : 'unsupported';
    return `<div class="screen"><div class="topbar">${back}<h2>Notifications</h2></div>
      <div class="list"><label class="li"><span class="tx"><b>Workout reminders</b><small>A nudge about today’s session</small></span><span class="switch"><input type="checkbox" id="nOn" ${st.notifications ? 'checked' : ''} ${perm === 'unsupported' ? 'disabled' : ''}><i></i></span></label>
        <label class="li"><span class="tx"><b>Reminder time</b></span><input type="time" class="input" style="width:120px;padding:8px" id="nTime" value="${st.reminderTime}"></label></div>
      <button class="btn ghost block" id="nTest" ${perm === 'unsupported' ? 'disabled' : ''}>Send a test notification</button>
      <p class="small muted" style="margin-top:14px">${perm === 'unsupported' ? 'This browser doesn’t support notifications. On iPhone, add Forge to your Home Screen first (iOS 16.4+), then open it from there.' : perm === 'denied' ? 'Notifications are blocked — enable them in your browser or iOS settings.' : 'Reminders appear when you open Forge after your reminder time and today’s session isn’t done.'}</p></div>`;
  },
  mount(root) {
    $('#nOn', root).onchange = async e => { if (e.target.checked && (await Notification.requestPermission()) !== 'granted') { e.target.checked = false; return toast('Permission not granted.', 'err'); } store.update(s => { s.settings.notifications = e.target.checked; }); toast(e.target.checked ? 'Reminders on.' : 'Reminders off.', 'ok'); };
    $('#nTime', root).onchange = e => store.update(s => { s.settings.reminderTime = e.target.value; });
    $('#nTest', root).onclick = async () => { if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return toast('Permission not granted.', 'err'); showNotification('Forge', 'Notifications are working. Time to lift! 🏋️'); };
  },
};
export async function showNotification(title, body) {
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) await reg.showNotification(title, { body, icon: './icon-192.png' }); else new Notification(title, { body, icon: './icon-192.png' }); } catch { toast(body); }
}
export const coachSettings = {
  tab: 'profile',
  render() {
    const st = store.get().settings;
    return `<div class="screen"><div class="topbar">${back}<h2>AI coach</h2></div>
      <div class="card"><p style="margin-top:0">The built-in coach answers common questions from your training data. For free-form answers, connect Claude with your own Anthropic API key — your programme, recent workouts and lifts are sent with each question.</p>
      <label class="field"><span>Anthropic API key</span><input class="input" id="k" type="password" placeholder="sk-ant-…" value="${esc(st.coachKey)}" autocomplete="off"></label>
      <label class="field"><span>Model</span><input class="input" id="m" value="${esc(st.coachModel)}"></label><p class="err" id="ke"></p>
      <div class="row gap"><button class="btn grow" id="sv">Save</button>${st.coachKey ? '<button class="btn ghost grow" id="rm">Remove key</button>' : ''}</div></div>
      <p class="small muted">The key is stored only on this device and sent only to api.anthropic.com. Usage is billed to your Anthropic account.</p></div>`;
  },
  mount(root) {
    $('#sv', root).onclick = () => { const k = $('#k', root).value.trim(); if (k && !k.startsWith('sk-')) return $('#ke', root).textContent = 'That doesn’t look like an Anthropic API key.'; store.update(s => { s.settings.coachKey = k; s.settings.coachModel = $('#m', root).value.trim() || 'claude-sonnet-5-5'; }); toast(k ? 'AI coach connected.' : 'Saved.', 'ok'); history.back(); };
    const rm = $('#rm', root); if (rm) rm.onclick = () => { store.update(s => { s.settings.coachKey = ''; }); toast('Key removed.'); rerender(); };
  },
};
