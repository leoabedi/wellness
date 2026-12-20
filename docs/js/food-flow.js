import { h, uid, dayKey, fmt, fmt1, debounce, num } from './util.js';
import { icon } from './icons.js';
import { openSheet, seg, stepper, toast, emptyState } from './ui.js';
import { get, mutate, getApiKey, setApiKey, requestPersist } from './store.js';
import { MEALS, mealForNow, amountNutrition } from './nutrition.js';
import { searchFoods, foodByBarcode } from './food-api.js';
import { searchBuiltIn } from './foods-db.js';
import { startScan } from './scan.js';
import { prepareImage, analyzePhoto, PhotoError, MODELS, cleanKey, keyProblem, testKey } from './photo.js';

const mealLabel = (id) => MEALS.find((m) => m.id === id)?.label || 'Snacks';

export function logEntry(day, meal, food, mode, qty, n) {
  mutate((s) => {
    (s.foodLog[day] ||= []).push({
      id: uid(), meal, foodId: food.id, name: food.name, brand: food.brand || '', mode, qty,
      kcal: n.kcal, p: n.p, c: n.c, f: n.f, t: Date.now(), food: slimFood(food),
    });
    s.foods.recents = [slimFood(food), ...s.foods.recents.filter((f) => f.id !== food.id)].slice(0, 40);
  });
  requestPersist();
}
const slimFood = (f) => ({ id: f.id, name: f.name, brand: f.brand || '', servingLabel: f.servingLabel || null, servingGrams: f.servingGrams || null, per100: f.per100 || null, perServing: f.perServing || null, source: f.source, code: f.code || null });

export const isFav = (id) => get().foods.favorites.some((f) => f.id === id);
function toggleFav(food) {
  mutate((s) => {
    if (s.foods.favorites.some((f) => f.id === food.id)) s.foods.favorites = s.foods.favorites.filter((f) => f.id !== food.id);
    else s.foods.favorites.unshift(slimFood(food));
  });
}

function foodSub(f) {
  const n = f.perServing ? f.perServing : f.per100;
  const per = f.perServing ? (f.servingLabel || '1 serving') : '100 g';
  return [f.brand, `${fmt(n?.kcal)} kcal · ${per}`].filter(Boolean).join(' · ');
}

function foodRow(f, onPick) {
  return h('button', { class: 'row', type: 'button', onClick: () => onPick(f) },
    h('div', { class: 'main' }, h('div', { class: 't1', text: f.name }), h('div', { class: 't2', text: foodSub(f) })),
    isFav(f.id) ? h('span', { class: 'end', 'aria-label': 'Favorite' }, icon('star', 'sm')) : null,
    h('span', { class: 'chev' }, icon('chev', 'sm')));
}

