import { h, dayKey, addDays, fmt, relDay } from '../util.js';
import { icon } from '../icons.js';
import { get, mutate } from '../store.js';
import { MEALS, sumDay } from '../nutrition.js';
import { openAddFood, openFoodDetail, openScan, startPhoto, logEntry } from '../food-flow.js';
import { swipeRow, toast } from '../ui.js';

let day = dayKey();
export function resetFoodDay() { day = dayKey(); }

export function renderFood(root) {
  const s = get();
  const entries = s.foodLog[day] || [];
  const tot = sumDay(entries);
  const t = s.targets;
  const isToday = day === dayKey();

  const dayNav = h('div', { style: { display: 'flex', alignItems: 'center', gap: '4px' } },
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Previous day', onClick: () => { day = addDays(day, -1); renderFood(root); } }, icon('chevL')),
    h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Next day', disabled: isToday, style: { opacity: isToday ? 0.3 : 1 }, onClick: () => { if (!isToday) { day = addDays(day, 1); renderFood(root); } } }, icon('chev')));

  const summary = h('section', { class: 'plate food', 'aria-label': 'Day total' },
    h('div', { class: 'plate-head' }, h('h2', { class: 'plate-name', text: relDay(day) }), h('span', { class: 'plate-meta num', text: t ? `Goal ${fmt(t.kcal)}` : '' })),
    h('div', { class: 'plate-big' }, h('span', { class: 'fig num', text: fmt(tot.kcal) }), h('span', { class: 'unit', text: 'kcal eaten' }),
      t && tot.kcal > t.kcal ? h('span', { class: 'tag-pr', text: 'Over goal' }) : null),
    h('div', { class: 'plate-row' },
      h('span', { class: 'num', text: `P ${fmt(tot.p)}${t ? '/' + fmt(t.p) : ''}` }),
      h('span', { class: 'num', text: `C ${fmt(tot.c)}${t ? '/' + fmt(t.c) : ''}` }),
      h('span', { class: 'num', text: `F ${fmt(tot.f)}${t ? '/' + fmt(t.f) : ''} g` })));

  const sections = MEALS.map((m) => {
    const list = entries.filter((e) => e.meal === m.id);
    const mt = sumDay(list);
    return [
      h('div', { class: 'group-h' }, h('h2', { text: m.label }), h('span', { class: 'aside num', text: list.length ? `${fmt(mt.kcal)} kcal · ${fmt(mt.p)} g protein` : '' })),
      h('div', { class: 'group' },
        list.map((e) => swipeRow(
          h('button', { class: 'row', type: 'button', onClick: () => openFoodDetail(e.food || { id: e.foodId, name: e.name, brand: e.brand, per100: null, perServing: { kcal: e.kcal / (e.qty || 1), p: e.p / (e.qty || 1), c: e.c / (e.qty || 1), f: e.f / (e.qty || 1) } }, { day, meal: e.meal, entry: e }) },
            h('div', { class: 'main' },
              h('div', { class: 't1', text: e.name }),
              h('div', { class: 't2 num', text: `${e.mode === 'g' ? fmt(e.qty) + ' g' : +(+e.qty).toFixed(2) + ' serving' + (e.qty === 1 ? '' : 's')}${e.brand ? ' · ' + e.brand : ''}` })),
            h('span', { class: 'end num', text: `${fmt(e.kcal)}` })),
          () => {
            const removed = e;
            mutate((s2) => { s2.foodLog[day] = (s2.foodLog[day] || []).filter((x) => x.id !== e.id); });
            toast(`Removed ${removed.name}`, { label: 'Undo', run: () => mutate((s2) => { (s2.foodLog[day] ||= []).push(removed); }) });
          })),
        h('button', { class: 'row row-add', type: 'button', onClick: () => openAddFood({ day, meal: m.id }) }, icon('plus', 'sm'), `Add to ${m.label.toLowerCase()}`)),
    ];
  });

  root.replaceChildren(
    h('div', { class: 'title-row' }, h('h1', { class: 'title', text: 'Food' }), dayNav),
    summary,
    h('div', { class: 'btn-row', style: { marginTop: '0' } },
      h('button', { class: 'btn quiet', type: 'button', onClick: () => openScan({ day }) }, icon('barcode', 'sm'), 'Scan'),
      h('button', { class: 'btn quiet', type: 'button', onClick: () => startPhoto({ day }) }, icon('camera', 'sm'), 'Photo')),
    ...sections.flat(),
    !isToday && entries.length ? h('button', { class: 'btn quiet block', type: 'button', style: { marginTop: '4px' }, onClick: () => {
      const today = dayKey();
      for (const e of entries) logEntry(today, e.meal, e.food || { id: e.foodId, name: e.name, brand: e.brand, perServing: { kcal: e.kcal, p: e.p, c: e.c, f: e.f } }, e.food ? e.mode : 'serv', e.food ? e.qty : 1, { kcal: e.kcal, p: e.p, c: e.c, f: e.f });
      toast(`Copied ${entries.length} items to today`);
    } }, 'Copy this day to today') : null);
}
