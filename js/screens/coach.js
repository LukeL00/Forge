import { store } from '../store.js';
import { rerender, go } from '../nav.js';
import { esc, icon, toast, todayISO, niceDate, wt, vol, $ } from '../ui.js';
import { missedWorkouts, rescheduleMissed, e1rmFor, MAIN_LIFTS, LIFT_LABEL, GOAL_LABEL, targetLoad, lastSets, strengthLevel } from '../engine.js';
import { EX } from '../exercises.js';
import { easeWeek, runWeeks, fmtDist, fmtPace, paceOf, unitOf, FEELS } from '../running.js';
import { weekTotals, currentWeek, sortedLogs, completion, daysTo, weekStreak, muscleSets, e1rmSeries, volumeOf, doneSets } from '../stats.js';
import { todaysWorkout } from './home.js';
import { rebuildPlan } from './plan.js';

const SUGGEST = ['What weight should I use today?', 'My bench has stalled — what do I do?', 'Am I doing enough volume to grow?', 'Can you adjust my programme?', 'How much protein do I need?', 'When should I deload?'];
let busy = false;

const lifts = (s) => Object.entries(MAIN_LIFTS).map(([k, id]) => { const e = e1rmFor(id, s.profile, s.logs, 12); return e ? `${LIFT_LABEL[k]} ${Math.round(e.kg)} kg${e.est ? ' (estimate)' : ''}` : null; }).filter(Boolean).join(', ');
export function coachContext(s) {
  const p = s.profile, plan = s.plan, wk = currentWeek(plan), tw = todaysWorkout(plan);
  const recent = sortedLogs(s.logs).slice(0, 8), weeks = weekTotals(s.logs, 6), ms = muscleSets(s.logs, 7);
  return [
    `Lifter: ${p.name}${p.age ? `, age ${p.age}` : ''}${p.gender ? `, ${p.gender}` : ''}${p.bodyweight ? `, bodyweight ${p.bodyweight.toFixed(1)} kg` : ''}. Experience: ${p.experience}. Goal: ${GOAL_LABEL[p.goal]}. Equipment: ${(p.kit || []).join(', ') || 'bodyweight only'}${p.dumbbells?.length ? ` (each dumbbell can be set to ${p.dumbbells.join(', ')} kg)` : ''}. Injuries/limitations: ${p.injuries || 'none'}.`,
    `Estimated 1RMs: ${lifts(s) || 'unknown'}. Max pull-ups: ${p.maxPullups ?? 'unknown'}.`,
    plan ? `Programme: ${plan.weeks.length} weeks, ${plan.split}, ${p.sessionMin} min sessions${wk ? `; currently week ${wk.index} (${wk.phase})` : ''}${plan.testDate ? `; test day ${plan.testDate} (${daysTo(plan.testDate)} days)` : ''}. Completion: ${completion(plan).rate == null ? 'n/a' : Math.round(completion(plan).rate * 100) + '%'}. Missed & unresolved: ${missedWorkouts(plan).length}.` : 'No programme.',
    `Today: ${tw ? `${tw.name} (${tw.status}): ${(tw.exercises || []).map(e => { const t = targetLoad(e, p, s.logs); return `${EX[e.exId].name} ${e.sets}x${e.reps}${t ? ` @ ${t.kg} kg` : ''}`; }).join('; ')}` : 'rest day'}.`,
    `Last 6 weeks: workouts ${weeks.map(w => w.count).join(',')}; sets ${weeks.map(w => w.sets).join(',')} (oldest→newest). Week streak ${weekStreak(s.logs)}. Sets per muscle last 7 days: ${Object.entries(ms).map(([m, n]) => `${m} ${n}`).join(', ') || 'none'}.`,
    `Running: ${p.running?.on ? `${p.running.days.length} runs a week planned, building to a ${p.running.target} min long run` : 'not in the programme'}. Next runs: ${(plan?.workouts || []).filter(w => w.type === 'run' && w.status === 'planned' && w.date >= todayISO()).slice(0, 4).map(w => `${w.date} ${w.name} ${w.durationMin} min`).join('; ') || 'none'}. Logged runs: ${sortedLogs(s.runs).slice(0, 6).map(r => `${r.date.slice(0, 10)} ${r.name} ${Math.round(r.durationSec / 60)} min${r.km ? ` ${r.km.toFixed(2)} km` : ''}${r.feel ? ` (${FEELS[r.feel]})` : ''}`).join('; ') || 'none'}.`,
    `Logged bike rides: ${sortedLogs(s.rides).slice(0, 6).map(r => `${r.date.slice(0, 10)} ${Math.round(r.durationSec / 60)} min${r.km ? ` ${r.km.toFixed(2)} km` : ''}${r.feel ? ` (${FEELS[r.feel]})` : ''}`).join('; ') || 'none'}.`,
    `Recent workouts: ${recent.map(l => `${l.date.slice(0, 10)} ${l.name}: ${l.exercises.map(e => `${EX[e.exId]?.name} ${e.sets.map(x => `${x.w ? x.w + 'x' : ''}${x.r}`).join(',')}`).join('; ')}${l.rpe ? ` (RPE ${l.rpe})` : ''}`).join(' | ') || 'none'}.`,
  ].join('\n');
}

