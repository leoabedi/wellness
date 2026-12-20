import { get, mutate } from './store.js';
import { exercise } from './exercises.js';
import { uid, dayKey } from './util.js';
import { dirOf } from './icons.js';

// Epley estimated one-rep max. Bodyweight sets use added weight (can be negative for assisted).
export const e1rm = (w, r) => (w > 0 && r > 0 ? w * (1 + r / 30) : 0);

export const finishedWorkouts = () => get().workouts.filter((w) => w.end).sort((a, b) => a.start - b.start);
export const activeWorkout = () => get().workouts.find((w) => w.id === get().activeWorkoutId) || null;

// Most recent finished session's sets for an exercise (excluding a given workout).
export function lastSession(exId, excludeId) {
  const ws = finishedWorkouts();
  for (let i = ws.length - 1; i >= 0; i--) {
    const w = ws[i];
    if (w.id === excludeId) continue;
    const e = w.entries.find((en) => en.exId === exId && en.sets.some((s) => s.done));
    if (e) return { workout: w, sets: e.sets.filter((s) => s.done) };
  }
  return null;
}

export function bestE1rmBefore(exId, beforeTs, excludeId) {
  let best = 0;
  for (const w of get().workouts) {
    if (w.id === excludeId || !w.end || w.start >= beforeTs) continue;
    for (const e of w.entries) if (e.exId === exId) for (const s of e.sets) if (s.done) best = Math.max(best, e1rm(s.w, s.r));
  }
  return best;
}

export function setScore(ex, s) {
  if (ex.type === 'c') return s.mi || s.min || 0;
  return e1rm(s.w ?? 0, s.r ?? 0) || (s.r ?? 0) + (s.w ?? 0) / 1000;
}

export function setDir(ex, s, prev) {
  if (!prev) return null;
  if (ex.type === 'c') return dirOf(s.mi ?? s.min, prev.mi ?? prev.min, 0.001);
  if ((s.w ?? 0) === (prev.w ?? 0) && (s.r ?? 0) === (prev.r ?? 0)) return 'same';
  return dirOf(setScore(ex, s), setScore(ex, prev), 0.01);
}

export const fmtSet = (ex, s) => {
  if (!s) return '';
  if (ex.type === 'c') return [s.min != null ? `${s.min} min` : null, s.mi != null ? `${s.mi} mi` : null].filter(Boolean).join(' · ');
  if (ex.type === 'bw') return `${s.w ? (s.w > 0 ? '+' : '') + s.w + ' lb × ' : 'BW × '}${s.r ?? '–'}`;
  return `${s.w ?? '–'} × ${s.r ?? '–'}`;
};

function prefillSets(exId, count, reps) {
  const ex = exercise(exId);
  const last = lastSession(exId);
  const out = [];
  for (let i = 0; i < count; i++) {
    const p = last ? last.sets[Math.min(i, last.sets.length - 1)] : null;
    if (ex.type === 'c') out.push({ min: p?.min ?? null, mi: p?.mi ?? null, done: false });
    else out.push({ w: p?.w ?? (ex.type === 'bw' ? 0 : null), r: p?.r ?? reps ?? 8, done: false });
  }
  return out;
}

export function startWorkout(routine) {
  const id = uid();
  mutate((s) => {
    s.workouts.push({
      id, routineId: routine?.id ?? null, name: routine?.name ?? 'Workout', start: Date.now(), end: null,
      entries: (routine?.items ?? []).map((it) => ({ exId: it.exId, sets: prefillSets(it.exId, it.sets || 3, it.reps) })),
    });
    s.activeWorkoutId = id;
    if (routine) { const r = s.routines.find((x) => x.id === routine.id); if (r) r.lastUsed = Date.now(); }
  });
  return id;
}

export function addExerciseToWorkout(exId) {
  mutate((s) => {
    const w = s.workouts.find((x) => x.id === s.activeWorkoutId);
    if (w) w.entries.push({ exId, sets: prefillSets(exId, 3, 8) });
  });
}

