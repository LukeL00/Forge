// Screen transitions and micro-interactions. The same file is used in GPFitness and Forge: change both together.
// Everything here is decoration: the real screen is always drawn first and stays tappable, and any failure
// falls back to the plain screen. All of it is off when the phone asks for reduced motion.

const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const still = () => calm.matches || document.hidden || !Element.prototype.animate;

const OUT = 'cubic-bezier(.2,.8,.2,1)', IN_OUT = 'cubic-bezier(.5,0,.1,1)', SPRING = 'cubic-bezier(.34,1.56,.64,1)';
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const guard = f => { try { return f(); } catch (e) { console.warn('motion', e); } };
const go = (el, frames, ms, o = {}) => el.animate(frames, { duration: ms, easing: OUT, fill: 'backwards', ...o });
const seen = r => r.width && r.bottom > 0 && r.top < innerHeight;

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

// ---------- what was tapped last: screens grow out of it, and it says which way a list should slide ----------
let tap = null, nativeSwipe = false;
const CARDS = 'a.wrow,a.lib-card,a.card,a.stat,a.li,button.li,.start-run,a.avatar,a.btn,.card.ink a';
addEventListener('popstate', e => { nativeSwipe = !!e.hasUAVisualTransition; });
document.addEventListener('click', e => {
  const t = e.target, card = t.closest?.(CARDS), seg = t.closest?.('.seg button'), sw = t.closest?.('.switch');
  tap = {
    at: performance.now(), el: t, rect: (card || t.closest?.('button,a') || t).getBoundingClientRect?.(), card: !!card,
    slide: t.closest?.('#prevW') ? -1 : t.closest?.('#nextW') ? 1 : 0,
    seg: seg && segState(), sw: sw ? $$('.switch').indexOf(sw) : -1,
  };
  if (still()) return;
  const mine = tap, chip = t.closest?.('.opt,.fchip,.daypick button');
  requestAnimationFrame(() => guard(() => {
    if (mine.seg && !mine.segDone) moveSegs(mine.seg);
    if (chip?.isConnected && /\bon\b/.test(chip.className)) pop(chip);
  }));
}, true);
const recent = () => tap && performance.now() - tap.at < 700 ? tap : null;

// ---------- small moves ----------
export const pop = el => go(el, [{ transform: 'scale(.94)' }, { transform: 'scale(1.03)', offset: 0.5 }, { transform: 'none' }], 300);
function stagger(els, dx = 0, dy = 14, wait = 0) {
  els.filter(el => seen(el.getBoundingClientRect())).slice(0, 14).forEach((el, i) =>
    go(el, [{ opacity: 0, transform: `translate(${dx}px,${dy}px)` }, { opacity: 1, transform: 'none' }], 380, { delay: wait + i * 28 }));
}
const fixedIn = root => $$('.composer,.composer-wrap,.restbar,.fab,.tracker', root);
const blocks = root => {
  const s = root.querySelector('.screen');
  return s ? [...s.children].filter(c => !c.matches('.composer,.composer-wrap,.fab,#restSlot,.logtop,.ob-foot')) : [];
};

// Edge glow: a light that runs once round the border.
export function glow(el, delay = 0) {
  if (!el || still()) return;
  const g = document.createElement('i'); g.className = 'mv-glow'; g.setAttribute('aria-hidden', 'true');
  if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
  el.appendChild(g);
  go(g, [{ '--mv-a': '0deg', opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.75 }, { '--mv-a': '400deg', opacity: 0 }], 1300, { delay, easing: 'ease-in-out' })
    .finished.catch(() => {}).then(() => g.remove());
}