// ---------- Add food (search / recents / favorites / my foods) ----------
export function openAddFood({ day = dayKey(), meal = mealForNow() } = {}) {
  let tab = 'recent';
  let q = '';
  let ctrl;
  const results = h('div');
  const pick = (f) => openFoodDetail(f, { day, meal, onLogged: () => sheet.close() });

  const input = h('input', { class: 'input', type: 'search', placeholder: 'Search foods', enterkeyhint: 'search', autocomplete: 'off', autocorrect: 'off', 'aria-label': 'Search foods' });
  const tabs = seg([{ id: 'recent', label: 'Recent' }, { id: 'fav', label: 'Favorites' }, { id: 'mine', label: 'My foods' }], tab, (v) => { tab = v; render(); }, 'Food lists');

  function listGroup(items, emptyTitle, emptyText) {
    if (!items.length) return emptyState(emptyTitle, emptyText);
    return h('div', { class: 'group' }, items.map((f) => foodRow(f, pick)));
  }
  function render() {
    if (q.length >= 2) return; // search owns the results area
    const s = get();
    if (tab === 'recent') results.replaceChildren(listGroup(s.foods.recents, 'Nothing logged yet', 'Foods you log show up here for one-tap repeats.'));
    if (tab === 'fav') results.replaceChildren(listGroup(s.foods.favorites, 'No favorites yet', 'Tap the star on any food to keep it here.'));
    if (tab === 'mine') results.replaceChildren(
      h('div', { class: 'group' }, h('button', { class: 'row row-add', type: 'button', onClick: () => openCustomFood({ onSaved: (f) => pick(f) }) }, icon('plus', 'sm'), 'Create a food')),
      s.foods.custom.length ? h('div', { class: 'group' }, s.foods.custom.map((f) => foodRow(f, pick))) : null);
  }
  const section = (title, items) => items.length ? [h('div', { class: 'group-h' }, h('h2', { text: title })), h('div', { class: 'group' }, items.map((f) => foodRow(f, pick)))] : [];
  // Your own and built-in foods answer instantly (and offline); packaged foods load underneath.
  function quickResults() {
    const ql = q.toLowerCase();
    const local = [...get().foods.custom, ...get().foods.favorites, ...get().foods.recents]
      .filter((f, i, a) => a.findIndex((x) => x.id === f.id) === i && f.name.toLowerCase().includes(ql));
    const builtIn = searchBuiltIn(q).filter((f) => !local.some((l) => l.id === f.id));
    return { local, builtIn, nodes: [...section('Your foods', local), ...section('Common foods', builtIn)] };
  }
  const doSearch = debounce(async () => {
    ctrl?.abort();
    if (q.length < 2) { tabsWrap.hidden = false; render(); return; }
    tabsWrap.hidden = true;
    const quick = quickResults();
    const any = quick.local.length + quick.builtIn.length > 0;
    if (!navigator.onLine) {
      results.replaceChildren(...quick.nodes, h('div', { class: 'err', style: { marginTop: '14px' } }, h('b', { text: 'You’re offline' }), h('span', { class: 'note', text: 'Packaged foods need a connection. Your foods and the common foods above still work.' })));
      return;
    }
    ctrl = new AbortController();
    const pending = h('div', { class: 'loading' }, h('div', { class: 'spinner' }), 'Searching packaged foods…');
    results.replaceChildren(...quick.nodes, pending);
    try {
      const found = (await searchFoods(q, ctrl.signal)).filter((f) => !quick.local.some((l) => l.id === f.id));
      const packaged = section('Packaged foods', found);
      if (!any && !found.length) { results.replaceChildren(emptyState('No matches', 'Try fewer words, scan the barcode, or create the food yourself.')); return; }
      pending.replaceWith(...(packaged.length ? packaged : [h('p', { class: 'note', style: { margin: '14px 4px' }, text: 'No packaged foods matched.' })]));
    } catch (e) {
      if (e.name === 'AbortError') return;
      pending.replaceWith(h('div', { class: 'err', style: { marginTop: '14px' } }, h('b', { text: 'Packaged search didn’t work' }), h('span', { class: 'note', text: 'The food database didn’t answer. Try again, scan the barcode, or create the food yourself.' })));
    }
  }, 300);
  input.addEventListener('input', () => { q = input.value.trim(); doSearch(); });

  const tabsWrap = h('div', { style: { margin: '12px 0' } }, tabs);
  const body = h('div', {},
    h('div', { class: 'search' }, icon('search', 'sm'), input),
    h('div', { class: 'btn-row', style: { marginTop: '10px' } },
      h('button', { class: 'btn quiet', type: 'button', onClick: () => openScan({ day, meal, onLogged: () => sheet.close() }) }, icon('barcode', 'sm'), 'Scan'),
      h('button', { class: 'btn quiet', type: 'button', onClick: () => startPhoto({ day, meal, onLogged: () => sheet.close() }) }, icon('camera', 'sm'), 'Photo')),
    tabsWrap, results);
  const sheet = openSheet({ title: `Add to ${mealLabel(meal)}`, body, full: true });
  render();
  return sheet;
}

