import { h, fmt, fmt1, fmtDuration, fmtDate, dayKey, relDay } from '../util.js';
import { icon, arrow } from '../icons.js';
import { get, mutate } from '../store.js';
import { exercise, MUSCLE_LABEL } from '../exercises.js';
import { activeWorkout, lastSession, setDir, fmtSet, toggleSet, startWorkout, finishWorkout, discardWorkout, addExerciseToWorkout, finishedWorkouts, workoutStats, prsOf, markPRsSeen } from '../training.js';
import { routinesByUse, openRoutineSheet, openExercisePicker } from '../routines.js';
import { openSheet, stepper, toast, confirmSheet, emptyState, swipeRow } from '../ui.js';

const openLast = new Set(); // exercise rows with "last session" revealed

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
      h('button', { class: 'btn', type: 'button', onClick: () => finish() }, 'Finish')),
    ...w.entries.map((e, ei) => exerciseCard(w, e, ei)),
    h('div', { class: 'group' }, h('button', { class: 'row row-add train', type: 'button', onClick: () => openExercisePicker({ title: 'Add exercises', multi: true, onPick: (ids) => ids.forEach(addExerciseToWorkout) }) }, icon('plus', 'sm'), 'Add exercise')),
    h('button', { class: 'btn text block', type: 'button', text: 'Discard workout', onClick: async () => {
      if (await confirmSheet({ title: 'Discard this workout?', message: 'Every set from this session will be deleted.', confirm: 'Discard', danger: true })) { discardWorkout(); toast('Workout discarded'); }
    } }));
}

function exerciseCard(w, e, ei) {
  const ex = exercise(e.exId);
  const last = lastSession(e.exId, w.id);
  const key = `${w.id}:${ei}`;
  const showLast = openLast.has(key);
  const card = h('section', { class: 'ex-card', 'aria-label': ex.name });
  card.append(
    h('button', { class: 'ex-head', type: 'button', 'aria-expanded': String(showLast), onClick: () => { showLast ? openLast.delete(key) : openLast.add(key); rerender(); } },
      h('span', { class: 'name', text: ex.name }),
      h('span', { class: 'meta', text: last ? (showLast ? 'Hide last time' : 'Last time') : 'First time' }),
      (() => { const c = icon('chev', 'sm'); if (showLast) c.classList.add('open'); return c; })()),
    showLast && last ? h('div', { class: 'ex-last' },
      h('span', { text: `${fmtDate(dayKey(last.workout.start))}: ` }),
      h('b', { class: 'num', text: last.sets.map((x) => fmtSet(ex, x)).join(', ') })) : null,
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
      en.sets.push(ex.type === 'c' ? { min: p?.min ?? null, mi: p?.mi ?? null, done: false } : { w: p?.w ?? null, r: p?.r ?? 8, done: false });
    }) }, icon('plus', 'sm'), 'Add set'),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remove ${ex.name} from workout`, onClick: async () => {
      if (e.sets.some((x) => x.done) && !(await confirmSheet({ title: `Remove ${ex.name}?`, message: 'Its logged sets in this workout will be deleted.', confirm: 'Remove', danger: true }))) return;
      const reindexPRs = (s, wk) => {
        s.unseenPRs = s.unseenPRs.filter((k) => !k.startsWith(`${w.id}:`));
        wk.entries.forEach((en, i) => en.sets.forEach((x, j) => { if (x.pr) s.unseenPRs.push(`${w.id}:${i}:${j}`); }));
      };
      let removed = null;
      mutate((s) => { const wk = s.workouts.find((x) => x.id === w.id); removed = wk.entries.splice(ei, 1)[0]; reindexPRs(s, wk); });
      toast(`Removed ${ex.name}`, { label: 'Undo', run: () => mutate((s) => {
        const wk = s.workouts.find((x) => x.id === w.id);
        if (!wk || !removed) return;
        wk.entries.splice(Math.min(ei, wk.entries.length), 0, removed); reindexPRs(s, wk);
      }) });
    } }, icon('trash', 'sm'))));
  if (ex.type === 'c') {
    const done = e.sets.filter((x) => x.done && x.min > 0 && x.mi > 0);
    if (done.length) {
      const min = done.reduce((a, x) => a + x.min, 0), mi = done.reduce((a, x) => a + x.mi, 0);
      const pace = min / mi;
      card.insertBefore(h('p', { class: 'pace num', text: `Pace ${Math.floor(pace)}:${String(Math.round((pace % 1) * 60)).padStart(2, '0')} /mi` }), card.lastChild);
    }
  }
  return card;
}

function setRow(w, e, ei, si, ex, last) {
  const set = e.sets[si];
  const prev = last ? last.sets[Math.min(si, last.sets.length - 1)] : null;
  const update = (field, v) => mutate((s) => { s.workouts.find((x) => x.id === w.id).entries[ei].sets[si][field] = v; }, { silent: true });
  const dir = set.done ? setDir(ex, set, prev) : null;
  const unseen = get().unseenPRs.includes(`${w.id}:${ei}:${si}`);
  const fields = ex.type === 'c'
    ? [stepper({ value: set.min, step: 1, min: 0, decimals: 1, label: `minutes, set ${si + 1}`, onInput: (v) => update('min', v) }),
       stepper({ value: set.mi, step: 0.1, min: 0, decimals: 2, label: `miles, set ${si + 1}`, onInput: (v) => update('mi', v) })]
    : [stepper({ value: set.w, step: ex.inc || 5, min: ex.type === 'bw' ? -200 : 0, decimals: 1, label: `weight, set ${si + 1}`, placeholder: ex.type === 'bw' ? '0' : 'lb', onInput: (v) => update('w', v) }),
       stepper({ value: set.r, step: 1, min: 0, label: `reps, set ${si + 1}`, onInput: (v) => update('r', v) })];
  const row = h('div', { class: 'set-row' + (set.done ? ' done' : '') + (ex.type === 'c' ? ' cardio' : '') },
    h('div', { class: 'set-n' }, String(si + 1), dir ? arrow(dir, 'sm') : null),
    ...fields,
    h('button', { class: 'check', type: 'button', 'aria-pressed': String(!!set.done), 'aria-label': set.done ? `Undo set ${si + 1}` : `Log set ${si + 1}`, onClick: () => {
      if (!set.done && ex.type !== 'c' && (set.r == null || (ex.type === 'w' && set.w == null))) { toast('Enter the weight and reps first.'); return; }
      const pr = toggleSet(w.id, ei, si);
      if (pr) toast(`New PR on ${ex.name}`);
    } }, icon('check')));
  const wrapper = h('div', {},
    (prev || set.pr) ? h('div', { class: 'set-labels', style: { paddingBottom: '0', textTransform: 'none', letterSpacing: '0', fontWeight: '500' } },
      h('span'),
      h('span', { class: 'set-prev num', style: { gridColumn: '2 / 4' } },
        prev ? `last ${fmtSet(ex, prev)}` : '',
        set.pr ? (unseen
          ? h('button', { class: 'tag-pr', type: 'button', style: { marginLeft: '6px' }, 'aria-label': 'New PR. Tap to mark seen', onClick: () => markPRsSeen(`${w.id}:${ei}:${si}`) }, icon('up', 'sm'), 'PR')
          : h('span', { style: { marginLeft: '6px', fontWeight: '700' } }, 'PR')) : null),
      h('span')) : null,
    row);
  return wrapper;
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
