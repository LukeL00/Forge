import { store } from '../store.js';
import { rerender, go } from '../nav.js';
import { esc, icon, dur, typeChip, sheet, closeSheet, toast, todayISO, niceDate, wt, wNum, $ } from '../ui.js';
import { lineChart } from '../charts.js';
import { iso, addDays, e1rmFor, estimateDuration, targetLoad } from '../engine.js';
import { EXERCISES, EX, MUSCLES, EQUIPMENT, PATTERNS, available, alternatives } from '../exercises.js';
import { TEMPLATES } from '../library.js';
import { addWorkout } from './plan.js';
import { e1rmSeries, personalRecords, repRecords } from '../stats.js';

let tab = 'workouts';
const F = { muscle: 'all', mine: true, level: 0 };
const dots = n => `<span class="dots">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const tplOk = (t, kit) => t.exercises.every(e => available(EX[e.exId], kit));
const missing = (t, kit) => [...new Set(t.exercises.filter(e => !available(EX[e.exId], kit)).flatMap(e => EX[e.exId].equip[0]).filter(i => !kit.includes(i)))].map(i => EQUIPMENT[i]);

export const explore = {
  tab: 'explore',
  render() {
    const kit = store.get().profile.kit || [];
    let body;
    if (tab === 'workouts') {
      const list = [...TEMPLATES].sort((a, b) => tplOk(b, kit) - tplOk(a, kit));
      body = list.map(t => `<a class="lib-card" href="#/template/${t.id}" style="${tplOk(t, kit) ? '' : 'opacity:.55'}"><span class="lvl">${dots(t.level)}</span>${typeChip(t.type)}
        <h3>${esc(t.name)}</h3><div class="small muted">${esc(t.focus)} · ${t.exercises.length} exercises · ${dur(t.min)}${tplOk(t, kit) ? '' : ` · needs ${esc(missing(t, kit).join(', ').toLowerCase())}`}</div></a>`).join('');
    } else {
      const list = EXERCISES.filter(e => (F.muscle === 'all' || e.muscles.includes(F.muscle)) && (!F.mine || available(e, kit)) && (!F.level || e.level === F.level));
      body = `<div class="chips" style="margin-bottom:12px">${[['all', 'All'], ...Object.entries(MUSCLES)].map(([k, l]) => `<button class="fchip ${F.muscle === k ? 'on' : ''}" data-m="${k}">${l}</button>`).join('')}</div>
        <div class="row between" style="margin-bottom:10px"><label class="row gap-s small"><span class="switch" style="transform:scale(.8)"><input type="checkbox" id="mine" ${F.mine ? 'checked' : ''}><i></i></span>My equipment only</label>
        <div class="seg" style="width:170px">${[[0, 'Any'], [1, 'Easy'], [2, 'Mid'], [3, 'Hard']].map(([n, l]) => `<button data-lv="${n}" class="${F.level === n ? 'on' : ''}" style="padding:7px 4px;font-size:12px">${l}</button>`).join('')}</div></div>
        ${list.length ? list.map(e => `<a class="wrow" href="#/exercise/${e.id}"><span class="wbar" style="background:${e.main ? 'var(--lime)' : 'var(--accent)'}"></span><div class="wbody"><div class="wname">${esc(e.name)}</div><div class="wmeta">${e.muscles.map(m => MUSCLES[m]).join(', ')} · ${PATTERNS[e.pattern]}</div></div>${dots(e.level)}</a>`).join('') : '<div class="card empty"><p class="muted">No exercises match.</p></div>'}`;
    }
    return `<div class="screen"><div class="topbar"><h2>Explore</h2></div>
      <div class="grid2" style="margin-bottom:6px">
        <a class="card ink" href="#/coach" style="margin:0"><span style="color:var(--lime)">${icon('coach', 26)}</span><h3 style="color:#fff;margin-top:10px">AI coach</h3><p class="muted small" style="margin:4px 0 0">Ask anything about your training</p></a>
        <a class="card lime" href="#/test" style="margin:0">${icon('calc', 26)}<h3 style="margin-top:10px">Tools & test day</h3><p class="small" style="margin:4px 0 0">1RM, plates, attempts, peaking</p></a></div>
      <div class="seg" style="margin:18px 0 14px">${[['workouts', 'Workouts'], ['exercises', 'Exercises']].map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      ${body}</div>`;
  },
  mount(root) {
    root.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; rerender(); });
    root.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { F.muscle = b.dataset.m; rerender(); });
    root.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => { F.level = +b.dataset.lv; rerender(); });
    const m = $('#mine', root); if (m) m.onchange = () => { F.mine = m.checked; rerender(); };
  },
};

export const templateDetail = {
  tab: 'explore',
  render({ id }) {
    const s = store.get(), t = TEMPLATES.find(x => x.id === id), kit = s.profile.kit || [];
    if (!t) return `<div class="screen"><div class="topbar"><a class="iconbtn" href="#/explore">${icon('back')}</a></div><div class="card empty"><h3>Workout not found</h3></div></div>`;
    return `<div class="screen"><div class="topbar"><button class="iconbtn" onclick="history.back()">${icon('back')}</button></div>
      <div class="wd-hero" style="--c:var(--lime)">${typeChip(t.type)}<h1>${esc(t.name)}</h1><div class="wd-stats"><div><span>Exercises</span><b>${t.exercises.length}</b></div><div><span>Time</span><b>${dur(t.min)}</b></div><div><span>Goal</span><b style="font-size:15px">${t.goal}</b></div></div></div>
      ${tplOk(t, kit) ? '' : `<div class="warn-box" style="margin-bottom:14px">Needs ${esc(missing(t, kit).join(', ').toLowerCase())}. Missing exercises will be swapped for alternatives you can do.</div>`}
      ${t.exercises.map((e, i) => { const ex = EX[e.exId], tl = targetLoad(e, s.profile, s.logs); return `<div class="ex-card"><div class="ex-head"><span style="width:30px;height:30px;border-radius:50%;background:var(--bg);display:grid;place-items:center;font-weight:800;font-size:13px;flex-shrink:0">${i + 1}</span><div class="grow"><h3>${esc(ex.name)}</h3><div class="tgt">${e.sets} × ${esc(e.reps)}${tl ? ` · ${wt(tl.kg)}` : ''} · rest ${e.rest}s</div></div></div></div>`; }).join('')}
      <div class="row gap"><button class="btn grow" id="now">${icon('play', 16)} Start now</button><button class="btn ghost grow" id="add">Add to plan</button></div></div>`;
  },
  mount(root, { id }) {
    const t = TEMPLATES.find(x => x.id === id); if (!t) return;
    const adapted = () => {
      const kit = store.get().profile.kit || [];
      const ex = t.exercises.map(e => { if (available(EX[e.exId], kit)) return { ...e }; const alt = alternatives(e.exId, kit)[0]; return alt ? { ...e, exId: alt.id, pct: alt.main || alt.anchor ? e.pct : null } : null; }).filter(Boolean);
      const wo = { type: t.type, name: t.name, focus: t.focus, exercises: ex, warmup: '5 min easy cardio and dynamic mobility, then 1–2 light ramp-up sets on the first exercise.', cooldown: 'Stretch the muscles you trained for 3–5 minutes.' };
      wo.durationMin = estimateDuration(wo); return wo;
    };
    $('#now', root).onclick = () => { const wid = addWorkout(adapted(), todayISO()); go(`#/log/${wid}`); };
    $('#add', root).onclick = () => {
      const days = Array.from({ length: 10 }, (_, i) => iso(addDays(new Date(), i))), plan = store.get().plan;
      sheet(`<h3>Add “${esc(t.name)}”</h3>${days.map(d => { const busy = plan?.workouts.filter(x => x.date === d) || []; return `<button class="opt" data-d="${d}"><span class="grow"><b>${esc(niceDate(d))}</b><small>${busy.length ? esc(busy.map(b => b.name).join(', ')) : 'Rest day'}</small></span></button>`; }).join('')}`, {
        onMount(el) { el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { addWorkout(adapted(), b.dataset.d); closeSheet(); toast(`Added to ${niceDate(b.dataset.d).toLowerCase()}.`, 'ok'); go('#/plan'); }); },
      });
    };
  },
};

