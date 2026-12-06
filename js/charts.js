// Lightweight SVG charts. Tap any mark with data-tip to see its value.
import { esc } from './ui.js';

const W = 340;

export function barChart(items, { height = 150, color = 'var(--accent)', fmt = v => v, highlightLast = true, goal = null } = {}) {
  if (!items.length) return empty();
  const max = Math.max(...items.map(i => i.value), goal || 0, 1) * 1.1;
  const pad = 22, ch = height - pad, bw = (W - 8) / items.length;
  const gap = Math.min(10, bw * 0.28);
  const bars = items.map((it, i) => {
    const h = Math.max(it.value > 0 ? 3 : 0, it.value / max * (ch - 8));
    const x = 4 + i * bw + gap / 2, y = ch - h;
    const fill = it.color || (highlightLast && i === items.length - 1 ? 'var(--ink)' : color);
    return `<g data-tip="${esc(it.tip || `${it.label}: ${fmt(it.value)}`)}" class="tap">
      <rect x="${x}" y="0" width="${bw - gap}" height="${ch}" fill="transparent"/>
      <rect x="${x}" y="${y}" width="${bw - gap}" height="${h}" rx="${Math.min(6, (bw - gap) / 2)}" fill="${fill}"/></g>`;
  }).join('');
  const step = Math.ceil(items.length / 7);
  const labels = items.map((it, i) => i % step === 0 || i === items.length - 1
    ? `<text x="${4 + i * bw + bw / 2}" y="${height - 5}" text-anchor="middle" class="axis">${esc(it.label)}</text>` : '').join('');
  const goalLine = goal ? `<line x1="0" x2="${W}" y1="${ch - goal / max * (ch - 8)}" y2="${ch - goal / max * (ch - 8)}" stroke="var(--ink)" stroke-dasharray="4 4" opacity=".35"/>` : '';
  return `<svg viewBox="0 0 ${W} ${height}" class="chart" role="img">${goalLine}${bars}${labels}</svg>`;
}

export function lineChart(points, { height = 160, color = 'var(--accent)', fmt = v => v, invert = false, area = true, yFmt = null } = {}) {
  const pts = points.filter(p => p.value != null && isFinite(p.value));
  if (pts.length < 2) return empty(pts.length ? 'Log one more session to see the trend.' : undefined);
  let min = Math.min(...pts.map(p => p.value)), max = Math.max(...pts.map(p => p.value));
  const span = max - min || 1; min -= span * 0.12; max += span * 0.12;
  const padL = 40, padB = 22, cw = W - padL - 6, ch = height - padB - 8;
  const X = i => padL + (pts.length === 1 ? cw / 2 : i / (pts.length - 1) * cw);
  const Y = v => 8 + (invert ? (v - min) / (max - min) : 1 - (v - min) / (max - min)) * ch;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(p.value).toFixed(1)}`).join('');
  const areaD = `${d}L${X(pts.length - 1)},${8 + ch}L${X(0)},${8 + ch}Z`;
  const grid = [0, 0.5, 1].map(f => {
    const v = invert ? min + f * (max - min) : max - f * (max - min);
    const y = 8 + f * ch;
    return `<line x1="${padL}" x2="${W}" y1="${y}" y2="${y}" class="grid"/><text x="${padL - 6}" y="${y + 4}" text-anchor="end" class="axis">${esc((yFmt || fmt)(v))}</text>`;
  }).join('');
  const dots = pts.map((p, i) => `<g class="tap" data-tip="${esc(p.tip || `${p.label}: ${fmt(p.value)}`)}"><circle cx="${X(i)}" cy="${Y(p.value)}" r="12" fill="transparent"/><circle cx="${X(i)}" cy="${Y(p.value)}" r="${i === pts.length - 1 ? 4.5 : 2.5}" fill="${i === pts.length - 1 ? 'var(--ink)' : color}"/></g>`).join('');
  const step = Math.ceil(pts.length / 5);
  const labels = pts.map((p, i) => i % step === 0 || i === pts.length - 1 ? `<text x="${X(i)}" y="${height - 5}" text-anchor="middle" class="axis">${esc(p.label)}</text>` : '').join('');
  const gid = 'g' + Math.random().toString(36).slice(2, 7);
  return `<svg viewBox="0 0 ${W} ${height}" class="chart" role="img">
    <defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${grid}${area ? `<path d="${areaD}" fill="url(#${gid})"/>` : ''}<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${dots}${labels}</svg>`;
}

export function ring(pct, { size = 112, stroke = 11, label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = Math.max(0, Math.min(1, pct || 0));
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="ring">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--line)" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--lime-d)" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p)}" transform="rotate(-90 ${size / 2} ${size / 2})" style="transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)"/>
    <text x="50%" y="${sub ? '47%' : '54%'}" text-anchor="middle" class="ring-big">${esc(label)}</text>
    ${sub ? `<text x="50%" y="64%" text-anchor="middle" class="ring-sub">${esc(sub)}</text>` : ''}</svg>`;
}

