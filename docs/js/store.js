// On-device store (localStorage). One JSON document; the API key is kept separately
// so it never ends up in an exported backup.
import { dayKey } from './util.js';

const KEY = 'wellness.v1';
const KEY_API = 'wellness.apikey';

const blank = () => ({
  version: 1,
  settings: { theme: 'auto', model: 'claude-opus-5-5', lastBackup: null, onboarded: false },
  profile: null, // { sex, age, heightIn, weightLb, activity, goal }
  targets: null, // { kcal, p, c, f, custom }
  customExercises: [],
  routines: [], // { id, name, items: [{ exId, sets, reps }], lastUsed }
  workouts: [], // { id, routineId, name, start, end, entries: [{ exId, sets: [{ w, r, min, mi, done, t, pr }] }] }
  activeWorkoutId: null,
  foods: { custom: [], favorites: [], recents: [] }, // food objects; favorites/recents hold food objects too
  foodLog: {}, // { 'YYYY-MM-DD': [entry] }
  weights: [], // { date, lb }
  unseenPRs: [], // set keys `${workoutId}:${entryIdx}:${setIdx}`
});

let state = load();
const subs = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return blank();
    const s = JSON.parse(raw);
    return { ...blank(), ...s, settings: { ...blank().settings, ...s.settings }, foods: { ...blank().foods, ...s.foods } };
  } catch {
    return blank();
  }
}

let saveTimer;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.error('save failed', e); window.dispatchEvent(new CustomEvent('wellness:savefail')); }
  }, 120);
}
window.addEventListener('pagehide', () => { clearTimeout(saveTimer); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} });

export const get = () => state;

// mutate(fn): fn edits a draft (the live object), then we save + notify.
export function mutate(fn, { silent = false } = {}) {
  fn(state);
  save();
  if (!silent) subs.forEach((f) => f(state));
}
export function subscribe(f) { subs.add(f); return () => subs.delete(f); }
export function notify() { subs.forEach((f) => f(state)); }

export function getApiKey() { return localStorage.getItem(KEY_API) || ''; }
export function setApiKey(k) { if (k) localStorage.setItem(KEY_API, k.trim()); else localStorage.removeItem(KEY_API); }

export function exportJSON() {
  return JSON.stringify({ ...state, exportedAt: new Date().toISOString(), app: 'Wellness' }, null, 1);
}
export function importJSON(text) {
  const s = JSON.parse(text);
  if (!s || s.app !== 'Wellness' || typeof s.version !== 'number') throw new Error('This file is not a Wellness backup.');
  delete s.exportedAt; delete s.app;
  state = { ...blank(), ...s, settings: { ...blank().settings, ...s.settings }, foods: { ...blank().foods, ...s.foods } };
  save();
  notify();
}

export function dayLog(k = dayKey()) { return state.foodLog[k] || []; }

// Ask the browser to keep our storage (iOS evicts non-installed sites).
export async function requestPersist() {
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
}
