import { store, localId, protectStorage } from './store.js';
import { setRenderer } from './nav.js';
import { icon, setUnitsSource, toast, todayISO } from './ui.js';
import { onboarding } from './screens/onboarding.js';
import { home, todaysWorkout } from './screens/home.js';
import { planScreen, workoutScreen } from './screens/plan.js';
import { logger, session } from './screens/log.js';
import { paste } from './screens/paste.js';
import { progress, historyScreen } from './screens/progress.js';
import { explore, templateDetail, exerciseDetail } from './screens/explore.js';
import { coach } from './screens/coach.js';
import { testScreen } from './screens/test.js';
import { runningSettings, runForm, runDetail } from './screens/running.js';
import { rideForm, rideDetail } from './screens/riding.js';
import { needsTuning, tuneRuns } from './running.js';
import { dumbbells } from './screens/dumbbells.js';
import { profile, editProfile, prefs, imports, notifications, coachSettings, showNotification } from './screens/profile.js';

const ROUTES = [
  ['/onboarding', onboarding], ['/home', home], ['/plan', planScreen], ['/workout/:id', workoutScreen],
  ['/log', logger], ['/log/:wid', logger], ['/session/:id', session], ['/paste', paste],
  ['/progress', progress], ['/history', historyScreen], ['/explore', explore], ['/template/:id', templateDetail], ['/exercise/:id', exerciseDetail],
  ['/coach', coach], ['/test', testScreen], ['/profile', profile], ['/profile/edit', editProfile], ['/prefs', prefs], ['/dumbbells', dumbbells],
  ['/running', runningSettings], ['/run/log', runForm], ['/run/log/:wid', runForm], ['/run/edit/:id', runForm], ['/run/:id', runDetail],
  ['/ride/log', rideForm], ['/ride/edit/:id', rideForm], ['/ride/:id', rideDetail],
  ['/imports', imports], ['/notifications', notifications], ['/coach-settings', coachSettings],
];
const TABS = [['home', 'Home', '#/home'], ['plan', 'Plan', '#/plan'], ['explore', 'Explore', '#/explore'], ['progress', 'Progress', '#/progress'], ['profile', 'Profile', '#/profile']];

const app = document.getElementById('app');
const nav = document.getElementById('tabs');
nav.innerHTML = TABS.map(([k, l, h]) => `<a href="${h}" data-tab="${k}">${icon(k, 22)}<span>${l}</span></a>`).join('');
setUnitsSource(() => store.get()?.profile?.units || 'kg');

function match(path) {
  for (const [pat, screen] of ROUTES) {
    const pp = pat.split('/'), xp = path.split('/');
    if (pp.length !== xp.length) continue;
    const params = {};
    if (pp.every((seg, i) => seg.startsWith(':') ? (params[seg.slice(1)] = decodeURIComponent(xp[i]), true) : seg === xp[i])) return { screen, params };
  }
  return null;
}

let current = null;
function render() {
  const path = (location.hash.slice(1) || '/home').split('?')[0];
  if (!store.get()) store.load(localId());
  const m = match(path);
  if (!m) { location.replace('#/home'); return; }
  if (!store.get().profile.onboarded && m.screen !== onboarding) { location.replace('#/onboarding'); return; }
  if (current?.unmount && current !== m.screen) { try { current.unmount(); } catch { /* ignore */ } }
  current = m.screen;
  try {
    app.innerHTML = m.screen.render(m.params);
    app.classList.toggle('full', !!m.screen.full);
    nav.classList.toggle('hide', m.screen.tabs === false);
    nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.tab === m.screen.tab));
    m.screen.mount && m.screen.mount(app, m.params);
  } catch (e) {
    console.error(e);
    app.innerHTML = `<div class="card empty" style="margin-top:40px"><div class="em">😵</div><h3>Something went wrong</h3><p class="muted">${String(e.message || e).replace(/</g, '&lt;')}</p><a class="btn" href="#/home" onclick="setTimeout(()=>location.reload(),50)">Back to home</a></div>`;
  }
}
setRenderer(() => { const y = scrollY; render(); scrollTo(0, y); });

let lastPath = null;
window.addEventListener('hashchange', () => {
  const p = location.hash.split('?')[0];
  render();
  if (p !== lastPath && !p.startsWith('#/coach')) scrollTo(0, 0);
  lastPath = p;
});

// Tap-to-reveal chart tooltips
const tip = document.createElement('div'); tip.id = 'tip'; document.body.appendChild(tip);
let tipT;
document.addEventListener('click', e => {
  const t = e.target.closest('[data-tip]');
  if (!t) { tip.classList.remove('show'); return; }
  const r = t.getBoundingClientRect();
  tip.textContent = t.dataset.tip;
  tip.style.left = Math.max(80, Math.min(innerWidth - 80, r.left + r.width / 2)) + 'px';
  tip.style.top = r.top + 'px';
  tip.classList.add('show');
  clearTimeout(tipT); tipT = setTimeout(() => tip.classList.remove('show'), 2500);
});
window.addEventListener('scroll', () => tip.classList.remove('show'), { passive: true });

window.addEventListener('error', e => { if (e.message && !/ResizeObserver/.test(e.message)) toast('Something went wrong: ' + e.message, 'err'); });
window.addEventListener('unhandledrejection', e => toast(e.reason?.message || 'Something went wrong.', 'err'));

// At the start of each week, set the upcoming runs from what was actually run.
function tune() { const s = store.get(); if (!s || !needsTuning(s)) return false; store.update(st => tuneRuns(st)); return true; }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && tune() && /^#\/(home|plan)?$/.test(location.hash)) render(); });

// Boot
store.load(localId());
tune();
render();
lastPath = location.hash.split('?')[0];
if (store.get().profile.onboarded) protectStorage();

// Reminder: shown on open after the reminder time if today's run isn't done.
(function remind() {
  const s = store.get(); if (!s || !s.settings.notifications || !('Notification' in window) || Notification.permission !== 'granted') return;
  const key = 'forge:reminded'; if (localStorage.getItem(key) === todayISO()) return;
  const [h, m] = s.settings.reminderTime.split(':').map(Number), now = new Date();
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
  const w = todaysWorkout(s.plan); if (!w || w.status !== 'planned') return;
  localStorage.setItem(key, todayISO());
  showNotification(`Today: ${w.name}`, `${w.focus || ''} · ${w.durationMin} min. ${w.type === 'run' ? 'Time to run.' : 'Let’s lift.'}`);
})();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  // Reload once when a new version takes over, so updates appear without reinstalling.
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then(r => r?.update()).catch(() => {}); });
}
