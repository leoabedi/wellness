import { h, dayKey, addDays, fmt, fmtDuration, tickNumber, clamp } from '../util.js';
import { icon, arrow, dirOf } from '../icons.js';
import { get } from '../store.js';
import { exercise } from '../exercises.js';
import { sumDay } from '../nutrition.js';
import { activeWorkout, lastSession, setDir, fmtSet, toggleSet, startWorkout, workoutsOn, workoutStats, prsOf, markPRsSeen } from '../training.js';
import { openAddFood, openScan, startPhoto } from '../food-flow.js';
import { routinesByUse, openRoutineSheet } from '../routines.js';
import { toast } from '../ui.js';
import { go } from '../app.js';

export function renderToday(root) {
  const s = get();
  const now = new Date();
  const datePlate = h('div', { class: 'date-plate', role: 'heading', 'aria-level': '1' },
    h('span', { class: 'wd', text: `${now.toLocaleDateString('en-US', { weekday: 'long' })} · ${now.toLocaleDateString('en-US', { month: 'short' })}` }),
    h('span', { class: 'dn num', text: String(now.getDate()) }));
  const w = activeWorkout();
  const train = trainPlate(w);
  const food = foodPlate();
  root.replaceChildren(datePlate, ...(w ? [train, food] : [food, train]));
}

// ---------- TRAIN plate ----------
function trainPlate(w) {
  if (w) return activePlate(w);
  const today = workoutsOn(dayKey());
  if (today.length) return donePlate(today[today.length - 1]);
  return idlePlate();
}

function nextSet(w) {
  for (let ei = 0; ei < w.entries.length; ei++) {
    const si = w.entries[ei].sets.findIndex((x) => !x.done);
    if (si >= 0) return { ei, si };
  }
  return null;
}

function activePlate(w) {
  const total = w.entries.reduce((a, e) => a + e.sets.length, 0);
  const done = w.entries.reduce((a, e) => a + e.sets.filter((x) => x.done).length, 0);
  const n = nextSet(w);
  const plate = h('section', { class: 'plate train', 'aria-label': 'Training' },
    h('div', { class: 'plate-head' },
      h('h2', { class: 'plate-name', text: w.name }),
      h('span', { class: 'plate-meta num', text: `Set ${Math.min(done + 1, total)} of ${total}` })));
  if (!n) {
    plate.append(
      h('p', { class: 'plate-empty', text: 'Every planned set is logged.' }),
      h('div', { class: 'plate-btns' }, h('button', { class: 'plate-btn', type: 'button', onClick: () => go('train') }, 'Finish workout', icon('chev', 'sm'))));
    return plate;
  }
  const entry = w.entries[n.ei];
  const ex = exercise(entry.exId);
  const set = entry.sets[n.si];
  const last = lastSession(entry.exId, w.id);
  const prev = last ? last.sets[Math.min(n.si, last.sets.length - 1)] : null;
  const dir = setDir(ex, set, prev);
  const big = ex.type === 'c'
    ? [h('span', { class: 'fig num', text: set.min != null ? String(set.min) : '–' }), h('span', { class: 'unit', text: 'min' }), set.mi != null ? h('span', { class: 'unit', text: `· ${set.mi} mi` }) : null]
    : [h('span', { class: 'fig num', text: set.w == null ? '–' : (ex.type === 'bw' && set.w > 0 ? '+' : '') + (ex.type === 'bw' && !set.w ? 'BW' : set.w) }),
      h('span', { class: 'unit', text: `${ex.type === 'bw' && !set.w ? '' : 'lb '}× ${set.r ?? '–'}` })];
  plate.append(
    h('div', { class: 'plate-big' }, big, dir ? arrow(dir, 'lg') : null),
    h('div', { class: 'plate-row' },
      h('span', { text: ex.name }),
      h('span', { class: 'r num', text: `set ${n.si + 1} of ${entry.sets.length}` })),
    h('div', { class: 'plate-row' },
      h('span', { text: 'Last time' }),
      h('span', { class: 'r num', text: prev ? fmtSet(ex, prev) : 'First time' })),
    unseenRow(w),
    h('div', { class: 'plate-btns' },
      h('button', { class: 'plate-btn', type: 'button', onClick: () => {
        if (ex.type !== 'c' && (set.r == null || (ex.type === 'w' && set.w == null))) { go('train'); toast('Enter the weight and reps first.'); return; }
        const pr = toggleSet(w.id, n.ei, n.si);
        toast(pr ? `New PR on ${ex.name}` : `Logged ${fmtSet(ex, set)}`);
      } }, icon('check', 'sm'), 'Log set'),
      h('button', { class: 'plate-btn ghost', type: 'button', 'aria-label': 'Open workout', onClick: () => go('train') }, icon('chev'))));
  return plate;
}

