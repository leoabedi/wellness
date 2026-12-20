import { h, uid } from './util.js';
import { icon } from './icons.js';
import { openSheet, toast, confirmSheet, emptyState, seg } from './ui.js';
import { get, mutate } from './store.js';
import { allExercises, exercise, MUSCLES, MUSCLE_LABEL } from './exercises.js';

// ---------- exercise picker ----------
export function openExercisePicker({ title = 'Add exercise', onPick, multi = false }) {
  let q = '';
  let muscle = 'all';
  const picked = new Set();
  const list = h('div');
  const input = h('input', { class: 'input', type: 'search', placeholder: 'Search exercises', autocomplete: 'off', 'aria-label': 'Search exercises' });
  const chips = h('div', { class: 'filter-chips' });
  const groups = ['all', ...MUSCLES, 'cardio'];
  function renderChips() {
    chips.replaceChildren(...groups.map((g) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(muscle === g), text: g === 'all' ? 'All' : MUSCLE_LABEL[g], onClick: () => { muscle = g; renderChips(); render(); } })));
  }
  function render() {
    const items = allExercises().filter((e) => (muscle === 'all' || e.m === muscle) && e.name.toLowerCase().includes(q.toLowerCase()));
    list.replaceChildren(
      items.length ? h('div', { class: 'group' }, items.map((e) => h('button', {
        class: 'row', type: 'button', 'aria-pressed': multi ? String(picked.has(e.id)) : null,
        onClick: () => { if (multi) { picked.has(e.id) ? picked.delete(e.id) : picked.add(e.id); render(); updateFoot(); } else { sheet.close(); onPick([e.id]); } },
      },
      h('div', { class: 'main' }, h('div', { class: 't1', text: e.name }), h('div', { class: 't2', text: (MUSCLE_LABEL[e.m] || '') + (e.type === 'bw' ? ' · bodyweight' : e.type === 'c' ? '' : '') })),
      multi ? h('span', { class: 'end', style: { color: picked.has(e.id) ? 'var(--ink)' : 'var(--rule)' } }, icon('check')) : null)))
        : emptyState('No exercise found', 'Add your own in More → Exercises.'),
    );
  }
  input.addEventListener('input', () => { q = input.value.trim(); render(); });
  const updateFoot = () => multi && sheet.setFoot(h('button', { class: 'btn train block', type: 'button', disabled: picked.size === 0, text: picked.size ? `Add ${picked.size} exercise${picked.size > 1 ? 's' : ''}` : 'Pick exercises', onClick: () => { sheet.close(); onPick([...picked]); } }));
  const sheet = openSheet({ title, full: true, body: h('div', {}, h('div', { class: 'search' }, icon('search', 'sm'), input), chips, list), foot: multi ? h('span') : null });
  renderChips(); render(); updateFoot();
  return sheet;
}

