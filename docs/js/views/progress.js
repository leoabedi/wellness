import { h, fmt, fmt1, dayKey, parseDay, addDays, weekStart, fmtDate } from '../util.js';
import { icon, arrow, dirOf } from '../icons.js';
import { get, mutate } from '../store.js';
import { exercise, MUSCLES, MUSCLE_LABEL } from '../exercises.js';
import { finishedWorkouts, e1rm, setsPerMuscle } from '../training.js';
import { sumDay, calcTargets, SETS_RANGE, SETS_CITE } from '../nutrition.js';
import { lineChart, columnChart, chartCard, dataTable } from '../charts.js';
import { seg, openSheet, stepper, toast, swipeRow } from '../ui.js';

let range = '3m';
let strengthEx = null;
const RANGES = [{ id: '1m', label: '1M', days: 30 }, { id: '3m', label: '3M', days: 90 }, { id: '1y', label: '1Y', days: 365 }, { id: 'all', label: 'All', days: 100000 }];
const css = (v) => `var(${v})`;
const dShort = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function renderProgress(root) {
  const days = RANGES.find((r) => r.id === range).days;
  const since = Date.now() - days * 86400000;
  root.replaceChildren(
    h('div', { class: 'title-row' }, h('h1', { class: 'title', text: 'Progress' })),
    h('div', { class: 'range-row' }, seg(RANGES, range, (v) => { range = v; renderProgress(root); }, 'Time range')),
    weightCard(since),
    strengthCard(since, root),
    volumeCard(since),
    muscleCard(),
    caloriesCard(since));
}

// ---------- body weight ----------
function avg7(weights) {
  // trailing 7-day average at each weigh-in date
  return weights.map((w) => {
    const t = parseDay(w.date).getTime();
    const win = weights.filter((x) => { const tx = parseDay(x.date).getTime(); return tx <= t && tx > t - 7 * 86400000; });
    return { x: t, y: win.reduce((a, x) => a + x.lb, 0) / win.length };
  });
}
function weightCard(since) {
  const ws = [...get().weights].sort((a, b) => a.date.localeCompare(b.date));
  const avg = avg7(ws);
  const inRange = (p) => p.x >= since;
  const raw = ws.map((w) => ({ x: parseDay(w.date).getTime(), y: w.lb })).filter(inRange);
  const av = avg.filter(inRange);
  const logBtn = h('button', { class: 'btn quiet', type: 'button', style: { minHeight: '44px', fontSize: '15px', marginBottom: '8px' }, onClick: openWeighIn }, icon('scale', 'sm'), 'Log weight');
  if (!ws.length) return chartCard({ title: 'Body weight', sub: '7-day average', actions: logBtn, emptyText: 'No weigh-ins yet. Log your weight whenever you like; mornings give the steadiest trend.' });
  const latest = avg[avg.length - 1];
  const weekAgo = avg.filter((p) => p.x <= latest.x - 6 * 86400000).pop();
  const d = weekAgo ? dirOf(latest.y, weekAgo.y, 0.2) : null;
  return chartCard({
    title: 'Body weight',
    sub: d ? [arrow(d, 'sm'), d === 'same' ? 'About the same as a week ago' : `${fmt1(Math.abs(latest.y - weekAgo.y))} lb ${d === 'up' ? 'up' : 'down'} vs a week ago`] : '7-day average',
    fig: h('div', { class: 'fig num' }, fmt1(latest.y), h('small', { text: 'lb' })),
    actions: logBtn,
    chart: lineChart({
      label: 'Body weight over time',
      series: [{ name: 'Weigh-in', color: css('--chart-food'), points: raw, style: 'dots', faint: true }, { name: '7-day avg', color: css('--chart-food'), points: av }],
      fmtX: dShort, fmtY: (v) => `${fmt1(v)} lb`,
    }),
    legend: [h('span', {}, h('i', { class: 'box', style: { background: 'var(--chart-food)', opacity: 0.38, borderRadius: '50%' } }), 'Weigh-ins'), h('span', {}, h('i', { style: { background: 'var(--chart-food)' } }), '7-day average')],
    table: () => dataTable(['Date', 'Weight', '7-day avg'], ws.slice().reverse().slice(0, 60).map((w, i, arr) => { const a = avg.find((p) => p.x === parseDay(w.date).getTime()); return [fmtDate(w.date), `${fmt1(w.lb)} lb`, a ? `${fmt1(a.y)} lb` : '–']; })),
  });
}

