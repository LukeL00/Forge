import { store } from '../store.js';
import { rerender } from '../nav.js';
import { esc, icon, niceDate, workoutRow, wt, wNum, fromUnit, U, $ } from '../ui.js';
import { MAIN_LIFTS, LIFT_LABEL, e1rmFor, epley, roundLoad, parseISO, addDays, iso } from '../engine.js';
import { EX } from '../exercises.js';
import { daysTo } from '../stats.js';

const CHECK = ['Confirm the date, time and venue / gym booking', 'Book a spotter or check the safeties are set', 'Plan your three attempts for each lift (below)', 'Last heavy session 5–7 days out — then light only', 'Sleep 8+ hours the two nights before', 'Pack belt, wraps, chalk, shoes and snacks', 'Eat a familiar carb-rich meal 2–3 h before', 'Warm up fully — don’t rush the ramp', 'Film your attempts', 'Celebrate, then rebuild your next block'];
const calc = { w: '', r: '', plate: '', bar: 20 };

export const testScreen = {
  tab: 'explore',
  render() {
    const s = store.get(), p = s.profile, plan = s.plan, td = plan?.testDate, days = td ? daysTo(td) : null;
    const lifts = Object.entries(MAIN_LIFTS).filter(([, id]) => (p.kit || []).length && EX[id].equip.some(o => o.every(i => p.kit.includes(i))));
    return `<div class="screen"><div class="topbar"><button class="iconbtn" onclick="history.back()">${icon('back')}</button><h2>Tools & test day</h2></div>
      ${td && days >= 0 ? `<div class="card ink"><div class="tiny" style="color:#A9ABB3">${esc(p.testName || 'Test day')} · ${esc(niceDate(td, { full: true, year: true }))}</div>
        <div class="countdown" style="margin:10px 0 4px"><span class="big-num" style="font-size:64px;color:var(--lime)">${days}</span><b style="font-size:20px">day${days === 1 ? '' : 's'} to go</b></div></div>
        <div class="section-title"><h3>Attempt plan</h3><span class="small muted">from your current e1RM</span></div>
        ${lifts.length ? lifts.map(([k, id]) => { const e = e1rmFor(id, p, s.logs, 8), ex = EX[id]; if (!e) return ''; const a = [0.91, 0.96, 1.01].map(f => roundLoad(e.kg * f, ex)); return `<div class="card"><div class="row between"><h3>${LIFT_LABEL[k]}</h3><span class="pill gray">e1RM ${wt(e.kg, 0)}${e.est ? ' est.' : ''}</span></div>
          <div class="grid3" style="margin-top:12px">${['Opener', 'Second', 'Third'].map((l, i) => `<div class="stat" style="box-shadow:none;background:var(--bg)"><span>${l}</span><b>${wt(a[i])}</b></div>`).join('')}</div>
          <p class="small muted" style="margin:10px 0 0">Warm-up: ${[0.4, 0.55, 0.7, 0.8, 0.87].map((f, i) => `${wt(roundLoad(e.kg * f, ex))}×${[5, 3, 2, 1, 1][i]}`).join(' · ')}</p></div>`; }).join('') : '<p class="muted">Add a barbell to your equipment to plan attempts.</p>'}
        ${peakView(plan)}
        <div class="section-title"><h3>Test-day checklist</h3><span class="small muted" id="ckc"></span></div>
        <div class="card">${CHECK.map((t, i) => `<label class="checkrow"><input type="checkbox" data-ck="${i}" ${s.testChecklist[i] ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')}</div>`
      : `<div class="card flat row gap"><div class="grow"><b>Want to test your max?</b><div class="small muted">Add a test or meet date and your programme will peak for it.</div></div><a class="btn sm" href="#/prefs">Add date</a></div>`}

      <div class="section-title"><h3>1RM calculator</h3></div>
      <div class="card"><div class="grid2"><label class="field"><span>Weight (${U()})</span><input class="input" id="cW" type="number" inputmode="decimal" value="${esc(calc.w)}"></label><label class="field"><span>Reps</span><input class="input" id="cR" type="number" inputmode="numeric" value="${esc(calc.r)}"></label></div><div id="cOut"></div></div>

      <div class="section-title"><h3>Plate calculator</h3></div>
      <div class="card"><div class="grid2"><label class="field"><span>Target (${U()})</span><input class="input" id="pT" type="number" inputmode="decimal" value="${esc(calc.plate)}"></label>
        <label class="field"><span>Bar</span><select class="input" id="pB">${(U() === 'lb' ? [45, 35, 15] : [20, 15, 10]).map(b => `<option ${+calc.bar === b ? 'selected' : ''}>${b}</option>`).join('')}</select></label></div><div id="pOut"></div></div>
    </div>`;
  },
  mount(root) {
    const ckU = () => { const el = $('#ckc', root); if (el) el.textContent = `${Object.values(store.get().testChecklist).filter(Boolean).length}/${CHECK.length} done`; };
    root.querySelectorAll('[data-ck]').forEach(c => c.onchange = () => { store.update(s => { s.testChecklist[c.dataset.ck] = c.checked; }); ckU(); }); ckU();
    const oneRm = () => {
      calc.w = $('#cW', root).value; calc.r = $('#cR', root).value;
      const w = fromUnit(+calc.w), r = +calc.r, out = $('#cOut', root);
      if (!(w > 0 && r > 0)) return out.innerHTML = '<p class="small muted" style="margin:0">Enter a set you did — e.g. 100 × 5.</p>';
      if (r > 15) return out.innerHTML = '<p class="small" style="color:var(--danger);margin:0">Estimates get unreliable above 15 reps.</p>';
      const e = epley(w, r);
      out.innerHTML = `<div class="note-box">Estimated 1RM <b style="font-size:20px">${wt(e, 1)}</b></div><table class="t" style="margin-top:10px"><thead><tr><th>%</th><th>Weight</th><th>≈ Reps</th></tr></thead><tbody>${[100, 95, 90, 85, 80, 75, 70, 65, 60].map(p => `<tr><td>${p}%</td><td><b>${wt(e * p / 100, 1)}</b></td><td class="muted">${Math.max(1, Math.round(30 * (100 / p - 1)))}</td></tr>`).join('')}</tbody></table>`;
    };
    const plates = () => {
      calc.plate = $('#pT', root).value; calc.bar = +$('#pB', root).value;
      const T = +calc.plate, B = calc.bar, out = $('#pOut', root);
      if (!(T > 0)) return out.innerHTML = '<p class="small muted" style="margin:0">Enter a target weight.</p>';
      if (T < B) return out.innerHTML = `<p class="small" style="color:var(--danger);margin:0">That’s lighter than the bar (${B} ${U()}).</p>`;
      const set = U() === 'lb' ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25], col = { 25: '#E0245E', 20: '#1F6FFF', 15: '#F2B800', 10: '#0FA37F', 5: '#3B3F48', 2.5: '#8C93A3', 1.25: '#B9BBC2', 45: '#1F6FFF', 35: '#F2B800' };
      let side = (T - B) / 2; const out2 = [];
      for (const p of set) while (side >= p - 1e-6) { out2.push(p); side -= p; }
      out.innerHTML = `<p class="small muted" style="margin:0 0 6px">Each side:</p><div>${out2.map(p => `<span class="plate" style="background:${col[p] || '#3B3F48'}">${p}</span>`).join('') || '<span class="muted">Just the bar</span>'}</div>${side > 0.01 ? `<p class="small" style="color:var(--danger)">Can’t make exactly ${T} — ${(side * 2).toFixed(2)} ${U()} short.</p>` : ''}`;
    };
    ['#cW', '#cR'].forEach(sel => $(sel, root).oninput = oneRm); $('#pT', root).oninput = plates; $('#pB', root).onchange = plates;
    oneRm(); plates();
    void wNum; void rerender;
  },
};

function peakView(plan) {
  const wk = plan.weeks.filter(w => w.phase === 'Peak' || w.phase === 'Test week').slice(-3);
  if (!wk.length) return '';
  return `<div class="section-title"><h3>Your peaking block</h3></div><div class="card"><p class="small muted" style="margin-top:0">Volume comes down while intensity goes up, so you arrive fresh and strong.</p>
    ${wk.map(w => { const ws = plan.workouts.filter(x => x.date >= w.start && x.date <= iso(addDays(parseISO(w.start), 6))); return `<div style="margin-top:12px"><b>Week ${w.index} · ${w.phase}</b><div style="margin-top:8px">${ws.map(x => workoutRow(x)).join('') || '<p class="muted small">No sessions</p>'}</div></div>`; }).join('')}</div>`;
}