// ---------- Food detail: amount, macros, meal, favorite, editable values ----------
export function openFoodDetail(food, { day = dayKey(), meal = mealForNow(), entry = null, onLogged } = {}) {
  food = { ...food, per100: food.per100 ? { ...food.per100 } : null, perServing: food.perServing ? { ...food.perServing } : null };
  const canServ = !!(food.perServing || (food.per100 && food.servingGrams));
  const canG = !!food.per100;
  let mode = entry?.mode || (canServ ? 'serv' : 'g');
  let qty = entry?.qty ?? (mode === 'serv' ? 1 : 100);
  let mealSel = entry?.meal || meal;
  let editing = false;

  const grid = h('div', { class: 'macro-grid' });
  const amountWrap = h('div');
  const editWrap = h('div');
  const favBtn = h('button', { class: 'icon-btn', type: 'button' });

  const nutri = () => amountNutrition(food, mode, qty);
  function renderGrid() {
    const n = nutri();
    grid.replaceChildren(
      h('div', {}, h('b', { text: fmt(n.kcal) }), h('span', { text: 'kcal' })),
      h('div', {}, h('b', { text: fmt(n.p) }), h('span', { text: 'protein g' })),
      h('div', {}, h('b', { text: fmt(n.c) }), h('span', { text: 'carbs g' })),
      h('div', {}, h('b', { text: fmt(n.f) }), h('span', { text: 'fat g' })));
  }
  function renderAmount() {
    const modes = [canServ && { id: 'serv', label: 'Servings' }, canG && { id: 'g', label: 'Grams' }].filter(Boolean);
    amountWrap.replaceChildren(
      modes.length > 1 ? seg(modes, mode, (v) => { mode = v; qty = v === 'serv' ? 1 : (food.servingGrams || 100); renderAmount(); renderGrid(); }, 'Amount unit') : null,
      h('div', { style: { marginTop: '10px' } },
        stepper({ value: qty, step: mode === 'serv' ? 0.5 : 10, min: 0, decimals: mode === 'serv' ? 2 : 0, label: mode === 'serv' ? 'servings' : 'grams', onInput: (v) => { qty = v || 0; renderGrid(); } })),
      (() => { const lbl = food.servingLabel && !/^1 serving$/i.test(food.servingLabel) ? food.servingLabel : (food.servingGrams ? `${food.servingGrams} g` : null); const t = mode === 'serv' ? (lbl ? `1 serving = ${lbl}` : null) : 'Weigh it for best accuracy.'; return t ? h('p', { class: 'note', style: { marginTop: '6px' }, text: t }) : null; })());
  }
  function renderFav() {
    favBtn.replaceChildren(icon('star'));
    favBtn.setAttribute('aria-label', isFav(food.id) ? 'Remove from favorites' : 'Add to favorites');
    favBtn.setAttribute('aria-pressed', String(isFav(food.id)));
    favBtn.style.color = isFav(food.id) ? 'var(--ink)' : 'var(--ink-3)';
    favBtn.querySelector('svg').style.fill = isFav(food.id) ? 'currentColor' : 'none';
  }
  favBtn.addEventListener('click', () => { toggleFav(food); renderFav(); });

  function renderEdit() {
    if (!editing) { editWrap.replaceChildren(h('button', { class: 'linkbtn', type: 'button', text: 'Values look wrong? Edit them', onClick: () => { editing = true; renderEdit(); } })); return; }
    const basis = mode === 'serv' && food.perServing ? 'perServing' : 'per100';
    if (!food[basis]) food[basis] = { kcal: 0, p: 0, c: 0, f: 0 };
    const f = (k, label) => h('label', { class: 'field' }, h('span', { text: label }),
      h('input', { class: 'input', inputmode: 'decimal', value: String(+(+food[basis][k]).toFixed(1)), onInput: (e) => { food[basis][k] = num(e.target.value) || 0; if (basis === 'per100' && food.servingGrams) food.perServing = { kcal: food.per100.kcal * food.servingGrams / 100, p: food.per100.p * food.servingGrams / 100, c: food.per100.c * food.servingGrams / 100, f: food.per100.f * food.servingGrams / 100 }; renderGrid(); } }));
    editWrap.replaceChildren(h('p', { class: 'note', style: { margin: '6px 0 10px' }, text: basis === 'perServing' ? 'Values per serving' : 'Values per 100 g' }),
      h('div', { class: 'fields-2' }, f('kcal', 'Calories'), f('p', 'Protein (g)'), f('c', 'Carbs (g)'), f('f', 'Fat (g)')));
  }

  const body = h('div', {},
    h('div', { style: { display: 'flex', alignItems: 'flex-start', gap: '8px' } },
      h('div', { style: { flex: '1', minWidth: 0 } }, food.brand ? h('p', { class: 'note', text: food.brand }) : null),
      favBtn),
    amountWrap, grid,
    h('div', { style: { margin: '6px 0 12px' } }, seg(MEALS, mealSel, (v) => { mealSel = v; }, 'Meal')),
    editWrap,
    food.source === 'off' ? h('p', { class: 'note', style: { marginTop: '10px' }, text: 'From Open Food Facts, a crowd-sourced database. Check the label if something looks off.' })
      : food.source === 'db' ? h('p', { class: 'note', style: { marginTop: '10px' }, text: 'Typical values; home recipes vary. Switch to grams or edit the numbers if yours is different.' }) : null);

  const sheet = openSheet({
    title: food.name, body,
    foot: (api) => h('button', { class: 'btn food block', type: 'button', text: entry ? 'Save' : 'Add', onClick: () => {
      if (!(qty > 0)) { toast('Enter an amount first.'); return; }
      const n = nutri();
      if (entry) {
        mutate((s) => {
          const list = s.foodLog[day] || [];
          const e = list.find((x) => x.id === entry.id);
          if (e) Object.assign(e, { meal: mealSel, mode, qty, kcal: n.kcal, p: n.p, c: n.c, f: n.f, food: slimFood(food) });
        });
        toast('Saved');
      } else {
        logEntry(day, mealSel, food, mode, qty, n);
        toast(`Added to ${mealLabel(mealSel)}`);
      }
      api.close();
      onLogged?.();
    } }),
  });
  renderAmount(); renderGrid(); renderFav(); renderEdit();
  return sheet;
}