export function openWeighIn() {
  const ws = get().weights;
  const last = [...ws].sort((a, b) => a.date.localeCompare(b.date)).pop();
  let val = last?.lb ?? get().profile?.weightLb ?? 160;
  const recent = h('div');
  const renderRecent = () => {
    const list = [...get().weights].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 14);
    recent.replaceChildren(list.length ? [h('div', { class: 'group-h' }, h('h2', { text: 'Recent' })),
      h('div', { class: 'group' }, list.map((w) => swipeRow(h('div', { class: 'row' }, h('div', { class: 'main' }, h('div', { class: 't1', text: fmtDate(w.date) })), h('span', { class: 'end num', text: `${fmt1(w.lb)} lb` })),
        () => { mutate((s) => { s.weights = s.weights.filter((x) => x.date !== w.date); }); renderRecent(); }))) ] : []);
  };
  renderRecent();
  openSheet({
    title: 'Log weight',
    body: h('div', {}, h('p', { class: 'note', style: { marginBottom: '10px' }, text: 'Today’s weight in lb. Logging again today replaces the earlier entry.' }),
      stepper({ value: val, step: 0.2, min: 50, max: 600, decimals: 1, label: 'weight in pounds', onInput: (v) => { val = v; } }),
      recent),
    foot: (api) => h('button', { class: 'btn food block', type: 'button', text: 'Save', onClick: () => {
      if (!(val > 50)) { toast('Enter your weight.'); return; }
      const k = dayKey();
      let retargeted = false;
      mutate((s) => {
        s.weights = s.weights.filter((x) => x.date !== k).concat({ date: k, lb: +val.toFixed(1) });
        if (s.profile) {
          s.profile.weightLb = +val.toFixed(1);
          if (s.targets && !s.targets.custom) { const t = calcTargets(s.profile); s.targets = { kcal: t.kcal, p: t.p, c: t.c, f: t.f, custom: false }; retargeted = true; }
        }
      });
      api.close();
      toast(retargeted ? 'Saved. Targets updated for your new weight.' : 'Weight saved');
    } }),
  });
}

// ---------- strength ----------
function strengthCard(since, root) {
  const ws = finishedWorkouts();
  const counts = {};
  for (const w of ws) for (const e of w.entries) { const ex = exercise(e.exId); if (ex.type === 'w' && e.sets.some((x) => x.done && x.w > 0)) counts[e.exId] = (counts[e.exId] || 0) + 1; }
  const exIds = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  if (!exIds.length) return chartCard({ title: 'Strength', sub: 'Estimated 1-rep max', emptyText: 'Log a few weighted workouts and your strength trend shows up here, with PRs marked.' });
  if (!strengthEx || !exIds.includes(strengthEx)) strengthEx = exIds[0];
  const ex = exercise(strengthEx);
  const pts = [], prs = [], rows = [];
  for (const w of ws) {
    const e = w.entries.find((en) => en.exId === strengthEx);
    if (!e) continue;
    const done = e.sets.filter((x) => x.done && x.w > 0 && x.r > 0);
    if (!done.length) continue;
    const best = done.reduce((a, x) => (e1rm(x.w, x.r) > e1rm(a.w, a.r) ? x : a));
    const p = { x: w.start, y: Math.round(e1rm(best.w, best.r)) };
    rows.push([fmtDate(dayKey(w.start)), `${best.w} × ${best.r}`, `${fmt(p.y)} lb`, done.some((x) => x.pr) ? 'PR' : '']);
    if (w.start < since) continue;
    pts.push(p);
    if (done.some((x) => x.pr)) prs.push({ ...p, color: css('--signal') });
  }
  const latest = pts[pts.length - 1];
  const prevP = pts[pts.length - 2];
  const select = h('select', { class: 'input', style: { minHeight: '44px', marginBottom: '8px' }, 'aria-label': 'Exercise', onChange: (e) => { strengthEx = e.target.value; renderProgress(root); } },
    exIds.map((id) => h('option', { value: id, selected: id === strengthEx, text: exercise(id).name })));
  return chartCard({
    title: 'Strength',
    sub: latest && prevP ? [arrow(dirOf(latest.y, prevP.y, 0.5), 'sm'), 'Estimated 1-rep max vs last session'] : 'Estimated 1-rep max',
    fig: latest ? h('div', { class: 'fig num' }, fmt(latest.y), h('small', { text: 'lb' })) : null,
    actions: select,
    chart: pts.length ? lineChart({ label: `${ex.name} estimated one-rep max`, series: [{ name: 'Est. 1RM', color: css('--chart-train'), points: pts }], markers: prs, fmtX: dShort, fmtY: (v) => `${fmt(v)} lb` }) : h('p', { class: 'empty', text: 'No sessions in this range.' }),
    legend: [h('span', {}, h('i', { style: { background: 'var(--chart-train)' } }), 'Est. 1RM (Epley)'), prs.length ? h('span', {}, h('i', { class: 'box', style: { background: 'var(--signal)', borderRadius: '50%' } }), 'PR') : null],
    table: () => dataTable(['Date', 'Best set', 'Est. 1RM', ''], rows.slice().reverse()),
  });
}