// Arc path: a dot thrown from one element to another. x and y ease differently, which bends the line.
export function arc(from, to) {
  if (!from || !to || still()) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), box = document.createElement('i'), dot = document.createElement('i');
  box.className = 'mv-arc'; box.append(dot);
  box.style.left = a.left + a.width / 2 - 7 + 'px'; box.style.top = a.top + a.height / 2 - 7 + 'px';
  document.body.append(box);
  const x = b.left + Math.min(b.width, 90) / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - a.height / 2;
  go(box, [{ transform: 'none' }, { transform: `translateX(${x}px)` }], 520, { easing: 'cubic-bezier(.3,0,.7,1)', fill: 'both' });
  go(dot, [{ transform: 'scale(.4)' }, { transform: `translateY(${y * 0.55 - 30}px) scale(1.15)`, offset: 0.5, easing: 'ease-in' }, { transform: `translateY(${y}px) scale(.5)` }], 520, { easing: 'ease-out', fill: 'both' })
    .finished.catch(() => {}).then(() => { box.remove(); if (to.isConnected) pop(to); });
}

// Ring to checkbox: the outline draws itself round the box, then the tick is written inside it.
function ringCheck(btn) {
  const r = btn.getBoundingClientRect(), svg = btn.querySelector('svg path');
  const o = document.createElement('span'); o.className = 'mv-ring';
  o.innerHTML = `<svg viewBox="0 0 ${r.width} ${r.height}"><rect x="1.5" y="1.5" width="${r.width - 3}" height="${r.height - 3}" rx="${Math.min(r.width / 2, parseFloat(getComputedStyle(btn).borderRadius) || 12)}" pathLength="1"/></svg>`;
  btn.style.position = 'relative'; btn.append(o);
  go(o.querySelector('rect'), [{ strokeDasharray: '0 1' }, { strokeDasharray: '1 0' }], 300, { easing: IN_OUT, fill: 'both' });
  go(o, [{ opacity: 1 }, { opacity: 0 }], 200, { delay: 320, fill: 'both' }).finished.catch(() => {}).then(() => o.remove());
  if (svg) draw(svg, 260, 200);
  go(btn, [{ transform: 'scale(.86)' }, { transform: 'scale(1.1)', offset: 0.6 }, { transform: 'none' }], 460, { easing: 'ease-out' });
}
function draw(path, ms, delay = 0, o = {}) {
  const n = path.getTotalLength(); if (!n) return null;
  return go(path, [{ strokeDasharray: `0 ${n + 2}`, opacity: 0 }, { opacity: 1, offset: 0.04 }, { strokeDasharray: `${n} 0` }], ms, { delay, easing: IN_OUT, ...o });
}

// Odometer: digits roll like a mileage counter. The plain text is put back when they land.
export function roll(el, to = null, from = '') {
  const node = [...el.childNodes].find(n => n.nodeType === 3 && /\d/.test(n.nodeValue)) || (to != null ? el.firstChild : null);
  if (to != null) { el.textContent = to; }
  if (still()) return;
  const t = to != null ? el.firstChild : node; if (!t) return;
  const text = t.nodeValue, wrap = document.createElement('mv-n'); let n = 0, last;
  wrap.setAttribute('aria-label', text);
  const old = from.padStart(text.length, ' ');
  [...text].forEach((c, i) => {
    const was = /\d/.test(old[i]) ? +old[i] : from ? null : 0;
    if (!/\d/.test(c) || was === +c) { wrap.append(c); return; }
    const d = document.createElement('mv-d'), col = document.createElement('mv-col'), a = was ?? 0, up = +c >= a;
    col.setAttribute('aria-hidden', 'true');
    d.innerHTML = `<mv-n style="visibility:hidden">${c}</mv-n>`;
    for (let k = 0; k <= Math.abs(c - a); k++) { const s = document.createElement('mv-n'); s.textContent = up ? a + k : a - k; s.style.top = `${(up ? k : -k) * 100}%`; col.append(s); }
    d.append(col); wrap.append(d);
    last = go(col, [{ transform: 'none' }, { transform: `translateY(${(a - c) * 100}%)` }], (from ? 380 : 620) + n++ * 70, { fill: 'both' });
  });
  if (!last) return;
  t.replaceWith(wrap);
  last.finished.catch(() => {}).then(() => { if (wrap.isConnected) wrap.replaceWith(text); });
}

