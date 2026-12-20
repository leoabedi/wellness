import { h } from './util.js';
import { icon } from './icons.js';

// ---------- bottom sheet ----------
// openSheet({ title, body: Node | (api) => Node, foot?, full?, onClose? }) -> api { close, setBody, el }
const stack = [];
export function openSheet({ title, body, foot, full = false, onClose, label }) {
  const scrim = h('div', { class: 'scrim' });
  const bodyEl = h('div', { class: 'sheet-body' });
  // The footer always exists so setFoot() works on sheets opened without one; it hides while empty.
  const footEl = h('div', { class: 'sheet-foot', hidden: !foot });
  const closeBtn = h('button', { class: 'x', 'aria-label': 'Close', onClick: () => api.close() }, icon('x', 'sm'));
  const titleEl = h('h2', { text: title || '' });
  const head = h('div', { class: 'sheet-head' }, titleEl, closeBtn);
  const grab = h('div', { class: 'sheet-grab', 'aria-hidden': 'true' });
  const sheet = h('div', { class: 'sheet' + (full ? ' full' : ''), tabindex: '-1', role: 'dialog', 'aria-modal': 'true', 'aria-label': label || title || 'Sheet' }, grab, head, bodyEl, footEl);
  const prevFocus = document.activeElement;
  let closed = false;

  const api = {
    el: sheet,
    body: bodyEl,
    setTitle(t) { titleEl.textContent = t; },
    setBody(n) { bodyEl.replaceChildren(typeof n === 'function' ? n(api) : n); },
    setFoot(n) {
      footEl.replaceChildren(n || '');
      footEl.hidden = !n || (!n.childNodes?.length && !n.textContent);
    },
    close(result) {
      if (closed) return;
      closed = true;
      sheet.classList.remove('on');
      scrim.classList.remove('on');
      const done = () => { scrim.remove(); sheet.remove(); };
      sheet.addEventListener('transitionend', done, { once: true });
      setTimeout(done, 500);
      stack.splice(stack.indexOf(api), 1);
      if (!stack.length) document.body.style.overflow = '';
      prevFocus?.focus?.({ preventScroll: true });
      onClose?.(result);
    },
  };
  scrim.addEventListener('click', () => api.close());
  api.setBody(body);
  if (foot) footEl.replaceChildren(typeof foot === 'function' ? foot(api) : foot);

  document.body.append(scrim, sheet);
  document.body.style.overflow = 'hidden';
  stack.push(api);
  requestAnimationFrame(() => requestAnimationFrame(() => { scrim.classList.add('on'); sheet.classList.add('on'); }));
  setTimeout(() => sheet.focus({ preventScroll: true }), 60);
  dragToDismiss(sheet, [grab, head], () => api.close());
  return api;
}
export const topSheet = () => stack[stack.length - 1];
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && stack.length) topSheet().close(); });

function dragToDismiss(sheet, handles, onDismiss) {
  let y0 = 0, t0 = 0, dy = 0, active = false, id = null;
  const down = (e) => {
    if (e.target.closest('button, input, select, a')) return;
    active = true; id = e.pointerId; y0 = e.clientY; t0 = performance.now(); dy = 0;
    sheet.classList.add('dragging');
    e.currentTarget.setPointerCapture(id);
  };
  const move = (e) => {
    if (!active || e.pointerId !== id) return;
    dy = e.clientY - y0;
    // 1:1 downward, rubber-band upward
    const y = dy > 0 ? dy : -Math.sqrt(-dy) * 2;
    sheet.style.transform = `translateY(${y}px)`;
  };
  const up = (e) => {
    if (!active || e.pointerId !== id) return;
    active = false;
    sheet.classList.remove('dragging');
    const v = dy / Math.max(1, performance.now() - t0); // px/ms
    sheet.style.transform = '';
    if (dy > sheet.offsetHeight * 0.3 || (dy > 24 && v > 0.5)) onDismiss();
  };
  for (const el of handles) {
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
}

// ---------- toast ----------
let toastEl, toastTimer;
export function toast(msg, action) {
  if (!toastEl) { toastEl = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(toastEl); }
  toastEl.replaceChildren(h('span', { text: msg }), action ? h('button', { text: action.label, onClick: () => { action.run(); hide(); } }) : null);
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  const hide = () => toastEl.classList.remove('on');
  toastTimer = setTimeout(hide, action ? 5000 : 2600);
}

// ---------- confirm ----------
export function confirmSheet({ title, message, confirm = 'Confirm', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    const s = openSheet({
      title,
      body: h('p', { class: 'note', text: message, style: { fontSize: '16px', marginBottom: '4px' } }),
      foot: h('div', { class: 'btn-row', style: { marginTop: 0 } },
        h('button', { class: 'btn quiet', text: 'Cancel', onClick: () => s.close() }),
        h('button', { class: 'btn' + (danger ? '' : ' food'), text: confirm, onClick: () => { answered = true; s.close(); resolve(true); } })),
      onClose: () => { if (!answered) resolve(false); },
    });
  });
}