function unseenRow(w) {
  const unseen = get().unseenPRs.filter((k) => !w || k.startsWith(w.id + ':'));
  if (!unseen.length) return null;
  return h('div', { class: 'plate-row' },
    h('span', {}, `${unseen.length} new PR${unseen.length > 1 ? 's' : ''}`),
    h('button', { class: 'tag-pr', type: 'button', 'aria-label': 'Mark PRs as seen', onClick: () => { markPRsSeen(w ? w.id + ':' : null); } }, icon('up', 'sm'), 'New PR'));
}

function donePlate(w) {
  const st = workoutStats(w);
  const prs = prsOf(w);
  const unseen = new Set(get().unseenPRs);
  return h('section', { class: 'plate train', 'aria-label': 'Training' },
    h('div', { class: 'plate-head' },
      h('h2', { class: 'plate-name', text: w.name }),
      h('span', { class: 'plate-meta', text: 'Done' })),
    h('div', { class: 'plate-big' }, h('span', { class: 'fig num', text: fmt(st.volume) }), h('span', { class: 'unit', text: 'lb volume' })),
    h('div', { class: 'plate-row' }, h('span', { text: 'Time' }), h('span', { class: 'r num', text: fmtDuration(st.duration) })),
    h('div', { class: 'plate-row' }, h('span', { text: 'Sets' }), h('span', { class: 'r num', text: String(st.sets) })),
    prs.length ? h('div', { class: 'plate-row' },
      h('span', { text: prs.map((p) => p.ex.name).filter((v, i, a) => a.indexOf(v) === i).slice(0, 2).join(', ') }),
      prs.some((p) => unseen.has(p.key))
        ? h('button', { class: 'tag-pr', type: 'button', 'aria-label': 'Mark PRs as seen', onClick: () => markPRsSeen(w.id + ':') }, icon('up', 'sm'), `${prs.length} PR${prs.length > 1 ? 's' : ''}`)
        : h('span', { class: 'r' }, arrow('up', 'sm'), `${prs.length} PR${prs.length > 1 ? 's' : ''}`)) : null,
    routineChips('Train again'));
}

function idlePlate() {
  const rs = routinesByUse();
  const plate = h('section', { class: 'plate train', 'aria-label': 'Training' },
    h('div', { class: 'plate-head' }, h('h2', { class: 'plate-name', text: 'Train' }), h('span', { class: 'plate-meta', text: 'No workout yet' })));
  if (!rs.length) {
    plate.append(h('p', { class: 'plate-empty', text: 'Build a routine once, then start it from here in one tap.' }),
      h('div', { class: 'plate-btns' }, h('button', { class: 'plate-btn', type: 'button', onClick: () => openRoutineSheet(null) }, icon('plus', 'sm'), 'Build a routine')));
    return plate;
  }
  plate.append(routineChips());
  return plate;
}

function routineChips(label) {
  const rs = routinesByUse().slice(0, 4);
  if (!rs.length) return null;
  return h('div', { class: 'plate-chips' },
    rs.map((r) => h('button', { class: 'plate-chip', type: 'button', 'aria-label': `Start ${r.name}`, onClick: () => { startWorkout(r); go('train'); } }, icon('play', 'sm'), r.name)),
    h('button', { class: 'plate-chip', type: 'button', onClick: () => go('train') }, 'All', icon('chev', 'sm')));
}