// ---------- weekly volume ----------
function volumeCard(since) {
  const ws = finishedWorkouts();
  const weeks = new Map();
  for (const w of ws) {
    const k = dayKey(weekStart(new Date(w.start)));
    let v = 0;
    for (const e of w.entries) { const ex = exercise(e.exId); if (ex.type === 'w') for (const x of e.sets) if (x.done) v += (x.w || 0) * (x.r || 0); }
    weeks.set(k, (weeks.get(k) || 0) + v);
  }
  if (!weeks.size) return chartCard({ title: 'Weekly volume', sub: 'Weight × reps, weighted lifts', emptyText: 'Your weekly training volume appears after your first workout.' });
  // continuous weeks from first in range to this week
  const thisWeek = dayKey(weekStart());
  const firstKey = [...weeks.keys()].sort()[0];
  let start = dayKey(weekStart(new Date(Math.max(since, parseDay(firstKey).getTime()))));
  const bars = [];
  for (let k = start; k <= thisWeek; k = addDays(k, 7)) bars.push({ x: k, value: weeks.get(k) || 0 });
  const cur = weeks.get(thisWeek) || 0, prev = weeks.get(addDays(thisWeek, -7));
  return chartCard({
    title: 'Weekly volume',
    sub: prev ? [arrow(dirOf(cur, prev, prev * 0.02), 'sm'), 'This week vs last'] : 'Weight × reps, weighted lifts',
    fig: h('div', { class: 'fig num' }, fmt(cur), h('small', { text: 'lb' })),
    chart: columnChart({ label: 'Weekly training volume', bars, color: css('--chart-train'), fmtX: (k) => `Wk of ${fmtDate(k, { month: 'short', day: 'numeric' })}`, fmtY: (v) => `${fmt(v)} lb`, unit: 'volume' }),
    table: () => dataTable(['Week of', 'Volume'], bars.slice().reverse().map((b) => [fmtDate(b.x, { month: 'short', day: 'numeric' }), `${fmt(b.value)} lb`])),
  });
}

