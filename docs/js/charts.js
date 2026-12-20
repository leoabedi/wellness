// Inline SVG charts. Specs from the dataviz skill: 2px lines, >=8px dots with a 2px surface
// ring, bars <=24px with a 4px rounded data end, hairline solid grid, dashed reference line
// in the secondary text colour, one axis, crosshair + tooltip, and a table view.
import { h, s, fmt } from './util.js';

const W = 340, PAD = { l: 38, r: 10, t: 12, b: 22 };

export function niceTicks(min, max, count = 4) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((st) => span / st <= count) || 10 * mag;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(6));
  return { lo, hi, ticks };
}

const fmtTick = (v) => (Math.abs(v) >= 10000 ? `${+(v / 1000).toFixed(1)}K` : fmt(v));

function frame(H, yLo, yHi, ticks, xLo, xHi) {
  const iw = W - PAD.l - PAD.r, ih = H - PAD.t - PAD.b;
  const x = (v) => PAD.l + (xHi === xLo ? iw / 2 : ((v - xLo) / (xHi - xLo)) * iw);
  const y = (v) => PAD.t + ih - ((v - yLo) / (yHi - yLo || 1)) * ih;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' });
  const grid = s('g');
  for (const t of ticks) {
    grid.append(s('line', { class: 'grid', x1: PAD.l, x2: W - PAD.r, y1: y(t), y2: y(t) }));
    grid.append(s('text', { x: PAD.l - 6, y: y(t) + 4, 'text-anchor': 'end' }, fmtTick(t)));
  }
  svg.append(grid);
  return { svg, x, y, iw, ih };
}

function xLabels(svg, x, H, pts, fmtX) {
  if (!pts.length) return;
  const first = pts[0], last = pts[pts.length - 1];
  const g = s('g');
  g.append(s('text', { x: x(first), y: H - 5, 'text-anchor': 'start' }, fmtX(first)));
  if (last !== first) g.append(s('text', { x: x(last), y: H - 5, 'text-anchor': 'end' }, fmtX(last)));
  svg.append(g);
}

// Crosshair + tooltip. stops: [{ px, title, rows: [{ key: 'line'|'box', color, label, value }] }]
function hover(wrap, svg, H, stops) {
  if (!stops.length) return;
  const tip = h('div', { class: 'tip', 'aria-hidden': 'true' });
  const xh = s('line', { class: 'xh', y1: PAD.t, y2: H - PAD.b, opacity: 0 });
  svg.append(xh);
  wrap.append(tip);
  const show = (st) => {
    xh.setAttribute('x1', st.px); xh.setAttribute('x2', st.px); xh.setAttribute('opacity', 1);
    tip.replaceChildren(h('div', { style: { opacity: 0.75, fontSize: '12px' }, text: st.title }),
      ...st.rows.map((r) => h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
        h('i', { style: { display: 'inline-block', width: r.key === 'box' ? '9px' : '12px', height: r.key === 'box' ? '9px' : '3px', borderRadius: '2px', background: r.color } }),
        h('b', { text: r.value }), h('span', { style: { opacity: 0.75 }, text: r.label }))));
    tip.classList.add('on');
    const rect = svg.getBoundingClientRect();
    const scale = rect.width / W;
    const left = st.px * scale;
    const tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(rect.width - tw, left - tw / 2)) + 'px';
    tip.style.top = '-8px';
    tip.style.transform = 'translateY(-100%)';
  };
  const hide = () => { tip.classList.remove('on'); xh.setAttribute('opacity', 0); };
  const nearest = (clientX) => {
    const rect = svg.getBoundingClientRect();
    const vx = ((clientX - rect.left) / rect.width) * W;
    let best = stops[0];
    for (const st of stops) if (Math.abs(st.px - vx) < Math.abs(best.px - vx)) best = st;
    return best;
  };
  svg.addEventListener('pointermove', (e) => show(nearest(e.clientX)));
  svg.addEventListener('pointerdown', (e) => show(nearest(e.clientX)));
  svg.addEventListener('pointerleave', hide);
  svg.addEventListener('pointercancel', hide);
  // keyboard: step through stops
  let ki = stops.length - 1;
  svg.setAttribute('tabindex', '0');
  svg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') ki = Math.max(0, ki - 1);
    else if (e.key === 'ArrowRight') ki = Math.min(stops.length - 1, ki + 1);
    else return;
    e.preventDefault();
    show(stops[ki]);
  });
  svg.addEventListener('blur', hide);
}