// Mark a set done/undone. Returns true if it set a PR.
export function toggleSet(workoutId, ei, si) {
  let isPR = false;
  mutate((s) => {
    const w = s.workouts.find((x) => x.id === workoutId);
    const entry = w?.entries[ei];
    const set = entry?.sets[si];
    if (!set) return;
    const ex = exercise(entry.exId);
    set.done = !set.done;
    set.t = set.done ? Date.now() : undefined;
    const key = `${workoutId}:${ei}:${si}`;
    set.pr = false;
    s.unseenPRs = s.unseenPRs.filter((k) => k !== key);
    if (set.done && ex.type !== 'c') {
      const val = e1rm(set.w, set.r);
      const prevBest = bestE1rmBefore(entry.exId, w.start, w.id);
      const earlierToday = Math.max(0, ...entry.sets.slice(0, si).filter((x) => x.done).map((x) => e1rm(x.w, x.r)));
      if (val > 0 && prevBest > 0 && val > prevBest && val > earlierToday) {
        set.pr = true;
        isPR = true;
        s.unseenPRs.push(key);
      }
    }
  });
  return isPR;
}

export function finishWorkout() {
  let finished = null;
  mutate((s) => {
    const w = s.workouts.find((x) => x.id === s.activeWorkoutId);
    if (!w) return;
    w.end = Date.now();
    // Keep only logged sets; drop exercises with none.
    const keepPR = new Set();
    w.entries = w.entries
      .map((e, ei) => ({ e, ei }))
      .filter(({ e }) => e.sets.some((x) => x.done))
      .map(({ e, ei }, newEi) => {
        const sets = [];
        e.sets.forEach((x, si) => {
          if (!x.done) return;
          if (s.unseenPRs.includes(`${w.id}:${ei}:${si}`)) keepPR.add(`${w.id}:${newEi}:${sets.length}`);
          sets.push(x);
        });
        return { exId: e.exId, sets };
      });
    s.unseenPRs = s.unseenPRs.filter((k) => !k.startsWith(w.id + ':')).concat([...keepPR]);
    s.activeWorkoutId = null;
    if (!w.entries.length) s.workouts = s.workouts.filter((x) => x.id !== w.id);
    else finished = w;
  });
  return finished;
}

export function discardWorkout() {
  mutate((s) => {
    const id = s.activeWorkoutId;
    s.workouts = s.workouts.filter((x) => x.id !== id);
    s.unseenPRs = s.unseenPRs.filter((k) => !k.startsWith(id + ':'));
    s.activeWorkoutId = null;
  });
}

export function workoutStats(w) {
  let sets = 0, volume = 0, prs = 0;
  for (const e of w.entries) {
    const ex = exercise(e.exId);
    for (const s of e.sets) {
      if (!s.done) continue;
      sets++;
      if (ex.type === 'w') volume += (s.w || 0) * (s.r || 0);
      if (s.pr) prs++;
    }
  }
  return { sets, volume, prs, duration: (w.end || Date.now()) - w.start };
}

export const workoutsOn = (k) => finishedWorkouts().filter((w) => dayKey(w.start) === k);

export function markPRsSeen(prefix) {
  mutate((s) => { s.unseenPRs = prefix ? s.unseenPRs.filter((k) => !k.startsWith(prefix)) : []; });
}

export function prsOf(w) {
  const out = [];
  w.entries.forEach((e, ei) => e.sets.forEach((s, si) => { if (s.pr) out.push({ ex: exercise(e.exId), set: s, key: `${w.id}:${ei}:${si}` }); }));
  return out;
}

// Hard sets per muscle for the week starting at `from` (Date). Secondary muscles count half.
export function setsPerMuscle(from, to) {
  const out = {};
  for (const w of get().workouts) {
    if (w.start < from.getTime() || w.start >= to.getTime()) continue;
    for (const e of w.entries) {
      const ex = exercise(e.exId);
      if (ex.type === 'c') continue;
      const n = e.sets.filter((x) => x.done).length;
      if (!n) continue;
      out[ex.m] = (out[ex.m] || 0) + n;
      for (const m of ex.s || []) out[m] = (out[m] || 0) + n / 2;
    }
  }
  return out;
}
