// Persistence for the single on-device profile.

// Single-user app: one profile on this device, no login.
const DATA = id => `forge:data:${id}`;
const ME = 'forge:me';

function readJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function writeJSON(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; }
  catch (e) {
    if (e && (e.name === 'QuotaExceededError' || e.code === 22)) throw new Error('Storage is full. Export a backup and delete some old GPS routes.');
    throw new Error('Could not save — your browser is blocking storage (private mode?).');
  }
}
const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export function localId() {
  let id = localStorage.getItem(ME);
  if (!id) { id = 'me'; try { localStorage.setItem(ME, id); } catch { /* ignore */ } }
  return id;
}
export function resetAll() {
  const id = localId();
  localStorage.removeItem(DATA(id));
  localStorage.removeItem('forge:active');
  store.load(id);
}

export function emptyData(name) {
  return {
    version: 1,
    profile: { name, onboarded: false, units: 'kg' },
    plan: null,
    logs: [],
    bodyweight: [],
    settings: { notifications: false, reminderTime: '18:00', coachKey: '', coachModel: 'claude-sonnet-5-5', restSound: true },
    testChecklist: {},
    coachChat: [],
  };
}

// Reactive-ish store for the signed-in user.
let state = null, uid = null;
const listeners = new Set();
export const store = {
  load(userId) {
    uid = userId;
    state = readJSON(DATA(userId), null) || emptyData('');
    const d = emptyData(state.profile?.name || '');
    for (const k of Object.keys(d)) if (state[k] === undefined) state[k] = d[k];
    state.settings = { ...d.settings, ...state.settings };
    return state;
  },
  get: () => state,
  save() { if (uid) writeJSON(DATA(uid), state); listeners.forEach(f => f(state)); },
  update(fn) { fn(state); this.save(); },
  subscribe(f) { listeners.add(f); return () => listeners.delete(f); },
  exportJSON() { return JSON.stringify({ app: 'Forge', exported: new Date().toISOString(), data: state }, null, 1); },
  importJSON(text) {
    const obj = JSON.parse(text);
    const data = obj.data || obj;
    if (!data.profile || !Array.isArray(data.logs)) throw new Error('That file isn’t a Forge backup.');
    const d = emptyData(data.profile.name);
    state = { ...d, ...data, settings: { ...d.settings, ...data.settings } };
    this.save();
  },
};
export { newId };