const ACTIONS = {
  ease_week: ['Lighten this week', s => { const wk = currentWeek(s.plan); if (!wk) throw new Error('No current programme week.'); easeWeek(s, wk.start, 0.7); return 'Done — this week has fewer sets and lighter loads.'; }],
  reschedule_missed: ['Reschedule missed sessions', s => { const n = rescheduleMissed(s.plan).moved; return n ? `Moved ${n} session${n > 1 ? 's' : ''} into free days this week.` : 'No free days this week, so I marked them as skipped.'; }],
  rebuild_plan: ['Rebuild programme', () => null],
  skip_today: ['Make today a rest day', s => { const w = todaysWorkout(s.plan); if (!w || w.status !== 'planned') throw new Error('There’s no planned session today.'); w.status = 'skipped'; return `${w.name} skipped. Rest up.`; }],
  open_test: ['Open tools & test day', null],
  open_prefs: ['Change programme settings', null],
  open_running: ['Running settings', null],
};

function runAction(key) {
  if (key === 'open_test') return go('#/test');
  if (key === 'open_prefs') return go('#/prefs');
  if (key === 'open_running') return go('#/running');
  try {
    let msg;
    if (key === 'rebuild_plan') { rebuildPlan(); msg = 'Programme rebuilt — loads keep updating from your logs.'; }
    else store.update(s => { msg = ACTIONS[key][1](s); });
    store.update(s => s.coachChat.push({ role: 'assistant', text: `✅ ${msg}`, at: Date.now() }));
    toast(msg, 'ok'); rerender();
  } catch (e) { toast(e.message, 'err'); }
}