// ---------- Custom food ----------
export function openCustomFood({ onSaved } = {}) {
  const v = { name: '', brand: '', servingLabel: '1 serving', servingGrams: null, kcal: null, p: null, c: null, f: null };
  const field = (k, label, attrs = {}) => h('label', { class: 'field' }, h('span', { text: label }),
    h('input', { class: 'input', value: v[k] ?? '', ...attrs, onInput: (e) => { v[k] = attrs.inputmode ? num(e.target.value) : e.target.value; } }));
  const body = h('div', {},
    field('name', 'Name', { placeholder: 'e.g. Dining hall chicken bowl', autocapitalize: 'sentences' }),
    field('brand', 'Brand or place (optional)'),
    h('div', { class: 'fields-2' }, field('servingLabel', 'Serving'), field('servingGrams', 'Serving grams (optional)', { inputmode: 'decimal' })),
    h('p', { class: 'note', style: { margin: '-2px 2px 10px' }, text: 'Nutrition per serving:' }),
    h('div', { class: 'fields-2' }, field('kcal', 'Calories', { inputmode: 'decimal' }), field('p', 'Protein (g)', { inputmode: 'decimal' }), field('c', 'Carbs (g)', { inputmode: 'decimal' }), field('f', 'Fat (g)', { inputmode: 'decimal' })));
  const sheet = openSheet({
    title: 'New food', body,
    foot: (api) => h('button', { class: 'btn food block', type: 'button', text: 'Save food', onClick: () => {
      if (!v.name.trim() || v.kcal == null) { toast('Add at least a name and calories.'); return; }
      const ps = { kcal: v.kcal || 0, p: v.p || 0, c: v.c || 0, f: v.f || 0 };
      const food = { id: 'custom:' + uid(), name: v.name.trim(), brand: v.brand.trim(), servingLabel: v.servingLabel || '1 serving', servingGrams: v.servingGrams || null, perServing: ps, per100: v.servingGrams ? { kcal: ps.kcal * 100 / v.servingGrams, p: ps.p * 100 / v.servingGrams, c: ps.c * 100 / v.servingGrams, f: ps.f * 100 / v.servingGrams } : null, source: 'custom' };
      mutate((s) => { s.foods.custom.unshift(food); });
      api.close();
      onSaved?.(food);
    } }),
  });
  return sheet;
}