export const exerciseDetail = {
  tab: 'explore',
  render({ id }) {
    const s = store.get(), e = EX[id];
    if (!e) return `<div class="screen"><div class="topbar"><a class="iconbtn" href="#/explore">${icon('back')}</a></div><div class="card empty"><h3>Exercise not found</h3></div></div>`;
    const ser = e1rmSeries(id, s.logs), pr = personalRecords(s.logs).find(r => r.exId === id), est = e.timed ? null : e1rmFor(id, s.profile, s.logs, 26);
    const kit = s.profile.kit || [], reps = e.timed ? [] : repRecords(id, s.logs);
    return `<div class="screen"><div class="topbar"><button class="iconbtn" onclick="history.back()">${icon('back')}</button></div>
      <div class="tiny">${PATTERNS[e.pattern]}${e.main ? ' · Main lift' : ''}</div><h1 style="margin:6px 0 12px">${esc(e.name)}</h1>
      <div class="row wrap gap-s" style="margin-bottom:14px">${e.muscles.map((m, i) => `<span class="pill ${i ? 'gray' : ''}">${MUSCLES[m]}</span>`).join('')}</div>
      <div class="card"><h3>How to do it</h3><ol style="margin:10px 0 0;padding-left:20px;line-height:1.7">${e.cues.map(c => `<li>${esc(c)}</li>`).join('')}</ol></div>
      <div class="card"><h3>Equipment</h3><p style="margin:6px 0 0">${e.equip.map(o => o.length ? o.map(i => EQUIPMENT[i]).join(' + ') : 'Bodyweight').join(' <span class="muted">or</span> ')}</p>${available(e, kit) ? '' : '<p class="small" style="color:var(--danger);margin:6px 0 0">Not available with your equipment.</p>'}</div>
      ${est || pr ? `<div class="card"><h3>Your numbers</h3>${est ? `<div class="kv"><span>Estimated 1RM</span><b>${wt(est.kg, est.kg < 30 ? 1 : 0)}${est.est ? ' <span class="muted small">est.</span>' : ''}</b></div>` : ''}${pr ? `<div class="kv"><span>Heaviest set</span><b>${wt(pr.heavy)}</b></div><div class="kv"><span>Most reps</span><b>${pr.reps}</b></div>` : ''}
        ${ser.length >= 2 ? `<div style="margin-top:10px">${lineChart(ser.slice(-20).map(p => ({ label: p.date.slice(5).split('-').reverse().join('/'), value: wNum(p.value), tip: `${p.date}: ${wt(p.value, 1)}` })), { height: 130, fmt: v => v.toFixed(v < 30 ? 1 : 0), color: 'var(--lime)' })}</div>` : ''}</div>` : ''}
      ${reps.length ? `<div class="card"><h3>Best reps at each weight</h3>${reps.slice(0, 10).map(r => `<div class="kv"><span>${wt(r.w)} <span class="muted small">${esc(niceDate(r.date, { full: true, year: true }))}</span></span><b>${r.r} reps</b></div>`).join('')}</div>` : ''}
      ${alternatives(id, kit).length ? `<div class="section-title"><h3>Alternatives</h3></div>${alternatives(id, kit).map(a => `<a class="wrow" href="#/exercise/${a.id}"><span class="wbar" style="background:var(--accent)"></span><div class="wbody"><div class="wname">${esc(a.name)}</div></div>${icon('chev', 18)}</a>`).join('')}` : ''}
    </div>`;
  },
};
