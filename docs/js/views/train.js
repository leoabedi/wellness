import { h, fmt, fmt1, fmtDuration, fmtDate, dayKey, relDay, daysBetween } from '../util.js';
import { icon, arrow } from '../icons.js';
import { get, mutate } from '../store.js';
import { exercise, MUSCLE_LABEL } from '../exercises.js';
import { activeWorkout, lastSession, setDir, fmtSet, toggleSet, startWorkout, finishWorkout, discardWorkout, addExerciseToWorkout, finishedWorkouts, workoutStats, prsOf, markPRsSeen } from '../training.js';
import { routinesByUse, openRoutineSheet, openExercisePicker } from '../routines.js';
import { openSheet, stepper, toast, confirmSheet, emptyState, swipeRow } from '../ui.js';


export function renderTrain(root) {
  const w = activeWorkout();
  if (w) renderLogger(root, w);
  else renderHome(root);
  syncWakeLock(!!w);
}

// ---------- not working out ----------
function renderHome(root) {
  const rs = routinesByUse();
  const history = finishedWorkouts().slice(-30).reverse();
  root.replaceChildren(
    h('div', { class: 'title-row' }, h('h1', { class: 'title', text: 'Train' }),
      h('button', { class: 'act', type: 'button', onClick: () => openRoutineSheet(null) }, 'New routine')),
    rs.length
      ? h('div', { class: 'group' }, rs.map((r) => h('div', { class: 'row' },
          h('div', { class: 'main' },
            h('div', { class: 't1', text: r.name }),
            h('div', { class: 't2', text: `${r.items.length} exercise${r.items.length === 1 ? '' : 's'} · ${r.items.slice(0, 3).map((i) => exercise(i.exId).name).join(', ')}${r.items.length > 3 ? '…' : ''}` })),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Edit ${r.name}`, onClick: () => openRoutineSheet(r) }, icon('edit', 'sm')),
          h('button', { class: 'btn train', type: 'button', style: { minHeight: '44px', padding: '0 16px', fontSize: '15px' }, onClick: () => startWorkout(r) }, 'Start'))))
      : h('div', { class: 'group' }, emptyState('No routines yet', 'Build Push, Pull, Legs or whatever you run, then start it in one tap.'),
          h('button', { class: 'row row-add train', type: 'button', onClick: () => openRoutineSheet(null) }, icon('plus', 'sm'), 'Build a routine')),
    h('div', { class: 'group-h' }, h('h2', { text: 'History' }), history.length ? h('span', { class: 'aside', text: `${finishedWorkouts().length} workouts` }) : null),
    history.length
      ? h('div', { class: 'group' }, history.map((wk) => {
          const st = workoutStats(wk);
          return h('button', { class: 'row', type: 'button', onClick: () => openWorkoutDetail(wk) },
            h('div', { class: 'main' },
              h('div', { class: 't1', text: wk.name }),
              h('div', { class: 't2 num', text: `${relDay(dayKey(wk.start))} · ${fmtDuration(st.duration)} · ${st.sets} sets` })),
            st.prs ? h('span', { class: 'end' }, arrow('up', 'sm'), `${st.prs} PR`) : null,
            h('span', { class: 'chev' }, icon('chev', 'sm')));
        }))
      : h('div', { class: 'group' }, emptyState('No workouts yet', 'Finished workouts land here.')));
}

// ---------- logger ----------
function renderLogger(root, w) {
  const st = workoutStats(w);
  const elapsed = h('span', { class: 'num', text: fmtDuration(Date.now() - w.start) });
  clearInterval(renderLogger._t);
  renderLogger._t = setInterval(() => { if (document.body.contains(elapsed)) elapsed.textContent = fmtDuration(Date.now() - w.start); else clearInterval(renderLogger._t); }, 30000);

  root.replaceChildren(
    h('div', { class: 'title-row' }, h('h1', { class: 'title', text: 'Workout' })),
    h('div', { class: 'workout-bar' },
      h('div', { class: 't' }, h('b', { text: w.name }), h('span', {}, elapsed, ` · ${st.sets} set${st.sets === 1 ? '' : 's'} logged`)),
      h('button', { class: 'wbar-more', type: 'button', 'aria-label': 'Workout options', onClick: () => openWorkoutOptions(w) }, icon('more')),
      h('button', { class: 'btn', type: 'button', onClick: () => finish() }, 'Finish')),
    ...w.entries.map((e, ei) => exerciseCard(w, e, ei)),
    h('div', { class: 'group' }, h('button', { class: 'row row-add train', type: 'button', onClick: () => openExercisePicker({ title: 'Add exercises', multi: true, onPick: (ids) => ids.forEach(addExerciseToWorkout) }) }, icon('plus', 'sm'), 'Add exercise')),
    h('button', { class: 'btn text block', type: 'button', text: 'Discard workout', onClick: discardFlow }));
}

// Unseen-PR keys are "workoutId:exerciseIndex:setIndex", so they're rebuilt after any removal.
function reindexPRs(s, wk) {
  s.unseenPRs = s.unseenPRs.filter((k) => !k.startsWith(`${wk.id}:`));
  wk.entries.forEach((en, i) => en.sets.forEach((x, j) => { if (x.pr) s.unseenPRs.push(`${wk.id}:${i}:${j}`); }));
}

function removeSet(w, ei, si, ex) {
  let removed = null;
  mutate((s) => { const wk = s.workouts.find((x) => x.id === w.id); removed = wk.entries[ei].sets.splice(si, 1)[0]; reindexPRs(s, wk); });
  toast(`Deleted set ${si + 1} of ${ex.name}`, { label: 'Undo', run: () => mutate((s) => {
    const wk = s.workouts.find((x) => x.id === w.id);
    const en = wk?.entries[ei];
    if (!en || !removed) return;
    en.sets.splice(Math.min(si, en.sets.length), 0, removed); reindexPRs(s, wk);
  }) });
}

function removeExercise(w, ei, ex) {
  let removed = null;
  mutate((s) => { const wk = s.workouts.find((x) => x.id === w.id); removed = wk.entries.splice(ei, 1)[0]; reindexPRs(s, wk); });
  toast(`Removed ${ex.name}`, { label: 'Undo', run: () => mutate((s) => {
    const wk = s.workouts.find((x) => x.id === w.id);
    if (!wk || !removed) return;
    wk.entries.splice(Math.min(ei, wk.entries.length), 0, removed); reindexPRs(s, wk);
  }) });
}

// How a logged set compares with the same set last time, in words: "+5 lb", "+1 rep", "matched".
function deltaText(ex, set, prev) {
  if (!prev || !set.done) return '';
  if (ex.type === 'c') {
    const d = (set.mi ?? 0) - (prev.mi ?? 0);
    return Math.abs(d) < 0.005 ? 'matched' : `${d > 0 ? '+' : '−'}${fmt1(Math.abs(d))} mi`;
  }
  const dw = (set.w ?? 0) - (prev.w ?? 0), dr = (set.r ?? 0) - (prev.r ?? 0);
  const parts = [];
  if (dw) parts.push(`${dw > 0 ? '+' : '−'}${fmt1(Math.abs(dw))} lb`);
  if (dr) parts.push(`${dr > 0 ? '+' : '−'}${Math.abs(dr)} rep${Math.abs(dr) === 1 ? '' : 's'}`);
  return parts.length ? parts.join(', ') : 'matched';
}

const whenText = (k) => {
  const n = daysBetween(k, dayKey());
  return n <= 1 ? relDay(k) : `${fmtDate(k)} · ${n} days ago`;
};

function discardFlow() {
  return confirmSheet({ title: 'Discard this workout?', message: 'Every set from this session will be deleted, and it won’t appear in your history.', confirm: 'Discard workout', danger: true })
    .then((ok) => { if (ok) { discardWorkout(); toast('Workout discarded'); } });
}

function openWorkoutOptions(w) {
  const sheet = openSheet({
    title: w.name,
    body: h('div', { class: 'group' },
      h('button', { class: 'row', type: 'button', onClick: () => { sheet.close(); openExercisePicker({ title: 'Add exercises', multi: true, onPick: (ids) => ids.forEach(addExerciseToWorkout) }); } },
        h('span', { style: { display: 'flex', color: 'var(--ink-2)' } }, icon('plus')), h('div', { class: 'main' }, h('div', { class: 't1', text: 'Add exercise' }))),
      h('button', { class: 'row danger', type: 'button', onClick: () => { sheet.close(); discardFlow(); } },
        h('span', { style: { display: 'flex' } }, icon('trash')), h('div', { class: 'main' }, h('div', { class: 't1', text: 'Discard workout' }), h('div', { class: 't2', text: 'Delete this whole session' })))),
  });
}

function exerciseCard(w, e, ei) {
  const ex = exercise(e.exId);
  const last = lastSession(e.exId, w.id);
  const card = h('section', { class: 'ex-card', 'aria-label': ex.name });
  card.append(
    h('div', { class: 'ex-head' }, h('h2', { class: 'name', text: ex.name })),
    last
      ? h('div', { class: 'ex-prev', 'aria-label': `Previous workout, ${fmtDate(dayKey(last.workout.start))}: ${last.sets.map((x) => fmtSet(ex, x)).join(', ')}` },
          h('div', { class: 'ex-prev-h' }, h('span', { text: 'Previous' }), h('span', { class: 'when', text: whenText(dayKey(last.workout.start)) })),
          h('div', { class: 'ex-prev-sets' }, last.sets.map((x, i) => h('span', { class: 'chip-set num' }, h('i', { text: String(i + 1) }), fmtSet(ex, x)))))
      : h('div', { class: 'ex-prev first' }, h('span', { text: 'First time doing this. Today sets your baseline.' })),
    h('div', { class: 'set-labels' + (ex.type === 'c' ? ' cardio' : '') },
      h('span', { text: 'Set' }),
      h('span', { text: ex.type === 'c' ? 'Minutes' : ex.type === 'bw' ? '+ lb' : 'lb' }),
      h('span', { text: ex.type === 'c' ? 'Miles' : 'Reps' }),
      h('span')),
  );
  e.sets.forEach((set, si) => card.append(setRow(w, e, ei, si, ex, last)));
  card.append(h('div', { class: 'ex-foot' },
    h('button', { class: 'btn quiet', type: 'button', onClick: () => mutate((s) => {
      const en = s.workouts.find((x) => x.id === w.id).entries[ei];
      const p = en.sets[en.sets.length - 1];
      const prevSet = last ? last.sets[Math.min(en.sets.length, last.sets.length - 1)] : null;
      en.sets.push(ex.type === 'c' ? { min: p?.min ?? prevSet?.min ?? null, mi: p?.mi ?? prevSet?.mi ?? null, done: false } : { w: p?.w ?? prevSet?.w ?? null, r: p?.r ?? prevSet?.r ?? 8, done: false });
    }) }, icon('plus', 'sm'), 'Add set'),
    h('button', { class: 'btn quiet ex-remove', type: 'button', 'aria-label': `Remove ${ex.name} from this workout`, onClick: async () => {
      if (e.sets.some((x) => x.done) && !(await confirmSheet({ title: `Remove ${ex.name}?`, message: 'Its logged sets in this workout will be deleted. You can undo right after.', confirm: 'Remove', danger: true }))) return;
      removeExercise(w, ei, ex);
    } }, icon('trash', 'sm'), 'Remove exercise')));
  if (ei === 0 && e.sets.length) card.append(h('p', { class: 'note ex-hint', text: 'To delete a set, swipe it left or tap its number.' }));
  if (ex.type === 'c') {
    const done = e.sets.filter((x) => x.done && x.min > 0 && x.mi > 0);
    if (done.length) {
      const min = done.reduce((a, x) => a + x.min, 0), mi = done.reduce((a, x) => a + x.mi, 0);
      const pace = min / mi;
      card.insertBefore(h('p', { class: 'pace num', text: `Pace ${Math.floor(pace)}:${String(Math.round((pace % 1) * 60)).padStart(2, '0')} /mi` }), card.querySelector('.ex-foot'));
    }
  }
  return card;
}

function setRow(w, e, ei, si, ex, last) {
  const set = e.sets[si];
  const prev = last ? last.sets[si] ?? null : null;
  const update = (field, v) => mutate((s) => { s.workouts.find((x) => x.id === w.id).entries[ei].sets[si][field] = v; }, { silent: true });
  const dir = set.done ? setDir(ex, set, prev) : null;
  const unseen = get().unseenPRs.includes(`${w.id}:${ei}:${si}`);
  const fields = ex.type === 'c'
    ? [stepper({ value: set.min, step: 1, min: 0, decimals: 1, label: `minutes, set ${si + 1}`, onInput: (v) => update('min', v) }),
       stepper({ value: set.mi, step: 0.1, min: 0, decimals: 2, label: `miles, set ${si + 1}`, onInput: (v) => update('mi', v) })]
    : [stepper({ value: set.w, step: ex.inc || 5, min: ex.type === 'bw' ? -200 : 0, decimals: 1, label: `weight, set ${si + 1}`, placeholder: ex.type === 'bw' ? '0' : 'lb', onInput: (v) => update('w', v) }),
       stepper({ value: set.r, step: 1, min: 0, label: `reps, set ${si + 1}`, onInput: (v) => update('r', v) })];
  const askDelete = async () => {
    if (set.done && !(await confirmSheet({ title: `Delete set ${si + 1}?`, message: `This logged set of ${ex.name} will be removed. You can undo right after.`, confirm: 'Delete set', danger: true }))) return;
    removeSet(w, ei, si, ex);
  };
  const row = h('div', { class: 'set-row' + (set.done ? ' done' : '') + (ex.type === 'c' ? ' cardio' : '') },
    h('button', { class: 'set-n', type: 'button', 'aria-label': `Set ${si + 1}. Tap to delete`, onClick: askDelete }, String(si + 1), dir ? arrow(dir, 'sm') : null),
    ...fields,
    h('button', { class: 'check', type: 'button', 'aria-pressed': String(!!set.done), 'aria-label': set.done ? `Undo set ${si + 1}` : `Log set ${si + 1}`, onClick: () => {
      if (!set.done && ex.type !== 'c' && (set.r == null || (ex.type === 'w' && set.w == null))) { toast('Enter the weight and reps first.'); return; }
      const pr = toggleSet(w.id, ei, si);
      if (pr) toast(`New PR on ${ex.name}`);
    } }, icon('check')));
  const delta = deltaText(ex, set, prev);
  const label = h('div', { class: 'set-prev-line' },
    h('span'),
    h('span', { class: 'set-prev num' },
      prev ? h('span', {}, 'Previous ', h('b', { text: fmtSet(ex, prev) })) : h('span', { class: 'new', text: last ? 'New set: no previous' : 'No previous' }),
      delta ? h('span', { class: 'delta' + (dir === 'up' ? ' up' : dir === 'down' ? ' down' : '') }, dir ? arrow(dir, 'sm') : null, delta) : null,
      set.pr ? (unseen
        ? h('button', { class: 'tag-pr', type: 'button', 'aria-label': 'New PR. Tap to mark seen', onClick: () => markPRsSeen(`${w.id}:${ei}:${si}`) }, icon('up', 'sm'), 'PR')
        : h('span', { class: 'pr-seen', text: 'PR' })) : null),
    h('span'));
  return h('div', { class: 'set-wrap' }, label, swipeRow(row, askDelete, 'Delete'));
}

let rerender = () => {};
export function setTrainRerender(fn) { rerender = fn; }

async function finish() {
  const w = activeWorkout();
  const anyDone = w.entries.some((e) => e.sets.some((x) => x.done));
  if (!anyDone) {
    if (await confirmSheet({ title: 'No sets logged', message: 'Finishing now will discard this workout.', confirm: 'Discard', danger: true })) discardWorkout();
    return;
  }
  const open = w.entries.reduce((a, e) => a + e.sets.filter((x) => !x.done).length, 0);
  if (open && !(await confirmSheet({ title: 'Finish workout?', message: `${open} planned set${open > 1 ? 's are' : ' is'} not logged and will be left out.`, confirm: 'Finish' }))) return;
  const done = finishWorkout();
  if (done) openSummary(done);
}

export function openSummary(w) {
  const st = workoutStats(w);
  const prs = prsOf(w);
  const body = h('div', {},
    h('section', { class: 'plate train', 'aria-label': 'Workout summary' },
      h('div', { class: 'plate-head' }, h('h2', { class: 'plate-name', text: w.name }), h('span', { class: 'plate-meta', text: fmtDate(dayKey(w.start)) })),
      h('div', { class: 'plate-big' }, h('span', { class: 'fig num', text: fmt(st.volume) }), h('span', { class: 'unit', text: 'lb volume' })),
      h('div', { class: 'plate-row' }, h('span', { text: 'Time' }), h('span', { class: 'r num', text: fmtDuration(st.duration) })),
      h('div', { class: 'plate-row' }, h('span', { text: 'Sets' }), h('span', { class: 'r num', text: String(st.sets) })),
      h('div', { class: 'plate-row' }, h('span', { text: 'Exercises' }), h('span', { class: 'r num', text: String(w.entries.length) }))),
    prs.length ? [
      h('div', { class: 'group-h' }, h('h2', { text: `Personal records` })),
      h('div', { class: 'group' }, prs.map((p) => h('div', { class: 'row' },
        h('div', { class: 'main' }, h('div', { class: 't1', text: p.ex.name }), h('div', { class: 't2 num', text: fmtSet(p.ex, p.set) })),
        h('span', { class: 'tag-pr' }, icon('up', 'sm'), 'PR'))))] : null,
    h('div', { class: 'group-h' }, h('h2', { text: 'Exercises' })),
    h('div', { class: 'group' }, w.entries.map((e) => {
      const ex = exercise(e.exId);
      return h('div', { class: 'row' }, h('div', { class: 'main' }, h('div', { class: 't1', text: ex.name }), h('div', { class: 't2 num', text: e.sets.map((x) => fmtSet(ex, x)).join(', ') })));
    })));
  openSheet({ title: 'Workout done', body, full: true, onClose: () => { if (prs.length) markPRsSeen(w.id + ':'); } });
}

function openWorkoutDetail(w) {
  const body = h('div', {},
    h('p', { class: 'note', style: { marginBottom: '10px' }, text: `${fmtDate(dayKey(w.start), { weekday: 'long', month: 'long', day: 'numeric' })} · ${fmtDuration(workoutStats(w).duration)}` }),
    h('div', { class: 'group' }, w.entries.map((e) => {
      const ex = exercise(e.exId);
      return h('div', { class: 'row' }, h('div', { class: 'main' }, h('div', { class: 't1', text: ex.name }), h('div', { class: 't2 num', style: { whiteSpace: 'normal' }, text: e.sets.map((x) => fmtSet(ex, x) + (x.pr ? ' (PR)' : '')).join(', ') })));
    })),
    h('button', { class: 'btn text block', type: 'button', text: 'Delete workout', onClick: async () => {
      if (await confirmSheet({ title: 'Delete workout?', message: 'This removes it from your history and charts.', confirm: 'Delete', danger: true })) {
        mutate((s) => { s.workouts = s.workouts.filter((x) => x.id !== w.id); s.unseenPRs = s.unseenPRs.filter((k) => !k.startsWith(w.id + ':')); });
        sheet.close();
        toast('Workout deleted');
      }
    } }));
  const sheet = openSheet({ title: w.name, body, full: true });
}

// ---------- keep the screen awake during a workout ----------
let lock = null;
let want = false;
async function syncWakeLock(on) {
  want = on;
  if (!('wakeLock' in navigator)) return;
  try {
    if (on && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch { /* not allowed right now (e.g. low power mode) */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && want) syncWakeLock(true); });