// ---------- FOOD plate ----------
function foodPlate() {
  const s = get();
  const k = dayKey();
  const t = s.targets;
  const eaten = sumDay(s.foodLog[k] || []);
  const plate = h('section', { class: 'plate food', 'aria-label': 'Food' });
  const head = h('div', { class: 'plate-head' }, h('h2', { class: 'plate-name', text: 'Food' }),
    h('span', { class: 'plate-meta num', text: t ? `Goal ${fmt(t.kcal)}` : 'No goal set' }));
  plate.append(head);

  // vs yesterday by this time of day; the arrow follows the number on the plate
  const y = (s.foodLog[addDays(k, -1)] || []);
  let cmp = null;
  if (y.length && eaten.kcal > 0) {
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const yBy = sumDay(y.filter((e) => { const d = new Date(e.t); return d.getHours() * 60 + d.getMinutes() <= nowMin; })).kcal;
    const de = dirOf(eaten.kcal, yBy, 25);
    const shown = t ? (de === 'up' ? 'down' : de === 'down' ? 'up' : 'same') : de;
    cmp = { de, shown, diff: Math.abs(eaten.kcal - yBy) };
  }
  const bigArrow = cmp ? arrow(cmp.shown, 'lg') : null;
  const fig = h('span', { class: 'fig num' });
  if (t) {
    const left = t.kcal - eaten.kcal;
    tickNumber(fig, Math.abs(left), fmt, 'kcal-left');
    plate.append(h('div', { class: 'plate-big' }, fig, h('span', { class: 'unit', text: left >= 0 ? 'kcal left' : 'kcal over' }), bigArrow, left < 0 ? h('span', { class: 'tag-pr', text: 'Over goal' }) : null));
  } else {
    tickNumber(fig, eaten.kcal, fmt, 'kcal-eaten');
    plate.append(h('div', { class: 'plate-big' }, fig, h('span', { class: 'unit', text: 'kcal eaten' }), bigArrow));
  }

  // vs yesterday by this time of day
  if (cmp) plate.append(h('p', { class: 'plate-sub' },
    cmp.de === 'same' ? 'Eaten about the same as yesterday by now' : `Eaten ${fmt(cmp.diff)} kcal ${cmp.de === 'up' ? 'more' : 'less'} than yesterday by now`));

  if (t) plate.append(h('div', { class: 'bars' },
    macroBar('Protein', eaten.p, t.p),
    macroBar('Carbs', eaten.c, t.c),
    macroBar('Fat', eaten.f, t.f)));

  plate.append(h('div', { class: 'plate-btns' },
    h('button', { class: 'plate-btn', type: 'button', onClick: () => openAddFood({}) }, icon('plus', 'sm'), 'Add food'),
    h('button', { class: 'plate-btn ghost', type: 'button', 'aria-label': 'Scan barcode', onClick: () => openScan({}) }, icon('barcode')),
    h('button', { class: 'plate-btn ghost', type: 'button', 'aria-label': 'Log with a photo', onClick: () => startPhoto({}) }, icon('camera'))));
  return plate;
}

// Track length is the target; the fill is drawn to the same scale. Overflow past the
// target continues in signal yellow, up to 130% of the target.
function macroBar(label, val, target) {
  const cap = Math.max(target * 1.3, 1);
  const trackPct = (target / cap) * 100;
  const fillPct = (clamp(val, 0, target) / cap) * 100;
  const overPct = val > target ? (clamp(val - target, 0, cap - target) / cap) * 100 : 0;
  const over = val > target;
  return h('div', { role: 'img', 'aria-label': `${label}: ${fmt(val)} of ${fmt(target)} grams${over ? ', over target' : ''}` },
    h('div', { class: 'bar-l' }, h('span', { text: label }), h('span', { class: 'v num' + (over ? ' over' : ''), text: `${fmt(val)} / ${fmt(target)} g` })),
    h('div', { class: 'bar-t' },
      h('div', { class: 'bar-track', style: { width: trackPct + '%' } }),
      h('div', { class: 'bar-fill', style: { width: fillPct + '%' } }),
      over ? h('div', { class: 'bar-over', style: { left: `calc(${trackPct}% + 2px)`, width: `calc(${overPct}% - 2px)` } }) : null,
      h('div', { class: 'bar-goal', style: { left: `calc(${trackPct}% - 1px)` } })));
}