// Text morph: letters that stay glide to their new place, the rest blur in.
function letters(el) {
  const t = el?.firstChild; if (!t || t.nodeType !== 3 || el.childNodes.length > 1) return null;
  const r = document.createRange();
  return [...t.nodeValue].map((c, i) => { r.setStart(t, i); r.setEnd(t, i + 1); return { c, r: r.getBoundingClientRect() }; });
}
function morph(el, was) {
  const now = letters(el); if (!now || !was || now.map(l => l.c).join('') === was.map(l => l.c).join('')) return;
  const cs = getComputedStyle(el), layer = document.createElement('div'); layer.className = 'mv-text'; layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = `font:${cs.font};letter-spacing:${cs.letterSpacing};color:${cs.color};text-transform:${cs.textTransform}`;
  const pool = [...was];
  const put = (l, frames, delay) => { const s = document.createElement('span'); s.textContent = l.c; s.style.left = l.r.left + 'px'; s.style.top = l.r.top + 'px'; s.style.lineHeight = l.r.height + 'px'; layer.append(s); return go(s, frames, 340, { delay, fill: 'both' }); };
  document.body.append(layer);
  let end;
  now.forEach((l, i) => {
    const k = pool.findIndex(p => p.c === l.c), p = k >= 0 ? pool.splice(k, 1)[0] : null;
    end = p ? put(l, [{ transform: `translate(${p.r.left - l.r.left}px,${p.r.top - l.r.top}px)` }, { transform: 'none' }], 0)
      : put(l, [{ opacity: 0, filter: 'blur(5px)', transform: 'translateY(8px)' }, { opacity: 1, filter: 'blur(0)', transform: 'none' }], 40 + i * 8);
  });
  pool.forEach(l => put(l, [{ opacity: 1, filter: 'blur(0)' }, { opacity: 0, filter: 'blur(5px)', transform: 'translateY(-8px)' }], 0));
  const hide = go(el, [{ color: 'transparent' }, { color: 'transparent' }], 900);
  end.finished.catch(() => {}).then(() => { hide.cancel(); layer.remove(); });
}
export function setText(el, text) {
  if (!el) return;
  const was = still() ? null : guard(() => letters(el));
  el.textContent = text;
  if (was?.length) guard(() => morph(el, was));
}