// ---------- weekly hard sets per muscle (this week) ----------
function muscleCard() {
  const from = weekStart();
  const to = new Date(from); to.setDate(to.getDate() + 7);
  const counts = setsPerMuscle(from, to);
  const [lo, hi] = SETS_RANGE;
  const scaleMax = 24;
  const pct = (v) => `${(Math.min(v, scaleMax) / scaleMax) * 100}%`;
  const rows = MUSCLES.map((m) => {
    const c = counts[m] || 0;
    const status = c >= lo && c <= hi ? 'in' : c < lo ? 'low' : 'high';
    return h('div', { class: 'muscle-row', role: 'img', 'aria-label': `${MUSCLE_LABEL[m]}: ${fmt1(c)} sets${status === 'low' ? ', below 10' : status === 'in' ? ', in range' : ', above 20'}` },
      h('span', { class: 'm', text: MUSCLE_LABEL[m] }),
      h('div', { class: 'muscle-track' },
        h('div', { class: 'muscle-band', style: { left: pct(lo), width: `calc(${pct(hi)} - ${pct(lo)})` } }),
        c > 0 ? h('div', { class: 'muscle-bar', style: { width: pct(c) } }) : null),
      h('span', { class: 'c' }, fmt1(c), status === 'in' ? icon('check', 'sm') : status === 'low' ? h('span', { class: 'low-tag', text: 'low' }) : null));
  });
  return h('section', { class: 'chart-card', 'aria-label': 'Hard sets per muscle this week' },
    h('div', { class: 'chart-head' }, h('div', {}, h('h2', { text: 'Sets per muscle' }), h('div', { class: 'sub', text: 'This week, Mon–Sun · secondary muscles count half' }))),
    h('div', { style: { display: 'grid', gap: '2px', marginTop: '6px' } }, rows),
    h('div', { class: 'chart-foot' },
      h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'box', style: { background: 'color-mix(in srgb, var(--chart-train) 14%, transparent)', outline: '1.5px dashed var(--ink-3)' } }), `${lo}–${hi} sets: the range linked to most growth`)),
      h('span')),
    h('p', { class: 'note', style: { fontSize: '12px', marginTop: '4px' }, text: SETS_CITE }));
}

// ---------- calories vs goal ----------
function caloriesCard(since) {
  const s = get();
  const goal = s.targets?.kcal;
  const keys = Object.keys(s.foodLog).filter((k) => (s.foodLog[k] || []).length && parseDay(k).getTime() >= since - 86400000).sort();
  if (!keys.length) return chartCard({ title: 'Calories', sub: 'Daily total vs goal', emptyText: 'Log food and each day’s total shows up here against your goal.' });
  let bars;
  const days = RANGES.find((r) => r.id === range).days;
  const weekly = days > 90;
  if (!weekly) {
    bars = [];
    for (let k = keys[0]; k <= dayKey(); k = addDays(k, 1)) bars.push({ x: k, value: sumDay(s.foodLog[k] || []).kcal });
  } else {
    const m = new Map();
    for (const k of keys) { const wk = dayKey(weekStart(parseDay(k))); const a = m.get(wk) || { t: 0, n: 0 }; a.t += sumDay(s.foodLog[k]).kcal; a.n++; m.set(wk, a); }
    bars = [...m.entries()].sort().map(([k, a]) => ({ x: k, value: a.t / a.n }));
  }
  const logged = bars.filter((b) => b.value > 0);
  const avg = logged.reduce((a, b) => a + b.value, 0) / (logged.length || 1);
  const overDays = goal ? logged.filter((b) => b.value > goal).length : 0;
  return chartCard({
    title: 'Calories',
    sub: weekly ? 'Weekly average of logged days vs goal' : `Average ${fmt(avg)} kcal on logged days`,
    fig: goal ? h('div', { class: 'fig num' }, overDays, h('small', { text: weekly ? ' wks over' : ` day${overDays === 1 ? '' : 's'} over` })) : null,
    chart: columnChart({
      label: 'Calories per day against goal', bars, color: css('--chart-food'), overColor: css('--signal'),
      ref: goal ? { y: goal, label: `Goal ${fmt(goal)}` } : null,
      fmtX: (k) => (weekly ? `Wk of ${fmtDate(k, { month: 'short', day: 'numeric' })}` : fmtDate(k)), fmtY: (v) => `${fmt(v)} kcal`, unit: weekly ? 'avg' : 'eaten',
    }),
    legend: [h('span', {}, h('i', { class: 'box', style: { background: 'var(--chart-food)' } }), 'Eaten'), goal ? h('span', {}, h('i', { class: 'box', style: { background: 'var(--signal)' } }), 'Over goal') : null, goal ? h('span', {}, h('i', { class: 'dash' }), 'Goal') : null],
    table: () => dataTable([weekly ? 'Week of' : 'Day', 'Calories', goal ? 'vs goal' : ''], bars.slice().reverse().filter((b) => b.value > 0).map((b) => [fmtDate(b.x), fmt(b.value), goal ? `${b.value > goal ? '+' : ''}${fmt(b.value - goal)}` : ''])),
  });
}