export function routeSvg(track, { height = 220, live = false } = {}) {
  if (!track || track.length < 2) return `<div class="route-empty">${live ? 'Waiting for GPS…' : 'No route recorded'}</div>`;
  const lats = track.map(p => p[0]), lons = track.map(p => p[1]);
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const kx = Math.cos(lat0 * Math.PI / 180);
  const xs = lons.map(l => l * kx), ys = lats.map(l => -l);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY, 1e-5), pad = 18;
  const s = (Math.min(W, height) - pad * 2) / span;
  const ox = (W - (maxX - minX) * s) / 2, oy = (height - (maxY - minY) * s) / 2;
  const P = i => [(ox + (xs[i] - minX) * s).toFixed(1), (oy + (ys[i] - minY) * s).toFixed(1)];
  const d = track.map((_, i) => (i ? 'L' : 'M') + P(i).join(',')).join('');
  const [sx, sy] = P(0), [ex, ey] = P(track.length - 1);
  return `<svg viewBox="0 0 ${W} ${height}" class="route" role="img" aria-label="Route map">
    <defs><pattern id="rg" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="var(--line)" stroke-width="1"/></pattern></defs>
    <rect width="${W}" height="${height}" fill="url(#rg)"/>
    <path d="${d}" fill="none" stroke="var(--ink)" stroke-opacity=".12" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="var(--accent)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
    <circle cx="${sx}" cy="${sy}" r="6" fill="var(--lime)" stroke="var(--ink)" stroke-width="2"/>
    <circle cx="${ex}" cy="${ey}" r="6" fill="var(--ink)" stroke="#fff" stroke-width="2">${live ? '<animate attributeName="r" values="6;9;6" dur="1.4s" repeatCount="indefinite"/>' : ''}</circle></svg>`;
}

export function heatmap(cells) { // cells: [{date, km, label}], 7 rows (Mon-Sun) by N weeks
  const weeks = Math.ceil(cells.length / 7), sz = Math.min(18, (W - 30) / weeks - 3);
  const max = Math.max(...cells.map(c => c.km), 1);
  const out = cells.map((c, i) => {
    const col = Math.floor(i / 7), row = i % 7;
    const op = c.km ? 0.3 + 0.7 * c.km / max : 1;
    return `<rect class="tap" data-tip="${esc(c.label)}" x="${24 + col * (sz + 3)}" y="${row * (sz + 3)}" width="${sz}" height="${sz}" rx="4" fill="${c.km ? 'var(--accent)' : 'var(--line)'}" fill-opacity="${op}" ${c.future ? 'opacity=".35"' : ''}/>`;
  }).join('');
  const dl = ['M', '', 'W', '', 'F', '', 'S'].map((d, i) => `<text x="0" y="${i * (sz + 3) + sz - 4}" class="axis">${d}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${7 * (sz + 3)}" class="chart">${dl}${out}</svg>`;
}

function empty(msg = 'No data yet — log a run to see this chart.') {
  return `<div class="chart-empty">${esc(msg)}</div>`;
}