// ---------- segmented control ----------
export function seg(options, value, onChange, label) {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': label || '' });
  const render = (v) => {
    wrap.replaceChildren(...options.map((o) => h('button', {
      type: 'button', 'aria-pressed': String(o.id === v), text: o.label,
      onClick: () => { if (o.id !== v) { render(o.id); onChange(o.id); } },
    })));
  };
  render(value);
  return wrap;
}

// ---------- stepper (− value +). The value is a real input so a tap opens the keypad. ----------
export function stepper({ value, step = 1, min = -Infinity, max = Infinity, decimals = 0, placeholder = '–', label, onInput }) {
  const fmtV = (v) => (v == null ? '' : String(+v.toFixed(decimals)));
  const input = h('input', { type: 'text', inputmode: decimals ? 'decimal' : 'numeric', enterkeyhint: 'done', 'aria-label': label, placeholder, value: fmtV(value), autocomplete: 'off' });
  const set = (v) => {
    const n = v == null ? null : Math.min(max, Math.max(min, +v.toFixed(decimals)));
    input.value = fmtV(n);
    onInput(n);
  };
  input.addEventListener('focus', () => input.select());
  input.addEventListener('change', () => {
    const n = parseFloat(input.value.replace(',', '.'));
    set(isNaN(n) ? null : n);
  });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') input.blur(); });
  const cur = () => { const n = parseFloat(input.value.replace(',', '.')); return isNaN(n) ? 0 : n; };
  return h('div', { class: 'stepper' },
    h('button', { type: 'button', 'aria-label': `Decrease ${label}`, onClick: () => set(cur() - step) }, icon('minus', 'sm')),
    input,
    h('button', { type: 'button', 'aria-label': `Increase ${label}`, onClick: () => set(cur() + step) }, icon('plus', 'sm')));
}

// ---------- swipe row (swipe left to reveal Delete) ----------
export function swipeRow(rowEl, onDelete, label = 'Delete') {
  const wrap = h('div', { class: 'swipe' });
  const del = h('button', { class: 'swipe-del', type: 'button', text: label, tabindex: '-1', onClick: () => onDelete() });
  wrap.append(del, rowEl);
  const W = 96;
  let x0 = 0, y0 = 0, dx = 0, base = 0, mode = null, id = null;
  const setX = (x) => { rowEl.style.transform = x ? `translateX(${x}px)` : ''; };
  rowEl.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    id = e.pointerId; x0 = e.clientX; y0 = e.clientY; mode = null; dx = 0;
    base = rowEl._open ? -W : 0;
    rowEl.classList.remove('anim');
  });
  rowEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const mx = e.clientX - x0, my = e.clientY - y0;
    if (!mode) {
      if (Math.abs(mx) > 8 && Math.abs(mx) > Math.abs(my)) { mode = 'x'; rowEl.setPointerCapture(id); }
      else if (Math.abs(my) > 8) { mode = 'y'; }
    }
    if (mode === 'x') {
      wrap.classList.add('reveal');
      dx = mx;
      let x = base + dx;
      if (x > 0) x = Math.sqrt(x) * 2; // resist rightward
      if (x < -W) x = -W - Math.sqrt(-W - x) * 3;
      setX(x);
    }
  });
  const end = (e) => {
    if (e.pointerId !== id) return;
    id = null;
    if (mode !== 'x') return;
    rowEl.classList.add('anim');
    const x = base + dx;
    const open = x < -W / 2;
    rowEl._open = open;
    setX(open ? -W : 0);
    if (!open) setTimeout(() => { if (!rowEl._open) wrap.classList.remove('reveal'); }, 280);
    del.tabIndex = open ? 0 : -1;
    rowEl._swiped = true;
    setTimeout(() => { rowEl._swiped = false; }, 50);
  };
  rowEl.addEventListener('pointerup', end);
  rowEl.addEventListener('pointercancel', end);
  // a click right after a swipe should not activate the row
  rowEl.addEventListener('click', (e) => {
    if (rowEl._swiped) { e.stopImmediatePropagation(); e.preventDefault(); }
    else if (rowEl._open) { e.stopImmediatePropagation(); rowEl.classList.add('anim'); setX(0); rowEl._open = false; setTimeout(() => wrap.classList.remove('reveal'), 280); }
  }, true);
  return wrap;
}

export function emptyState(title, text) {
  return h('div', { class: 'empty' }, h('strong', { text: title }), text);
}