// ---------- Barcode scan ----------
export function openScan({ day = dayKey(), meal = mealForNow(), onLogged } = {}) {
  let stop = null;
  let busy = false;
  const video = h('video', { playsinline: true, muted: true, autoplay: true });
  const msg = h('div', { class: 'msg', text: 'Starting camera…' });
  const status = h('div');
  const manual = h('input', { class: 'input', inputmode: 'numeric', placeholder: 'Or type the barcode number', enterkeyhint: 'search', 'aria-label': 'Barcode number' });

  async function lookup(code) {
    if (busy) return;
    busy = true;
    stop?.(); stop = null;
    status.replaceChildren(h('div', { class: 'loading' }, h('div', { class: 'spinner' }), `Looking up ${code}…`));
    try {
      if (!navigator.onLine) throw new Error('offline');
      const food = await foodByBarcode(code);
      if (!food) {
        status.replaceChildren(h('div', { class: 'err' }, h('b', { text: 'Not in the database' }), h('p', { class: 'note', text: `No product found for ${code}. You can create it once and it'll be in My foods from then on.` }),
          h('div', { class: 'btn-row' }, h('button', { class: 'btn quiet', text: 'Scan again', onClick: () => { busy = false; status.replaceChildren(); begin(); } }), h('button', { class: 'btn food', text: 'Create food', onClick: () => openCustomFood({ onSaved: (f) => openFoodDetail(f, { day, meal, onLogged: () => { sheet.close(); onLogged?.(); } }) }) }))));
        return;
      }
      sheet.close();
      openFoodDetail(food, { day, meal, onLogged });
    } catch (e) {
      status.replaceChildren(h('div', { class: 'err' }, h('b', { text: e.message === 'offline' ? 'You’re offline' : 'Lookup failed' }), h('p', { class: 'note', text: 'Barcode lookup needs a connection. Try again, or search by name.' }),
        h('button', { class: 'btn quiet block', style: { marginTop: '10px' }, text: 'Try again', onClick: () => { busy = false; lookup(code); } })));
    }
  }
  async function begin() {
    msg.textContent = 'Starting camera…';
    try {
      stop = await startScan(video, (code) => lookup(code));
      msg.textContent = 'Line the barcode up in the box';
    } catch (e) {
      msg.textContent = '';
      status.replaceChildren(h('div', { class: 'err' }, h('b', { text: 'Camera unavailable' }),
        h('p', { class: 'note', text: e?.name === 'NotAllowedError' ? 'Camera access was denied. Allow it in Settings → Safari → Camera, or type the number below.' : 'The camera couldn’t start here. Type the barcode number below instead.' })));
    }
  }
  manual.addEventListener('keydown', (e) => { if (e.key === 'Enter' && manual.value.trim()) lookup(manual.value.trim()); });

  const sheet = openSheet({
    title: 'Scan barcode',
    body: h('div', {}, h('div', { class: 'scan-box' }, video, h('div', { class: 'aim' }), msg), status, manual),
    onClose: () => { stop?.(); },
  });
  begin();
  return sheet;
}

// ---------- Photo logging ----------
export function startPhoto(opts = {}) {
  if (!getApiKey()) { openApiKeySheet({ then: () => pickPhoto(opts) }); return; }
  pickPhoto(opts);
}
// Camera or camera roll. The file input is clicked inside the tap itself, which iOS requires.
function pickPhoto(opts) {
  const choose = (camera) => {
    const input = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
    if (camera) input.setAttribute('capture', 'environment');
    input.addEventListener('change', () => { const f = input.files?.[0]; input.remove(); if (f) reviewPhoto(f, opts); });
    document.body.append(input);
    input.click();
    sheet.close();
  };
  const option = (ic, label, sub, camera) => h('button', { class: 'row', type: 'button', onClick: () => choose(camera) },
    h('span', { style: { color: 'var(--food)', display: 'flex' } }, icon(ic)),
    h('div', { class: 'main' }, h('div', { class: 't1', text: label }), h('div', { class: 't2', text: sub })),
    h('span', { class: 'chev' }, icon('chev', 'sm')));
  const sheet = openSheet({
    title: 'Log with a photo',
    body: h('div', {},
      h('div', { class: 'group' },
        option('camera', 'Take photo', 'Snap your plate now', true),
        option('image', 'Choose from library', 'Use a photo from your camera roll', false)),
      h('p', { class: 'note', style: { marginTop: '12px' }, text: 'Shoot from above with the whole plate in frame. Claude estimates the portions, and you check them before anything is logged.' })),
  });
}