// Genie: the panel is cut into strips that are pulled one after another into the target.
export function genie(el, target) {
  if (!el || !target || still()) return;
  const a = el.getBoundingClientRect(), b = target.getBoundingClientRect(); if (!seen(a) || !b.width) return;
  const h = Math.min(a.height, innerHeight - a.top), n = Math.max(6, Math.min(16, Math.round(h / 14))), up = b.top < a.top;
  const box = document.createElement('div'); box.className = 'mv-genie'; box.setAttribute('aria-hidden', 'true');
  box.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${h}px`;
  let end;
  for (let i = 0; i < n; i++) {
    const strip = el.cloneNode(true), y0 = h * i / n, y1 = h * (i + 1) / n, order = up ? i : n - 1 - i;
    strip.removeAttribute('id');
    strip.style.cssText = `${el.getAttribute('style') || ''};position:absolute;left:0;top:0;bottom:auto;width:${a.width}px;height:${h}px;max-height:none;margin:0;transform:none;transition:none;overflow:hidden;box-shadow:none;clip-path:inset(${Math.max(0, y0 - (up ? 0 : 16))}px 0 ${Math.max(0, h - y1 - (up ? 16 : 0.6))}px 0);transform-origin:50% ${(y0 + y1) / 2}px`;
    box.append(strip);
    const x = b.left + b.width / 2 - a.left - a.width / 2, y = b.top + b.height / 2 - a.top - (y0 + y1) / 2;
    end = [end, go(strip, [{ transform: 'none', opacity: 1 }, { transform: `translate(${x * 0.55}px,${y * 0.45}px) scaleX(.45)`, opacity: 1, offset: 0.55 }, { transform: `translate(${x}px,${y}px) scale(.03,.3)`, opacity: 0.2 }], 320, { delay: order * (Math.min(90, h * 0.4) / n), easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'both' })].flat().filter(Boolean);
  }
  document.body.append(box);
  Promise.allSettled(end.map(x => x.finished)).then(() => { box.remove(); if (target.isConnected) pop(target); });
}

// Icon swap: the new icon spins in out of a blur.
export const swapIcon = (btn, dx = 0) => { if (btn && !still()) go(btn, [{ transform: `translateX(${dx}px) scale(.5) rotate(-60deg)`, filter: 'blur(5px)', opacity: 0.3 }, { transform: 'none', filter: 'blur(0)', opacity: 1 }], 360, { easing: SPRING }); };

// ---------- charts, rings and bars draw themselves when they scroll into view ----------
const io = 'IntersectionObserver' in window ? new IntersectionObserver(list => list.forEach(e => {
  if (!e.isIntersecting) return;
  io.unobserve(e.target); (e.target._mv || []).forEach(a => a.play()); e.target._mv = null;
}), { threshold: 0.15 }) : null;
const hold = (el, anims) => { anims = anims.filter(Boolean); anims.forEach(a => a.pause()); el._mv = anims; io.observe(el); };
function chart(svg) {
  const out = [];
  if (svg.matches('.ring')) {
    const [, c] = $$('circle', svg); if (!c) return;
    const full = c.getAttribute('stroke-dasharray'), at = c.getAttribute('stroke-dashoffset');
    out.push(go(c, [{ strokeDashoffset: full }, { strokeDashoffset: at }], 800));
    if (+at < 0.5) { // a full ring briefly becomes a tick
      const size = svg.viewBox.baseVal.width, txt = $$('text', svg), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', `M${size * 0.34} ${size * 0.51}l${size * 0.11} ${size * 0.11}l${size * 0.21} ${size * -0.23}`);
      p.setAttribute('class', 'mv-tick'); svg.append(p);
      const n = p.getTotalLength();
      out.push(go(p, [{ strokeDasharray: `0 ${n + 9}`, opacity: 0 }, { opacity: 1, offset: 0.03 }, { strokeDasharray: `${n} 0`, opacity: 1, offset: 0.25 }, { strokeDasharray: `${n} 0`, opacity: 1, offset: 0.65 }, { strokeDasharray: `${n} 0`, opacity: 0, offset: 0.8 }, { strokeDasharray: `${n} 0`, opacity: 0 }], 1400, { delay: 650, fill: 'both' }));
      txt.forEach(t => out.push(go(t, [{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], 2050)));
    }
  } else {
    $$('g.tap', svg).forEach((g, i) => {
      const bar = g.querySelector('rect:nth-of-type(2)');
      if (bar) { bar.style.cssText = 'transform-box:fill-box;transform-origin:50% 100%'; out.push(go(bar, [{ transform: 'scaleY(0)' }, { transform: 'none' }], 520, { delay: Math.min(i * 28, 420) })); }
      else out.push(go(g, [{ opacity: 0 }, { opacity: 1 }], 200, { delay: 120 + Math.min(i * 22, 600) }));
    });
    $$(':scope > rect.tap', svg).forEach((r, i) => out.push(go(r, [{ opacity: 0 }, { opacity: getComputedStyle(r).opacity }], 260, { delay: Math.floor(i / 7) * 22 })));
    $$(':scope > path', svg).forEach(p => out.push(p.getAttribute('fill') === 'none' ? draw(p, 800) : go(p, [{ opacity: 0 }, { opacity: 1 }], 500, { delay: 350 })));
  }
  hold(svg, out);
}
const sig = svg => svg.outerHTML.replace(/g[a-z0-9]{5}(?=["')])/g, '');
const CHARTS = 'svg.chart,svg.ring,svg.route';
function enter(root) {
  if (!io) return;
  $$(CHARTS, root).filter(s => !s.closest('.tracker')).forEach(chart);
  $$('.bar>i,.splitbar', root).filter(b => !b.closest('.restbar,.ob-prog')).forEach(b => hold(b, [go(b, [{ transform: 'scaleX(0)', transformOrigin: '0 50%' }, { transform: 'none', transformOrigin: '0 50%' }], 700)]));
}
const NUMS = '.stat b,.wd-stats b,.countdown .big-num,.card.ink .big-num,.grid2 .big-num';
const rollAll = root => $$(NUMS, root).filter(b => seen(b.getBoundingClientRect())).forEach(b => roll(b));

// ---------- segmented controls: one thumb that slides and stretches ----------
const segState = () => $$('.seg').map(s => s.querySelector('.on')?.getBoundingClientRect());
function moveSegs(old) {
  $$('.seg').forEach((s, i) => {
    const on = s.querySelector('.on'), a = old[i], b = on?.getBoundingClientRect(); if (!a || !b || Math.abs(a.left - b.left) < 2 || Math.abs(a.top - b.top) > 40) return;
    const dx = a.left - b.left, w = a.width / b.width;
    on.animate([{ transform: `translateX(${dx}px) scaleX(${w})`, transformOrigin: '0 50%' }, { transform: `translateX(${dx * 0.35}px) scale(${1 + Math.min(0.3, Math.abs(dx) / 500)},.88)`, transformOrigin: '0 50%', offset: 0.45 }, { transform: 'none', transformOrigin: '0 50%' }], { duration: 340, easing: 'ease-out', pseudoElement: '::before' });
  });
}

// ---------- redraws of the same screen: move what changed, leave the rest alone ----------
const KEYED = 'a.wrow,a.lib-card,.ex-card,.rest-row', GAIN = '.setrow,.wday .d,.ex-card,.opt,.fchip,.daypick button';
const keyOf = el => el.getAttribute('href') || el.querySelector('h3')?.textContent || el.textContent;
const isOn = el => /\b(on|ok|done)\b/.test(el.className);
function snap(root) {
  return {
    rects: new Map($$(KEYED, root).map(e => [keyOf(e), e.getBoundingClientRect()]).filter(([, r]) => seen(r))), keys: new Set($$(KEYED, root).map(keyOf)),
    on: $$(GAIN, root).map(isOn), bars: $$('.bar>i', root).map(b => b.style.width), charts: $$(CHARTS, root).map(sig),
    nums: $$(NUMS, root).map(b => b.textContent), msgs: $$('.msg', root).length, rest: !!root.querySelector('.restbar'),
    sides: $$('.chips,.suggest', root).map(c => c.scrollLeft), title: $$('#prevW + .center > *', root).map(letters), sets: $$('.setrow', root).length,
  };
}
function settle(root, was) {
  $$('.chips,.suggest', root).forEach((c, i) => { c.scrollLeft = was.sides[i] || 0; });
  const t = recent();
  if (t?.seg) { t.segDone = true; moveSegs(t.seg); }
  if (t?.sw >= 0) { const i = $$('.switch')[t.sw]?.querySelector('i'), c = i?.previousElementSibling?.checked; if (i) i.animate([{ transform: c ? 'none' : 'translateX(20px)' }, { transform: 'translateX(8px) scaleX(1.3)', offset: 0.45 }, { transform: c ? 'translateX(20px)' : 'none' }], { duration: 320, easing: 'ease-out', pseudoElement: '::after' }); }
  $$('#prevW + .center > *', root).forEach((el, i) => morph(el, was.title[i]));
  const slide = t?.slide || 0;
  if (slide) {
    const all = blocks(root), head = all.findIndex(b => b.querySelector('#nextW'));
    stagger(all.slice(head + 1), slide * 46, 0);
  } else {
    let n = 0;
    $$(KEYED, root).forEach(el => {
      const r = el.getBoundingClientRect(); if (!seen(r)) return;
      const a = was.rects.get(keyOf(el));
      if (a) { if (Math.abs(a.top - r.top) > 1 || Math.abs(a.left - r.left) > 1) go(el, [{ transform: `translate(${a.left - r.left}px,${a.top - r.top}px)` }, { transform: 'none' }], 360); }
      else if (!was.keys.has(keyOf(el))) go(el, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], 300, { delay: Math.min(n++, 8) * 24 });
    });
  }
  const gain = $$(GAIN, root);
  if (gain.length === was.on.length) gain.forEach((el, i) => {
    if (!isOn(el) || was.on[i]) return;
    if (el.matches('.setrow')) { const b = el.querySelector('.tick'); ringCheck(b); arc(b, root.querySelector('.logtop .grow .small')); } else if (el.matches('.ex-card')) glow(el, 200); else pop(el);
  });
  const sets = $$('.setrow', root); if (sets.length === was.sets + 1 && t) { const add = t.el.dataset?.addset, row = add != null && root.querySelector(`[data-addset="${add}"]`)?.parentElement.previousElementSibling; if (row) go(row, [{ opacity: 0, transform: 'translateY(-14px) scale(.97)' }, { opacity: 1, transform: 'none' }], 300); }
  $$('.bar>i', root).forEach((b, i) => { if (was.bars[i] && was.bars[i] !== b.style.width && !b.closest('.restbar')) go(b, [{ width: was.bars[i] }, { width: b.style.width }], 500); });
  if (io) $$(CHARTS, root).forEach((c, i) => { if (sig(c) !== was.charts[i]) chart(c); });
  $$(NUMS, root).forEach((b, i) => { const a = was.nums[i]; if (a != null && a !== b.textContent && b.childNodes.length === 1 && seen(b.getBoundingClientRect())) roll(b, b.textContent, a); });
  const msgs = $$('.msg', root);
  if (msgs.length > was.msgs || msgs.at(-1)?.matches('.ai') && msgs.at(-2)?.matches('.me')) {
    msgs.slice(Math.min(was.msgs, msgs.length - 1)).forEach((m, i) => go(m, [{ opacity: 0, transform: `translate(${m.matches('.me') ? 24 : -24}px,16px) scale(.9)` }, { opacity: 1, transform: 'none' }], 360, { delay: i * 60, easing: SPRING }));
    requestAnimationFrame(() => scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
  }
  const rb = root.querySelector('.restbar'); if (rb && !was.rest) rise(rb);
}
export const rise = el => { if (el && !still()) go(el, [{ transform: 'translate(-50%,140%)' }, { transform: 'translateX(-50%)' }], 420, { easing: 'cubic-bezier(.3,1.35,.5,1)' }); };

// ---------- bottom nav: one pill that squashes and stretches between tabs ----------
let pill, navEl, pillAt = null;
export function dressNav(nav) {
  navEl = nav; pill = document.createElement('i'); pill.className = 'mv-pill'; pill.setAttribute('aria-hidden', 'true'); nav.prepend(pill);
  addEventListener('resize', () => { pillAt = null; placePill(); });
}
function placePill() {
  const on = navEl?.querySelector('a.on'); pill.style.opacity = on ? 1 : 0; if (!on) return;
  const x = on.offsetLeft, was = pillAt; pillAt = x;
  pill.style.width = on.offsetWidth + 'px'; pill.style.transform = `translateX(${x}px)`;
  if (was == null || was === x || still()) return;
  const far = Math.min(1.5, 1 + Math.abs(x - was) / 420);
  go(pill, [{ transform: `translateX(${was}px)` }, { transform: `translateX(${(was + x) / 2}px) scale(${far},.8)`, offset: 0.4 }, { transform: `translateX(${x}px) scale(.94,1.06)`, offset: 0.75 }, { transform: `translateX(${x}px)` }], 440, { easing: 'ease-out' });
  const ic = on.querySelector('svg'); if (ic) go(ic, [{ transform: 'none' }, { transform: 'translateY(-4px) scale(1.12)', offset: 0.45 }, { transform: 'none' }], 420, { easing: 'ease-out' });
}

// ---------- moving between screens ----------
const TABS = ['/home', '/plan', '/explore', '/progress', '/profile'];
let trail = [], shown = null, ghost = null, live = [], clearT;
const scrolls = {};
function stop(app) { clearTimeout(clearT); live.forEach(a => a.cancel()); live = []; ghost?.remove(); ghost = null; app.classList.remove('mv-top'); }
function lift(app) { // the old screen, lifted out of the page exactly where it was
  const pad = getComputedStyle(app).padding, y = scrollY, g = document.createElement('div'), sc = document.createElement('div'), col = document.createElement('div');
  g.className = 'mv-ghost'; g.inert = true; g.setAttribute('aria-hidden', 'true'); col.className = 'mv-col560'; col.style.padding = pad;
  col.append(...app.childNodes); sc.append(col); g.append(sc);
  return { g, place: () => { document.body.append(g); sc.scrollTop = y; } };
}
const inset = (r, box) => `inset(${Math.max(0, r.top - box.top)}px ${Math.max(0, box.right - r.right)}px ${Math.max(0, box.bottom - r.bottom)}px ${Math.max(0, r.left - box.left)}px round 20px)`;

// draw() must fill `app`. Same path: only the changes move. New path: a full screen transition.
export function paint(app, path, draw) {
  const swipe = nativeSwipe; nativeSwipe = false;
  if (path === shown) {
    const y = scrollY, was = still() ? null : guard(() => snap(app));
    draw(); scrollTo(0, y); guard(placePill);
    if (was) guard(() => settle(app, was));
    return;
  }
  const first = shown == null, from = shown;
  let kind = 'push', dir = 1;
  if (!first) scrolls[from] = scrollY;
  const back = trail.length > 1 && trail.at(-2) === path;
  if (first) trail = [path];
  else if (TABS.includes(path) && TABS.includes(from)) { kind = 'tab'; dir = Math.sign(TABS.indexOf(path) - TABS.indexOf(from)); trail = [path]; }
  else if (back) { kind = 'back'; trail.pop(); }
  else if (TABS.includes(path)) { kind = trail.includes(path) ? 'back' : 'tab'; trail = [path]; }
  else trail.push(path);
  shown = path;
  stop(app);
  const lifted = first || swipe || still() ? null : guard(() => lift(app));
  const t = recent(), modal = lifted && !!lifted.g.querySelector('.tracker,.logtop');
  draw();
  if (!path.startsWith('/coach')) scrollTo(0, kind === 'back' ? scrolls[path] || 0 : 0);
  guard(placePill);
  if (still()) return;
  guard(() => {
    enter(app);
    if (!lifted) { if (!swipe) { stagger(blocks(app)); rollAll(app); } return celebrate(app); }
    lifted.place(); ghost = lifted.g;
    const scr = app.querySelector('.screen'), pinned = fixedIn(app).length > 0, run = (el, f, ms, o) => { live.push(go(el, f, ms, o)); };
    let ms = 380;
    if (kind === 'tab') {
      ms = 160;
      run(ghost, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-dir * 26}px)` }], ms, { fill: 'both', easing: 'ease-out' });
      stagger(blocks(app), dir * 30, 0, 40); rollAll(app);
    } else if (kind === 'back') {
      const home = $$('a[href]', app).find(a => a.getAttribute('href').split('?')[0] === '#' + from), r = home?.getBoundingClientRect();
      const to = modal ? { transform: 'translateY(100%)' } : { transform: 'translateX(100%)' };
      ghost.classList.add('mv-over');
      if (!modal && r && seen(r)) { // fold back into the row it came from
        const box = { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
        run(ghost, [{ clipPath: 'inset(0 0 0 0 round 0)', opacity: 1 }, { opacity: 1, offset: 0.55 }, { clipPath: inset(r, box), opacity: 0 }], ms, { fill: 'both' });
      } else run(ghost, [{ transform: 'none' }, to], ms, { fill: 'both', easing: IN_OUT });
      if (scr) run(scr, pinned ? [{ opacity: 0.4 }, { opacity: 1 }] : [{ opacity: 0.5, transform: modal || r ? 'scale(.97)' : 'translateX(-22%)', transformOrigin: `50% ${scrollY + innerHeight / 2}px` }, { opacity: 1, transform: 'none', transformOrigin: `50% ${scrollY + innerHeight / 2}px` }], ms);
    } else {
      app.classList.add('mv-top');
      const box = app.getBoundingClientRect(), end = `inset(0 0 ${Math.max(0, box.height - innerHeight)}px 0 round 0px)`;
      const up = !!app.querySelector('.tracker,.logtop,.ob');
      if (t?.card && seen(t.rect)) { run(app, [{ clipPath: inset(t.rect, box) }, { clipPath: end }], ms, { easing: 'cubic-bezier(.4,.1,.1,1)' }); if (scr) run(scr, [{ opacity: 0 }, { opacity: 1 }], 170); } // grow out of the card
      else if (up) run(app, [{ clipPath: `inset(${innerHeight}px 0 ${Math.max(0, box.height - innerHeight)}px 0 round 28px)` }, { clipPath: end }], ms);
      else if (pinned) run(app, [{ clipPath: end.replace('0 round', '100% round') }, { clipPath: end }], ms);
      else run(app, [{ transform: 'translateX(100%)' }, { transform: 'none' }], ms);
      run(ghost, [{ transform: 'none', opacity: 1 }, { transform: t?.card || up ? 'scale(.95)' : 'translateX(-22%)', opacity: 0.45 }], ms, { fill: 'both' });
      if (up && !t?.card) stagger(blocks(app).filter(b => !fixedIn(b).length), 0, 22, 70);
      rollAll(app);
    }
    clearT = setTimeout(() => stop(app), ms + 40);
    celebrate(app);
  });
}
function celebrate(app) {
  const win = location.hash.includes('new=1') && app.querySelector('.card.lime.center');
  if (win) { go(win, [{ transform: 'scale(.8)', opacity: 0 }, { transform: 'scale(1.04)', opacity: 1, offset: 0.6 }, { transform: 'none' }], 620, { delay: 180, easing: 'ease-out' }); glow(win, 500); } else if (shown === '/home') glow(app.querySelector('.start-run'), 650);
}

