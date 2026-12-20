export const APP_VERSION = 7;
import { h } from './util.js';
import { icon } from './icons.js';
import { get, subscribe } from './store.js';
import { renderToday } from './views/today.js';
import { renderTrain, setTrainRerender } from './views/train.js';
import { renderFood, resetFoodDay } from './views/food.js';
import { renderProgress } from './views/progress.js';
import { renderMore } from './views/more.js';
import { openOnboarding } from './views/onboarding.js';
import { topSheet } from './ui.js';

const TABS = [
  { id: 'today', label: 'Today', icon: 'today', render: renderToday },
  { id: 'train', label: 'Train', icon: 'train', render: renderTrain },
  { id: 'food', label: 'Food', icon: 'food', render: renderFood },
  { id: 'progress', label: 'Progress', icon: 'progress', render: renderProgress },
  { id: 'more', label: 'More', icon: 'more', render: renderMore },
];
let current = 'today';
const scrollPos = {};
const views = {};
const tabBtns = {};

export function go(id) {
  if (!TABS.some((t) => t.id === id)) return;
  scrollPos[current] = window.scrollY;
  if (id === current) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  current = id;
  if (id === 'food') resetFoodDay();
  for (const t of TABS) {
    views[t.id].classList.toggle('on', t.id === id);
    tabBtns[t.id].setAttribute('aria-current', t.id === id ? 'page' : 'false');
  }
  renderCurrent();
  window.scrollTo(0, scrollPos[id] || 0);
  history.replaceState(null, '', '#' + id);
}

function renderCurrent() {
  const t = TABS.find((x) => x.id === current);
  // Don't rebuild the view under an input the user is typing in.
  const ae = document.activeElement;
  if (ae && views[current].contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'SELECT')) {
    ae.addEventListener('blur', () => setTimeout(renderCurrent, 0), { once: true });
    return;
  }
  t.render(views[current]);
}

export function applyTheme() {
  const th = get().settings.theme;
  if (th === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', th);
  const dark = th === 'dark' || (th === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  // status bar / theme-color follows the ground colour
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  document.head.append(h('meta', { name: 'theme-color', content: dark ? '#0d0e11' : '#f2f3f5' }));
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

function boot() {
  const app = document.getElementById('app');
  for (const t of TABS) {
    views[t.id] = h('main', { class: 'view', id: `view-${t.id}`, 'aria-label': t.label });
    app.append(views[t.id]);
  }
  const bar = h('nav', { class: 'tabbar', 'aria-label': 'Sections' },
    TABS.map((t) => (tabBtns[t.id] = h('button', { class: 'tab', type: 'button', 'aria-current': 'false', onClick: () => go(t.id) }, icon(t.icon), t.label, h('span', { class: 'pip', 'aria-hidden': 'true' })))));
  app.append(bar);
  applyTheme();
  setTrainRerender(() => renderCurrent());
  subscribe(() => renderCurrent());
  const start = location.hash.slice(1);
  current = '';
  go(TABS.some((t) => t.id === start) ? start : (get().activeWorkoutId ? 'train' : 'today'));
  if (!get().settings.onboarded) openOnboarding(() => renderCurrent());

  // Re-render when the day changes while the app sits open.
  let lastDay = new Date().getDate();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && new Date().getDate() !== lastDay) { lastDay = new Date().getDate(); resetFoodDay(); renderCurrent(); }
  });
  window.addEventListener('wellness:savefail', () => import('./ui.js').then(({ toast }) => toast('Couldn’t save: storage is full. Export a backup in More.')));

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    // Check for a new version on launch and whenever the app comes back to the foreground,
    // and reload once when it takes over so the new code actually runs.
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
  }
}

boot();