export function openApiKeySheet({ then } = {}) {
  let key = getApiKey();
  const body = h('div', {},
    h('p', { class: 'note', style: { fontSize: '16px', marginBottom: '12px' }, text: 'Photo logging uses Claude to spot foods and estimate portions. It runs on your own Anthropic API key, which stays on this phone.' }),
    h('label', { class: 'field' }, h('span', { text: 'API key' }),
      h('input', { class: 'input', type: 'password', autocomplete: 'off', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', placeholder: 'sk-ant-…', value: key, onInput: (e) => { key = e.target.value; } })),
    h('div', { class: 'note box' },
      h('b', { text: 'Before you paste a key' }), h('br'),
      '1. Sign in at console.anthropic.com. It’s separate from claude.ai: a Claude Pro plan doesn’t include API use, so add a little credit under Billing (for example $5).', h('br'),
      '2. Go to API keys → Create key, then tap Copy in the window that appears. That’s the only time the full key is shown; the list afterwards shows a shortened preview that won’t work.', h('br'),
      '3. Set a monthly spend limit (for example $10). Anyone with your unlocked phone could find the key, and the limit caps what it can cost.', h('br'),
      `4. Each photo costs a few cents. Pick a model in More → AI photo.`),
    h('p', { class: 'note', text: 'Photos go to Anthropic only when you tap Analyze, and this app doesn’t keep them.' }));
  const errBox = h('div', { class: 'err', hidden: true, role: 'alert', style: { marginTop: '12px' } });
  body.append(errBox);
  const showErr = (msg) => { errBox.replaceChildren(h('b', { text: 'Key not saved' }), h('p', { class: 'note', text: msg })); errBox.hidden = false; errBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  openSheet({
    title: 'Set up photo logging', body,
    foot: (api) => {
      const btn = h('button', { class: 'btn food block', type: 'button', text: 'Check and save key', onClick: async () => {
        const k = cleanKey(key);
        const problem = keyProblem(k);
        if (problem) { showErr(problem); return; }
        errBox.hidden = true;
        btn.disabled = true; btn.textContent = 'Checking with Anthropic…';
        try {
          await testKey(k, get().settings.model);
          setApiKey(k);
          api.close();
          toast('Key works and is saved on this phone');
          then?.();
        } catch (e) {
          showErr(e.message || 'The key couldn’t be checked. Try again.');
        } finally {
          btn.disabled = false; btn.textContent = 'Check and save key';
        }
      } });
      return btn;
    },
  });
}

async function reviewPhoto(file, { day = dayKey(), meal = mealForNow(), onLogged } = {}) {
  let mealSel = meal;
  let items = [];
  let ctrl = new AbortController();
  const list = h('div');
  const totals = h('div', { class: 'macro-grid' });
  const preview = h('img', { alt: 'Your meal photo', style: { width: '100%', maxHeight: '28dvh', objectFit: 'cover', borderRadius: '10px', display: 'block', marginBottom: '12px' } });

  const sheet = openSheet({ title: 'Photo', full: true, body: h('div', {}, preview, list), onClose: () => ctrl.abort() });

  const loading = (text) => list.replaceChildren(h('div', { class: 'loading' }, h('div', { class: 'spinner' }), text));
  loading('Preparing photo…');
  let img;
  try { img = await prepareImage(file); preview.src = img.dataUrl; } catch { list.replaceChildren(h('div', { class: 'err' }, h('b', { text: 'Couldn’t open that photo' }), h('p', { class: 'note', text: 'Try taking it again.' }))); return; }

  async function run() {
    ctrl = new AbortController();
    loading('Claude is looking at your meal… usually 5–20 seconds');
    sheet.setFoot(h('button', { class: 'btn quiet block', text: 'Cancel', onClick: () => sheet.close() }));
    try {
      const res = await analyzePhoto(img.base64, ctrl.signal);
      items = res.items;
      renderReview(res.note);
    } catch (e) {
      if (e.kind === 'aborted') return;
      const retry = h('button', { class: 'btn quiet block', style: { marginTop: '10px' }, text: 'Try again', onClick: run });
      const fix = e.kind === 'auth' || e.kind === 'nokey' || e.kind === 'billing' ? h('button', { class: 'btn quiet block', style: { marginTop: '8px' }, text: 'Update API key', onClick: () => openApiKeySheet({ then: run }) }) : null;
      list.replaceChildren(h('div', { class: 'err' }, h('b', { text: e instanceof PhotoError ? 'Photo analysis didn’t work' : 'Something went wrong' }), h('p', { class: 'note', text: e.message })), retry, fix);
      sheet.setFoot(h('span'));
    }
  }

  function renderTotals() {
    const t = items.reduce((a, i) => ({ kcal: a.kcal + i.perG.kcal * i.grams, p: a.p + i.perG.p * i.grams, c: a.c + i.perG.c * i.grams, f: a.f + i.perG.f * i.grams }), { kcal: 0, p: 0, c: 0, f: 0 });
    totals.replaceChildren(
      h('div', {}, h('b', { text: fmt(t.kcal) }), h('span', { text: 'kcal' })),
      h('div', {}, h('b', { text: fmt(t.p) }), h('span', { text: 'protein g' })),
      h('div', {}, h('b', { text: fmt(t.c) }), h('span', { text: 'carbs g' })),
      h('div', {}, h('b', { text: fmt(t.f) }), h('span', { text: 'fat g' })));
  }

  function renderReview(note) {
    if (!items.length) {
      list.replaceChildren(h('div', { class: 'err' }, h('b', { text: 'No food found' }), h('p', { class: 'note', text: note || 'Claude couldn’t find food in this photo.' })));
      sheet.setFoot(h('button', { class: 'btn quiet block', text: 'Close', onClick: () => sheet.close() }));
      return;
    }
    const rows = items.map((it, idx) => {
      const kcalEl = h('span', { class: 'num' });
      const upd = () => { kcalEl.textContent = `${fmt(it.perG.kcal * it.grams)} kcal · ${fmt(it.perG.p * it.grams)} g protein`; renderTotals(); };
      upd();
      return h('div', { class: 'row', style: { flexWrap: 'wrap', alignItems: 'flex-start', paddingTop: '12px', paddingBottom: '12px' } },
        h('div', { class: 'main' },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px' } },
            h('input', { class: 'input', style: { minHeight: '40px', padding: '6px 10px', fontWeight: '600' }, value: it.name, 'aria-label': 'Food name', onInput: (e) => { it.name = e.target.value; } }),
            h('span', { class: 'conf' + (it.confidence === 'low' ? ' low' : ''), text: it.confidence, title: 'How sure Claude is' })),
          h('div', { class: 't2', style: { marginTop: '6px' } }, kcalEl),
          h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 44px', gap: '8px', marginTop: '8px' } },
            stepper({ value: it.grams, step: 10, min: 0, label: `grams of ${it.name}`, onInput: (v) => { it.grams = v || 0; upd(); } }),
            h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Remove ${it.name}`, onClick: () => { items.splice(idx, 1); renderReview(note); } }, icon('trash', 'sm')))));
    });
    list.replaceChildren(
      h('p', { class: 'note', style: { marginBottom: '8px' }, text: 'Check each food and adjust the grams. Portion estimates from photos can be well off, especially for oils and sauces.' }),
      h('div', { class: 'group' }, rows),
      note ? h('p', { class: 'note box', text: note }) : null,
      totals,
      h('div', { style: { margin: '6px 0 4px' } }, seg(MEALS, mealSel, (v) => { mealSel = v; }, 'Meal')));
    renderTotals();
    sheet.setFoot(h('button', { class: 'btn food block', type: 'button', text: `Log ${items.length} item${items.length > 1 ? 's' : ''}`, onClick: () => {
      for (const it of items) {
        if (!(it.grams > 0)) continue;
        const per100 = { kcal: it.perG.kcal * 100, p: it.perG.p * 100, c: it.perG.c * 100, f: it.perG.f * 100 };
        const food = { id: 'photo:' + uid(), name: it.name.trim() || 'Food', brand: 'Photo estimate', per100, servingGrams: null, perServing: null, source: 'photo' };
        logEntry(day, mealSel, food, 'g', it.grams, amountNutrition(food, 'g', it.grams));
      }
      sheet.close();
      toast(`Logged to ${mealLabel(mealSel)}`);
      onLogged?.();
    } }));
  }
  run();
}

export { MODELS };
