import { store } from '../store.js';
import { go } from '../nav.js';
import { esc, icon, toast, confirmSheet, wNum, fromUnit, U, todayISO, $ } from '../ui.js';
import { parseWeights } from '../engine.js';
import { rebuildPlan } from './plan.js';

const show = kg => +wNum(kg).toFixed(2);

export const dumbbells = {
  tab: 'profile',
  render() {
    const list = store.get().profile.dumbbells || [];
    return `<div class="screen"><div class="topbar"><button class="iconbtn" onclick="history.back()" aria-label="Back">${icon('back')}</button><h2>Dumbbell weights</h2></div>
      <p class="muted" style="margin-top:0">List every weight one dumbbell can be set to, handle included. Forge will only suggest these.</p>
      <label class="field"><span>Weights (${U()})</span><textarea class="input" id="dbT" rows="3" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="5, 7, 9, 11">${esc(list.map(show).join(', '))}</textarea></label>
      <p class="small muted" style="margin-top:-6px">Even steps? You can write 5-25 step 2.</p>
      <div id="dbOut" style="margin-bottom:14px"></div><p class="err" id="dbE"></p>
      <button class="btn block" id="dbS">Save</button></div>`;
  },
  mount(root) {
    const box = $('#dbT', root), out = $('#dbOut', root), err = $('#dbE', root);
    const preview = () => { const l = parseWeights(box.value); err.textContent = ''; out.innerHTML = l?.length ? `<div class="note-box">${l.length} weight${l.length === 1 ? '' : 's'}: ${l.join(', ')} ${U()}</div>` : ''; };
    box.oninput = preview; preview();
    $('#dbS', root).onclick = async () => {
      const l = parseWeights(box.value);
      if (!l) return err.textContent = 'Use numbers separated by commas, like 5, 7, 9.';
      if (l.some(x => fromUnit(x) > 100)) return err.textContent = 'Check those weights. One of them looks too heavy.';
      store.update(s => { s.profile.dumbbells = l.map(fromUnit); });
      toast(l.length ? 'Dumbbell weights saved.' : 'Dumbbell weights cleared.', 'ok');
      const s = store.get();
      if (l.length && s.plan?.workouts.some(w => w.status === 'planned' && w.date >= todayISO()) && await confirmSheet('Rebuild your programme too?', 'Upcoming sessions are remade with the newest exercise choices for your equipment. Completed sessions are kept, but any changes you made to upcoming ones are lost.', 'Rebuild')) { rebuildPlan(); toast('Programme rebuilt.', 'ok'); }
      go('#/home');
    };
  },
};
