// Built-in library. type: 'w' weights (weight x reps), 'bw' bodyweight (+/- added lb x reps), 'c' cardio (min, mi)
// m: primary muscle; s: secondary muscles (count as half a set). inc: default weight step in lb.
import { get } from './store.js';

export const MUSCLES = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs', 'quads', 'hamstrings', 'glutes', 'calves'];
export const MUSCLE_LABEL = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abs: 'Abs', quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', cardio: 'Cardio' };

const L = (id, name, type, m, s = [], inc = 5) => ({ id, name, type, m, s, inc });

export const LIBRARY = [
  // chest
  L('bench', 'Bench press', 'w', 'chest', ['triceps', 'shoulders']),
  L('incline-bench', 'Incline bench press', 'w', 'chest', ['shoulders', 'triceps']),
  L('db-bench', 'Dumbbell bench press', 'w', 'chest', ['triceps', 'shoulders']),
  L('incline-db', 'Incline dumbbell press', 'w', 'chest', ['shoulders', 'triceps']),
  L('machine-chest', 'Machine chest press', 'w', 'chest', ['triceps']),
  L('cable-fly', 'Cable fly', 'w', 'chest', [], 2.5),
  L('pec-deck', 'Pec deck', 'w', 'chest'),
  L('dips', 'Dips', 'bw', 'chest', ['triceps', 'shoulders']),
  L('pushup', 'Push-up', 'bw', 'chest', ['triceps', 'shoulders']),
  // back
  L('deadlift', 'Deadlift', 'w', 'back', ['hamstrings', 'glutes', 'forearms'], 10),
  L('pullup', 'Pull-up', 'bw', 'back', ['biceps']),
  L('chinup', 'Chin-up', 'bw', 'back', ['biceps']),
  L('lat-pulldown', 'Lat pulldown', 'w', 'back', ['biceps']),
  L('bb-row', 'Barbell row', 'w', 'back', ['biceps']),
  L('db-row', 'Dumbbell row', 'w', 'back', ['biceps']),
  L('cable-row', 'Seated cable row', 'w', 'back', ['biceps']),
  L('chest-row', 'Chest-supported row', 'w', 'back', ['biceps']),
  L('tbar-row', 'T-bar row', 'w', 'back', ['biceps']),
  L('pullover', 'Cable pullover', 'w', 'back', [], 2.5),
  L('shrug', 'Shrug', 'w', 'back', ['forearms']),
  L('back-ext', 'Back extension', 'bw', 'back', ['glutes', 'hamstrings']),
  // shoulders
  L('ohp', 'Overhead press', 'w', 'shoulders', ['triceps']),
  L('db-ohp', 'Dumbbell shoulder press', 'w', 'shoulders', ['triceps']),
  L('machine-ohp', 'Machine shoulder press', 'w', 'shoulders', ['triceps']),
  L('lat-raise', 'Lateral raise', 'w', 'shoulders', [], 2.5),
  L('cable-lat', 'Cable lateral raise', 'w', 'shoulders', [], 2.5),
  L('rear-delt', 'Rear delt fly', 'w', 'shoulders', ['back'], 2.5),
  L('face-pull', 'Face pull', 'w', 'shoulders', ['back'], 2.5),
  L('upright-row', 'Upright row', 'w', 'shoulders', ['back']),
  // arms
  L('bb-curl', 'Barbell curl', 'w', 'biceps', ['forearms']),
  L('db-curl', 'Dumbbell curl', 'w', 'biceps', ['forearms'], 2.5),
  L('hammer-curl', 'Hammer curl', 'w', 'biceps', ['forearms'], 2.5),
  L('incline-curl', 'Incline dumbbell curl', 'w', 'biceps', [], 2.5),
  L('preacher', 'Preacher curl', 'w', 'biceps', [], 2.5),
  L('cable-curl', 'Cable curl', 'w', 'biceps', [], 2.5),
  L('pushdown', 'Triceps pushdown', 'w', 'triceps', [], 2.5),
  L('oh-ext', 'Overhead triceps extension', 'w', 'triceps', [], 2.5),
  L('skull', 'Skull crusher', 'w', 'triceps', [], 2.5),
  L('cgbp', 'Close-grip bench press', 'w', 'triceps', ['chest']),
  L('wrist-curl', 'Wrist curl', 'w', 'forearms', [], 2.5),
  // legs
  L('squat', 'Back squat', 'w', 'quads', ['glutes', 'hamstrings'], 10),
  L('front-squat', 'Front squat', 'w', 'quads', ['glutes']),
  L('hack-squat', 'Hack squat', 'w', 'quads', ['glutes'], 10),
  L('leg-press', 'Leg press', 'w', 'quads', ['glutes'], 10),
  L('goblet', 'Goblet squat', 'w', 'quads', ['glutes']),
  L('bss', 'Bulgarian split squat', 'w', 'quads', ['glutes']),
  L('lunge', 'Walking lunge', 'w', 'quads', ['glutes']),
  L('leg-ext', 'Leg extension', 'w', 'quads'),
  L('rdl', 'Romanian deadlift', 'w', 'hamstrings', ['glutes', 'back'], 10),
  L('leg-curl', 'Lying leg curl', 'w', 'hamstrings'),
  L('seated-curl', 'Seated leg curl', 'w', 'hamstrings'),
  L('nordic', 'Nordic curl', 'bw', 'hamstrings'),
  L('hip-thrust', 'Hip thrust', 'w', 'glutes', ['hamstrings'], 10),
  L('glute-bridge', 'Glute bridge', 'w', 'glutes', ['hamstrings'], 10),
  L('abduction', 'Hip abduction machine', 'w', 'glutes'),
  L('calf-raise', 'Standing calf raise', 'w', 'calves', [], 10),
  L('seated-calf', 'Seated calf raise', 'w', 'calves'),
  // core
  L('plank', 'Plank (reps = seconds)', 'bw', 'abs'),
  L('hanging-leg', 'Hanging leg raise', 'bw', 'abs'),
  L('cable-crunch', 'Cable crunch', 'w', 'abs'),
  L('ab-wheel', 'Ab wheel rollout', 'bw', 'abs'),
  L('crunch', 'Crunch', 'bw', 'abs'),
  L('russian-twist', 'Russian twist', 'w', 'abs', [], 2.5),
  L('pallof', 'Pallof press', 'w', 'abs', [], 2.5),
  // other compound / carries
  L('farmer', "Farmer's carry (reps = steps)", 'w', 'forearms', ['back']),
  L('clean', 'Power clean', 'w', 'back', ['quads', 'glutes', 'shoulders']),
  L('kb-swing', 'Kettlebell swing', 'w', 'glutes', ['hamstrings']),
  L('inverted-row', 'Inverted row', 'bw', 'back', ['biceps']),
  L('pike-pushup', 'Pike push-up', 'bw', 'shoulders', ['triceps']),
  L('step-up', 'Step-up', 'w', 'quads', ['glutes']),
  L('sissy', 'Sissy squat', 'bw', 'quads'),
  // cardio
  L('run', 'Run', 'c', 'cardio'),
  L('treadmill', 'Treadmill', 'c', 'cardio'),
  L('walk', 'Walk', 'c', 'cardio'),
  L('bike', 'Bike', 'c', 'cardio'),
  L('rower', 'Rower', 'c', 'cardio'),
  L('elliptical', 'Elliptical', 'c', 'cardio'),
  L('stairs', 'Stair climber', 'c', 'cardio'),
  L('swim', 'Swim', 'c', 'cardio'),
];

const byId = new Map(LIBRARY.map((e) => [e.id, e]));

export function exercise(id) {
  return byId.get(id) || get().customExercises.find((e) => e.id === id) || { id, name: 'Unknown exercise', type: 'w', m: 'chest', s: [], inc: 5 };
}
export function allExercises() {
  return [...LIBRARY, ...get().customExercises].sort((a, b) => a.name.localeCompare(b.name));
}