// ---------- built-in coach ----------
function localReply(q, s) {
  const t = q.toLowerCase(), p = s.profile, plan = s.plan;
  const runReply = next => {
    const wk = runWeeks(s.runs, 2), last = sortedLogs(s.runs)[0], u = unitOf(s);
    return { text: `${next ? `Your next run is **${next.name}** (${niceDate(next.date).toLowerCase()}, ${next.durationMin} min): ${next.main}` : p.running?.on ? 'No runs left in your programme.' : 'Running isn’t in your programme yet. I can plan runs around your lifting days.'}\n\n• Last week: **${wk[0].count} run${wk[0].count === 1 ? '' : 's'}, ${Math.round(wk[0].sec / 60)} min**. This week so far: ${wk[1].count}, ${Math.round(wk[1].sec / 60)} min.${last ? `\n• Last run: ${Math.round(last.durationSec / 60)} min${last.km ? `, ${fmtDist(last.km, u)} at ${fmtPace(paceOf(last), u)}` : ''}.` : ''}\n• Keep most runs easy enough to talk, and lift before you run if both land on one day.\n• Runs get longer only once you’ve managed the last length and it didn’t feel too hard.`, actions: ['open_running'] };
  };
  const wks = weekTotals(s.logs, 5), last = wks[3], prev3 = wks.slice(0, 3), avgSets = prev3.reduce((a, w) => a + w.sets, 0) / 3;
  if (/pain|injur|hurt|tweak|strain|niggle|ache/.test(t)) return { text: `Sorry to hear that. My rules:\n\n• **Sharp, localised or worsening pain** — stop loading it and see a physio. Don’t train through it.\n• **Normal soreness (DOMS)** — train other muscle groups, keep moving, sleep and eat protein; it fades in 48–72 h.\n• Swap aggravating exercises for pain-free alternatives — tap the ⇄ icon on any exercise in a session.\n• Come back at ~60% of your previous loads and build up over 2–3 weeks.\n\nI can lighten this week for you now.`, actions: ['ease_week', 'skip_today'] };
  if (/tired|fatigue|exhaust|sick|ill|sleep|burn/.test(t)) return { text: `${last.sets > avgSets * 1.25 && avgSets ? `Your sets jumped last week (${last.sets} vs ~${Math.round(avgSets)} average) — that alone explains feeling flat. ` : ''}When you’re run down:\n\n• **Ill below the neck** (chest, fever) — rest completely.\n• **Just tired** — do the session with one less set per exercise and an extra rep in reserve.\n• Aim for 7–9 h sleep and enough carbs around training.\n\nOne easy week won’t lose you strength; grinding through fatigue often does.`, actions: ['ease_week', 'skip_today'] };
  if (/weight.*today|today.*weight|how (much|heavy)|what (load|weight)/.test(t)) {
    const w = todaysWorkout(plan);
    if (w?.type === 'run') return runReply(w);
    if (!w || !w.exercises?.length) return { text: 'Today is a **rest day** in your programme. A walk and some mobility will help you recover for the next one.', actions: [] };
    if (w.status === 'done') return { text: `You’ve already done **${w.name}** today — nice work. Eat well and sleep.`, actions: [] };
    return { text: `Today is **${w.name}**:\n\n${w.exercises.map(e => { const tl = targetLoad(e, p, s.logs); return `• **${EX[e.exId].name}** — ${e.sets} × ${e.reps}${tl ? ` at **${wt(tl.kg)}**${tl.progressed ? ' (up from last time 💪)' : tl.est ? ' (estimate)' : ''}` : ''}`; }).join('\n')}\n\nThese leave about ${w.exercises[0].rir ?? 2} reps in reserve. If the first set flies up, add 2.5–5 kg; if it’s a grind, drop 5–10%. Loads adjust automatically from what you log.`, actions: [] };
  }
  if (/\b(runs?|running|jog\w*|pace|cardio|5k|10k)\b/.test(t)) return runReply(plan?.workouts.find(w => w.type === 'run' && w.status === 'planned' && w.date >= todayISO()));
  if (/stall|plateau|stuck|not progress|can'?t (add|increase)/.test(t)) {
    const lift = Object.entries(MAIN_LIFTS).find(([k]) => t.includes(k === 'ohp' ? 'press' : k))?.[1] || Object.values(MAIN_LIFTS).find(id => e1rmSeries(id, s.logs).length >= 3);
    const ser = lift ? e1rmSeries(lift, s.logs).slice(-6) : [];
    const trend = ser.length >= 3 ? ser.at(-1).value - ser[0].value : null;
    return { text: `${lift && trend != null ? `Your ${EX[lift].name.toLowerCase()} e1RM has moved ${trend >= 0 ? '+' : ''}${wt(trend, 1)} over your last ${ser.length} sessions. ` : ''}Plateau checklist:\n\n1. **Recovery first** — sleep 7–9 h, eat in a slight surplus if you’re trying to get stronger, 1.6–2.2 g protein per kg.\n2. **Take a deload** if you haven’t had one in 4+ weeks — strength often jumps after.\n3. **Change the rep range** — if you’ve been doing 5s, run 3–4 weeks of 6–8 reps, then come back.\n4. **Add a variation** — pause reps, close-grip or tempo work for bench; pause squats or front squats; RDLs for deadlift.\n5. **More frequency** — train the lift 2–3× per week at moderate loads.\n6. **Technique** — film a set from the side and check bar path and bracing.`, actions: ['rebuild_plan', 'open_prefs'] };
  }
  if (/volume|enough sets|grow|hypertrophy|muscle|bigger/.test(t)) {
    const ms = muscleSets(s.logs, 7), low = Object.entries(ms).filter(([m, n]) => n < 8 && m !== 'forearms').map(([m]) => m), all = Object.keys(ms).length;
    return { text: `For muscle growth, aim for **10–20 hard sets per muscle per week**, 6–15 reps, taken within 0–3 reps of failure.\n\n${all ? `Last 7 days you’re ${low.length ? `under 8 sets for **${low.join(', ')}**` : 'in a good range for every muscle trained'}. See Progress → Sets per muscle for the full picture.` : 'Log a few sessions and I’ll show you your sets per muscle.'}\n\n• Progress by adding reps first, then weight.\n• Eat ~1.6–2.2 g protein per kg and a small calorie surplus.\n• Growth is slow — 0.25–0.5 kg muscle a month is excellent for most lifters.`, actions: p.goal !== 'muscle' ? ['open_prefs'] : [] };
  }
  if (/deload|rest week|back off/.test(t)) {
    const next = plan?.weeks.find(w => w.phase === 'Deload' && w.start >= todayISO());
    return { text: `A deload is a planned lighter week — about 40% fewer sets and lighter loads — so fatigue drops and fitness shows through.\n\n• Your programme already includes one every 4th week${next ? ` — next is **week ${next.index}** (${niceDate(next.start, { full: true })})` : ''}.\n• Deload early if you’re sore everywhere, sleeping badly, or two sessions in a row felt much heavier than normal.\n\nI can lighten this week now if you need it.`, actions: ['ease_week'] };
  }
  if (/protein|eat|diet|nutrition|calorie|creatine|supplement|cut|bulk/.test(t)) {
    const bw = p.bodyweight;
    return { text: `Nutrition basics for lifting:\n\n• **Protein**: 1.6–2.2 g per kg${bw ? ` — for you that’s about **${Math.round(bw * 1.6)}–${Math.round(bw * 2.2)} g a day**` : ''}, spread over 3–5 meals.\n• **Calories**: small surplus (+200–300) to build, small deficit (−300–500) to lose fat while keeping strength.\n• **Carbs** fuel hard sessions — have some 1–3 h before training.\n• **Creatine monohydrate** 3–5 g daily is the best-evidenced supplement for strength.\n• Water, sleep and consistency beat any supplement.`, actions: [] };
  }
  if (/adjust|change|move|resched|programme|program|plan|busy|miss/.test(t)) {
    const missed = plan ? missedWorkouts(plan).length : 0;
    return { text: `Happy to adjust. I can:\n\n• **Reschedule missed sessions** into free days this week${missed ? ` (you have ${missed})` : ''}.\n• **Lighten this week** — fewer sets, lighter loads.\n• **Rebuild your programme** with your latest settings.\n• **Change days, session length, goal or equipment** in programme settings.\n\nYou can also swap any exercise, move or skip a session from the Programme tab.`, actions: [missed ? 'reschedule_missed' : null, 'ease_week', 'rebuild_plan', 'open_prefs'].filter(Boolean) };
  }
  if (/test|max|1rm|one rep|meet|peak|attempt/.test(t)) return { text: `${plan?.testDate ? `Your test day is **${niceDate(plan.testDate, { full: true })}** — ${daysTo(plan.testDate)} days away. ` : ''}To test a 1RM safely:\n\n• Warm up: bar × 8, 40% × 5, 55% × 3, 70% × 2, 80% × 1, 87% × 1.\n• **Opener ~91%** (a weight you could triple), **second ~96%**, **third 100–102%**.\n• Rest 3–5 min between attempts; use a spotter or safeties.\n• The week before: low volume, a few heavy singles at 85–90%, lots of sleep.\n\nTools & test day has your attempt numbers and a plate calculator.`, actions: ['open_test'] };
  const wk = currentWeek(plan), comp = completion(plan);
  return { text: `Here’s where you are, ${p.name}:\n\n• ${wk ? `Week ${wk.index} of ${plan.weeks.length} — **${wk.phase}** phase.` : 'No active programme week.'}\n• Last week: **${last.count} workouts, ${last.sets} sets**, ${vol(last.volume)} lifted.\n• Programme completion: ${comp.rate == null ? 'nothing due yet' : Math.round(comp.rate * 100) + '%'}.\n• Estimated 1RMs: ${lifts(s) || 'log some sets to see these'}.\n\nAsk me about today’s weights, plateaus, volume, deloads, nutrition, testing your max — or to adjust your programme.`, actions: [] };
}