// ---------- routine editor (embeddable) ----------
export function routineEditor(routine, onChange) {
  const r = routine;
  const wrap = h('div');
  function render() {
    wrap.replaceChildren(
      h('label', { class: 'field' }, h('span', { text: 'Name' }),
        h('input', { class: 'input', value: r.name, placeholder: 'e.g. Push A', autocapitalize: 'words', onInput: (e) => { r.name = e.target.value; onChange?.(); } })),
      h('div', { class: 'group' },
        r.items.length ? r.items.map((it, i) => {
          const ex = exercise(it.exId);
          const mini = (key, label, step, min) => h('div', { class: 'mini-step', role: 'group', 'aria-label': label },
            h('button', { type: 'button', 'aria-label': `Fewer ${label}`, onClick: () => { it[key] = Math.max(min, (it[key] || 0) - step); render(); onChange?.(); } }, icon('minus', 'sm')),
            h('span', { text: String(it[key]) }),
            h('button', { type: 'button', 'aria-label': `More ${label}`, onClick: () => { it[key] = (it[key] || 0) + step; render(); onChange?.(); } }, icon('plus', 'sm')));
          return h('div', { class: 'row', style: { flexWrap: 'wrap', paddingTop: '12px', paddingBottom: '12px' } },
            h('div', { class: 'main', style: { flexBasis: '100%' } },
              h('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
                h('div', { class: 't1', style: { flex: 1 }, text: ex.name }),
                h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Move ${ex.name} up`, disabled: i === 0, onClick: () => { [r.items[i - 1], r.items[i]] = [r.items[i], r.items[i - 1]]; render(); onChange?.(); } }, icon('arrowUp', 'sm')),
                h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Move ${ex.name} down`, disabled: i === r.items.length - 1, onClick: () => { [r.items[i + 1], r.items[i]] = [r.items[i], r.items[i + 1]]; render(); onChange?.(); } }, icon('arrowDown', 'sm')),
                h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remove ${ex.name}`, onClick: () => { r.items.splice(i, 1); render(); onChange?.(); } }, icon('trash', 'sm'))),
              h('div', { style: { display: 'flex', gap: '14px', alignItems: 'center', marginTop: '8px', fontSize: '14px', color: 'var(--ink-2)' } },
                h('span', {}, 'Sets '), mini('sets', 'sets', 1, 1),
                ex.type !== 'c' ? [h('span', {}, 'Reps '), mini('reps', 'reps', 1, 1)] : null)));
        }) : h('div', { class: 'empty', text: 'No exercises yet.' }),
        h('button', { class: 'row row-add train', type: 'button', onClick: () => openExercisePicker({ title: 'Add exercises', multi: true, onPick: (ids) => { ids.forEach((id) => r.items.push({ exId: id, sets: 3, reps: exercise(id).type === 'c' ? null : 8 })); render(); onChange?.(); } }) }, icon('plus', 'sm'), 'Add exercises')),
    );
  }
  render();
  return wrap;
}

export function openRoutineSheet(existing, { onSaved } = {}) {
  const r = existing ? JSON.parse(JSON.stringify(existing)) : { id: uid(), name: '', items: [], lastUsed: null };
  const sheet = openSheet({
    title: existing ? 'Edit routine' : 'New routine', full: true,
    body: h('div', {}, routineEditor(r),
      existing ? h('button', { class: 'btn text block', type: 'button', style: { marginTop: '10px' }, text: 'Delete routine', onClick: async () => {
        if (await confirmSheet({ title: 'Delete routine?', message: `"${r.name}" will be removed. Past workouts stay in your history.`, confirm: 'Delete', danger: true })) {
          mutate((s) => { s.routines = s.routines.filter((x) => x.id !== r.id); });
          sheet.close();
          toast('Routine deleted');
        }
      } }) : null),
    foot: (api) => h('button', { class: 'btn train block', type: 'button', text: 'Save routine', onClick: () => {
      if (!r.name.trim()) { toast('Give the routine a name.'); return; }
      if (!r.items.length) { toast('Add at least one exercise.'); return; }
      r.name = r.name.trim();
      mutate((s) => {
        const i = s.routines.findIndex((x) => x.id === r.id);
        if (i >= 0) s.routines[i] = r; else s.routines.push(r);
      });
      api.close();
      toast('Routine saved');
      onSaved?.(r);
    } }),
  });
  return sheet;
}

export function routinesByUse() {
  return [...get().routines].sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0) || a.name.localeCompare(b.name));
}

// ---------- custom exercise ----------
export function openCustomExercise({ onSaved } = {}) {
  const v = { name: '', type: 'w', m: 'chest' };
  const muscleSel = h('select', { class: 'input', 'aria-label': 'Main muscle', onChange: (e) => { v.m = e.target.value; } },
    [...MUSCLES, 'cardio'].map((m) => h('option', { value: m, text: MUSCLE_LABEL[m] })));
  const body = h('div', {},
    h('label', { class: 'field' }, h('span', { text: 'Name' }), h('input', { class: 'input', autocapitalize: 'sentences', onInput: (e) => { v.name = e.target.value; } })),
    h('div', { class: 'field' }, h('span', { text: 'Type' }), seg([{ id: 'w', label: 'Weights' }, { id: 'bw', label: 'Bodyweight' }, { id: 'c', label: 'Cardio' }], v.type, (t) => { v.type = t; if (t === 'c') { v.m = 'cardio'; muscleSel.value = 'cardio'; } }, 'Exercise type')),
    h('label', { class: 'field' }, h('span', { text: 'Main muscle' }), muscleSel));
  openSheet({
    title: 'New exercise', body,
    foot: (api) => h('button', { class: 'btn train block', type: 'button', text: 'Save exercise', onClick: () => {
      if (!v.name.trim()) { toast('Give it a name.'); return; }
      const ex = { id: 'cx-' + uid(), name: v.name.trim(), type: v.type, m: v.type === 'c' ? 'cardio' : v.m, s: [], inc: 5, custom: true };
      mutate((s) => { s.customExercises.push(ex); });
      api.close();
      toast('Exercise added');
      onSaved?.(ex);
    } }),
  });
}
