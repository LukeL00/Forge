// Bike rides: logging and stats. Rides are kept apart from runs, so they never change the running plan.
import { iso } from './engine.js';
import { toUnit } from './running.js';

const uid = () => `ride-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const speedOf = r => r.km > 0 && r.durationSec > 0 ? r.km / (r.durationSec / 3600) : null; // km per hour
export const fmtSpeed = (kmh, unit) => kmh ? `${toUnit(kmh, unit).toFixed(1)} ${unit === 'mi' ? 'mph' : 'km/h'}` : '–';
// Distance is optional, but if it's there the speed has to be believable.
export const validRide = (km, durationSec) => durationSec >= 60 && durationSec <= 864e2 && (!km || (km / (durationSec / 3600) >= 3 && km / (durationSec / 3600) <= 80));

// data: { date, km, durationSec, feel, notes }. Edits the ride when id is given.
export function saveRide(state, data, { id = null, source = 'manual', now = new Date() } = {}) {
  state.rides ||= [];
  const i = state.rides.findIndex(r => r.id === id), old = state.rides[i];
  const time = old?.date.slice(0, 10) === data.date ? old.date.slice(11) : data.date === iso(now) ? now.toTimeString().slice(0, 5) : '12:00';
  const ride = {
    id: id || uid(), type: 'ride', name: 'Bike ride', exercises: [], date: `${data.date}T${time}`, km: data.km || 0, durationSec: data.durationSec,
    feel: data.feel || null, notes: data.notes || '', source: old?.source || source, savedAt: old?.savedAt || now.getTime(),
  };
  if (old) state.rides[i] = ride; else state.rides.push(ride);
  return ride;
}
export function deleteRide(state, id) { state.rides = state.rides.filter(r => r.id !== id); }