// Line chart. series: [{ name, color, points: [{x, y}], style: 'line'|'dots', faint }]
// markers: [{ x, y, color, label }] drawn as ringed dots. ref: { y, label }
export function lineChart({ series, markers = [], ref, height = 170, fmtX, fmtY = fmt, label, yPad = 0.08 }) {
  const all = series.flatMap((sr) => sr.points);
  const wrap = h('div', { class: 'chart' });
  if (!all.length) return wrap;
  const xs = all.map((p) => p.x), ys = all.map((p) => p.y).concat(ref ? [ref.y] : []);
  let yMin = Math.min(...ys), yMax = Math.max(...ys);
  const padY = (yMax - yMin) * yPad || Math.max(1, yMax * 0.02);
  const { lo, hi, ticks } = niceTicks(yMin - padY, yMax + padY);
  const xLo = Math.min(...xs), xHi = Math.max(...xs);
  const { svg, x, y } = frame(height, lo, hi, ticks, xLo, xHi);
  svg.setAttribute('aria-label', label || 'Chart');
  if (ref) refLine(svg, y(ref.y), ref.label);
  for (const sr of series) {
    if (sr.style === 'dots') {
      for (const p of sr.points) svg.append(s('circle', { cx: x(p.x), cy: y(p.y), r: 3.5, fill: sr.color, 'fill-opacity': sr.faint ? 0.38 : 1 }));
    } else if (sr.points.length) {
      const d = sr.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.x).toFixed(1)},${y(p.y).toFixed(1)}`).join('');
      svg.append(s('path', { d, fill: 'none', stroke: sr.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      const lp = sr.points[sr.points.length - 1];
      svg.append(s('circle', { cx: x(lp.x), cy: y(lp.y), r: 4.5, fill: sr.color, stroke: 'var(--surface)', 'stroke-width': 2 }));
    }
  }
  for (const m of markers) svg.append(s('circle', { cx: x(m.x), cy: y(m.y), r: 5, fill: m.color, stroke: 'var(--surface)', 'stroke-width': 2 }));
  xLabels(svg, x, height, [xLo, xHi], fmtX);
  wrap.append(svg);
  // hover stops = union of x values
  const xsU = [...new Set(xs)].sort((a, b) => a - b);
  const stops = xsU.map((xv) => ({
    px: x(xv), title: fmtX(xv),
    rows: series.map((sr) => { const p = sr.points.find((q) => q.x === xv); return p ? { key: 'line', color: sr.color, label: sr.name, value: fmtY(p.y) } : null; }).filter(Boolean),
  }));
  hover(wrap, svg, height, stops);
  return wrap;
}

// Column chart. bars: [{ x (label key), value, over? (portion above ref drawn in overColor) }]
export function columnChart({ bars, color, overColor, ref, height = 170, fmtX, fmtY = fmt, label, unit = '' }) {
  const wrap = h('div', { class: 'chart' });
  if (!bars.length) return wrap;
  const max = Math.max(...bars.map((b) => b.value), ref ? ref.y : 0);
  const { lo, hi, ticks } = niceTicks(0, max * 1.05);
  const n = bars.length;
  const iw = W - PAD.l - PAD.r;
  const band = iw / n;
  const bw = Math.max(2, Math.min(24, band * 0.62));
  const { svg, y } = frame(height, lo, hi, ticks, 0, 1);
  svg.setAttribute('aria-label', label || 'Chart');
  const cx = (i) => PAD.l + band * i + band / 2;
  const base = y(0);
  const g = s('g');
  bars.forEach((b, i) => {
    if (!(b.value > 0)) return;
    const x0 = cx(i) - bw / 2;
    const r = Math.min(4, bw / 2);
    if (ref && overColor && b.value > ref.y) {
      const yRef = y(ref.y), yTop = y(b.value);
      g.append(s('rect', { x: x0, y: yRef, width: bw, height: base - yRef, fill: color }));
      if (yRef - yTop > 3) g.append(colPath(x0, yTop, bw, yRef - 2 - yTop, r, overColor));
    } else {
      g.append(colPath(x0, y(b.value), bw, base - y(b.value), r, color));
    }
  });
  svg.append(g);
  if (ref) refLine(svg, y(ref.y), ref.label);
  xLabels(svg, (i) => cx(i), height, [0, n - 1], (i) => fmtX(bars[i].x));
  wrap.append(svg);
  hover(wrap, svg, height, bars.map((b, i) => ({ px: cx(i), title: fmtX(b.x), rows: [{ key: 'box', color, label: unit, value: fmtY(b.value) }] })));
  return wrap;
}

function colPath(x, yTop, w, hgt, r, fill) {
  if (hgt <= 0) return s('g');
  r = Math.min(r, hgt);
  const d = `M${x},${yTop + hgt}V${yTop + r}Q${x},${yTop} ${x + r},${yTop}H${x + w - r}Q${x + w},${yTop} ${x + w},${yTop + r}V${yTop + hgt}Z`;
  return s('path', { d, fill });
}

function refLine(svg, yy, text) {
  svg.append(s('line', { x1: PAD.l, x2: W - PAD.r, y1: yy, y2: yy, stroke: 'var(--ink-2)', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }));
  if (text) svg.append(s('text', { class: 'ref-label', x: W - PAD.r, y: yy - 5, 'text-anchor': 'end' }, text));
}

// Data table view (accessibility / exact numbers)
export function dataTable(cols, rows) {
  return h('table', { class: 'dtable' },
    h('thead', {}, h('tr', {}, cols.map((c) => h('th', { scope: 'col', text: c })))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((v) => h('td', { text: v }))))));
}

// A chart card with a "Show as table" toggle.
export function chartCard({ title, sub, fig, chart, table, legend, actions, emptyText }) {
  let showTable = false;
  const body = h('div');
  const toggle = table ? h('button', { class: 'linkbtn', type: 'button' }) : null;
  const render = () => {
    body.replaceChildren(showTable ? table() : chart);
    if (toggle) toggle.textContent = showTable ? 'Show chart' : 'Show as table';
  };
  toggle?.addEventListener('click', () => { showTable = !showTable; render(); });
  const card = h('section', { class: 'chart-card', 'aria-label': title },
    h('div', { class: 'chart-head' },
      h('div', {}, h('h2', { text: title }), sub ? h('div', { class: 'sub' }, sub) : null),
      fig || null),
    actions || null,
    emptyText ? h('p', { class: 'empty', style: { padding: '18px 6px' }, text: emptyText }) : body,
    emptyText ? null : h('div', { class: 'chart-foot' }, legend ? h('div', { class: 'legend' }, legend) : h('span'), toggle));
  if (!emptyText) render();
  return card;
}