// ---------- Claude API coach ----------
async function claudeReply(q, s) {
  const { coachKey, coachModel } = s.settings;
  const system = `You are Forge Coach, an expert, warm and practical strength and running coach inside a training app. Use the athlete data below to personalise every answer. Be concise (under 220 words), use short bullets where helpful, and give specific loads in kg from their data. Prioritise injury prevention and sensible recovery; advise seeing a professional for sharp or persistent pain. When it would genuinely help, offer app actions by ending your reply with tokens on their own line, chosen only from: [[ease_week]] [[reschedule_missed]] [[rebuild_plan]] [[skip_today]] [[open_test]] [[open_prefs]] [[open_running]].\n\nLIFTER DATA\n${coachContext(s)}`;
  const history = s.coachChat.filter(m => !m.text.startsWith('✅')).slice(-12).map(m => ({ role: m.role, content: m.text }));
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': coachKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
    body: JSON.stringify({ model: coachModel || 'claude-sonnet-5-5', max_tokens: 700, system, messages: [...history, { role: 'user', content: q }] }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(res.status === 401 ? 'Your API key was rejected — check it in Settings.' : body?.error?.message || `Coach service error (${res.status}).`);
  }
  const data = await res.json();
  let text = (data.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n').trim();
  const actions = [...text.matchAll(/\[\[(\w+)\]\]/g)].map(m => m[1]).filter(a => ACTIONS[a]);
  text = text.replace(/\[\[\w+\]\]/g, '').trim();
  return { text, actions };
}

const md = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

export const coach = {
  tab: 'explore',
  render() {
    const s = store.get(), chat = s.coachChat;
    const usingAI = !!s.settings.coachKey;
    return `<div class="screen">
      <div class="topbar"><button class="iconbtn" onclick="history.back()">${icon('back')}</button><div class="grow"><h2>Coach</h2><div class="small muted">${usingAI ? 'AI coach · knows your training' : 'Built-in coach · uses your training data'}</div></div>
        ${chat.length ? `<button class="iconbtn" id="clear" aria-label="Clear chat">${icon('trash', 18)}</button>` : ''}</div>
      <div class="chat" id="chat">
        <div class="msg ai">Hi ${esc(s.profile.name)} 👋 I’m your coach. I can see your programme, recent workouts and lifts. What would you like to know?${usingAI ? '' : '\n\n<span class="small muted">Tip: add an Anthropic API key in Settings → AI coach for free-form AI answers.</span>'}</div>
        ${chat.map(m => `<div class="msg ${m.role === 'user' ? 'me' : 'ai'}">${md(m.text)}${m.actions?.length ? `<div class="acts">${m.actions.map(a => `<button class="btn sm ${a.startsWith('open') ? 'ghost' : 'blue'}" data-act="${a}">${ACTIONS[a][0]}</button>`).join('')}</div>` : ''}</div>`).join('')}
        ${busy ? '<div class="msg ai typing"><span></span><span></span><span></span></div>' : ''}
      </div>
      <div class="composer-wrap" style="position:fixed;left:0;right:0;bottom:calc(var(--safe-b) + 150px);z-index:24;pointer-events:none"><div style="max-width:560px;margin:0 auto;padding:0 18px;pointer-events:auto"><div class="suggest">${SUGGEST.map(q => `<button data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div></div></div>
      <form class="composer" id="cf"><input id="ci" placeholder="Ask your coach…" autocomplete="off" ${busy ? 'disabled' : ''}><button aria-label="Send" ${busy ? 'disabled' : ''}>${icon('send', 18)}</button></form>
    </div>`;
  },
  mount(root) {
    const chat = $('#chat', root);
    chat.style.paddingBottom = '150px';
    window.scrollTo(0, document.body.scrollHeight);
    const send = async q => {
      q = q.trim(); if (!q || busy) return;
      store.update(s => { s.coachChat.push({ role: 'user', text: q, at: Date.now() }); if (s.coachChat.length > 80) s.coachChat.splice(0, s.coachChat.length - 80); });
      busy = true; rerender();
      const s = store.get();
      let reply;
      try {
        reply = s.settings.coachKey ? await claudeReply(q, s) : await new Promise(r => setTimeout(() => r(localReply(q, s)), 500));
      } catch (e) {
        const fb = localReply(q, s);
        reply = { text: `⚠️ ${e.message} Here’s my built-in answer instead:\n\n${fb.text}`, actions: fb.actions };
      }
      busy = false;
      store.update(st => st.coachChat.push({ role: 'assistant', text: reply.text, actions: reply.actions, at: Date.now() }));
      if (location.hash.startsWith('#/coach')) rerender();
    };
    $('#cf', root).onsubmit = e => { e.preventDefault(); const i = $('#ci', root); const v = i.value; i.value = ''; send(v); };
    root.querySelectorAll('[data-q]').forEach(b => b.onclick = () => send(b.dataset.q));
    root.querySelectorAll('[data-act]').forEach(b => b.onclick = () => runAction(b.dataset.act));
    const c = $('#clear', root); if (c) c.onclick = () => { store.update(s => { s.coachChat = []; }); rerender(); };
  },
};
void lastSets; void strengthLevel; void volumeOf; void doneSets; void esc;