// Setup questions: the next one slides in from the side you're heading to.
export function step(root, dir, draw) {
  const old = root.querySelector('.ob-prog i')?.style.width, was = still() ? null : guard(() => snap(root)), num = root.querySelector('.ob-top .small')?.textContent;
  draw();
  if (!was) return;
  guard(() => {
    if (!dir) return settle(root, was);
    const bar = root.querySelector('.ob-prog i'), body = root.querySelector('.ob-body'), n = root.querySelector('.ob-top .small');
    if (bar && old) go(bar, [{ width: old }, { width: bar.style.width }], 480);
    if (n && num) roll(n, n.textContent, num);
    if (body) stagger([...body.children], dir * 60, 0); else stagger([...(root.querySelector('.screen')?.children || [])]);
  });
}

// ---------- bottom sheets: follow the finger, flick to close ----------
export function dressSheet(wrap) {
  const s = wrap.querySelector('.sheet'), bg = wrap.querySelector('.sheet-bg');
  if (!still()) guard(() => {
    [...s.children].slice(1, 12).forEach((c, i) => go(c, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], 340, { delay: 70 + i * 26 }));
    const q = s.querySelector('#exq'); // the search icon opens out into the search bar
    if (q) go(q, [{ clipPath: 'inset(0 calc(100% - 52px) 0 0 round 26px)', color: 'transparent' }, { clipPath: 'inset(0 0 0 0 round 14px)' }], 480, { delay: 200, easing: IN_OUT });
  });
  let y0 = null, x0 = 0, dy = 0, t0 = 0, drag = false;
  s.addEventListener('touchstart', e => { y0 = e.touches.length > 1 || e.target.closest('input,textarea,select') ? null : e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = performance.now(); dy = 0; drag = false; }, { passive: true });
  s.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = e.touches[0].clientY - y0;
    if (!drag) { if (dy < 8 || s.scrollTop > 0 || Math.abs(e.touches[0].clientX - x0) > dy) { if (dy < -8) y0 = null; return; } drag = true; y0 += dy; dy = 0; s.style.transition = bg.style.transition = 'none'; }
    if (e.cancelable) e.preventDefault();
    s.style.transform = `translate(-50%,${dy > 0 ? dy : dy / 6}px)`; bg.style.opacity = Math.max(0, 1 - Math.max(0, dy) / s.offsetHeight);
  }, { passive: false });
  const end = () => {
    if (!drag) return; drag = false;
    void s.offsetHeight; s.style.transition = bg.style.transition = s.style.transform = bg.style.opacity = '';
    if (dy > s.offsetHeight * 0.3 || dy > 30 && dy / (performance.now() - t0) > 0.5) bg.click();
  };
  s.addEventListener('touchend', end); s.addEventListener('touchcancel', () => { dy = 0; end(); });
}
