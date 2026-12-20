import { h, fmt, dayKey, daysBetween, num } from '../util.js';
import { icon } from '../icons.js';
import { get, mutate, getApiKey, setApiKey, exportJSON, importJSON } from '../store.js';
import { allExercises, MUSCLE_LABEL, MUSCLES } from '../exercises.js';
import { SOURCES, calcTargets } from '../nutrition.js';
import { openSheet, seg, toast, confirmSheet, emptyState } from '../ui.js';
import { openRoutineSheet, routinesByUse, openCustomExercise } from '../routines.js';
import { goalForm } from './onboarding.js';
import { openWeighIn } from './progress.js';
import { openApiKeySheet, MODELS } from '../food-flow.js';
import { applyTheme, APP_VERSION } from '../app.js';

export function renderMore(root) {
  const s = get();
  const t = s.targets;
  const since = s.settings.lastBackup ? daysBetween(dayKey(new Date(s.settings.lastBackup)), dayKey()) : null;
  const stale = since == null ? (s.workouts.length + Object.keys(s.foodLog).length > 0) : since >= 14;
  const row = (ic, title, sub, onClick, end) => h('button', { class: 'row', type: 'button', onClick },
    h('span', { style: { color: 'var(--ink-2)', display: 'flex' } }, icon(ic)),
    h('div', { class: 'main' }, h('div', { class: 't1', text: title }), sub ? h('div', { class: 't2', text: sub }) : null),
    end || null,
    h('span', { class: 'chev' }, icon('chev', 'sm')));

  root.replaceChildren(
    h('div', { class: 'title-row' }, h('h1', { class: 'title', text: 'More' })),
    h('div', { class: 'group' },
      row('target', 'Goals', t ? `${fmt(t.kcal)} kcal · P ${fmt(t.p)} · C ${fmt(t.c)} · F ${fmt(t.f)} g${t.custom ? ' · edited' : ''}` : 'Not set', openGoals),
      row('train', 'Exercises', `${allExercises().length} in your library`, openExercises),
      row('list', 'Routines', s.routines.length ? `${s.routines.length} routine${s.routines.length > 1 ? 's' : ''}` : 'None yet', openRoutines)),
    h('div', { class: 'group' },
      row('sun', 'Appearance', { auto: 'Matches your iPhone', light: 'Light', dark: 'Dark' }[s.settings.theme], openAppearance),
      row('camera', 'AI photo', getApiKey() ? `${(MODELS.find((m) => m.id === s.settings.model) || MODELS[0]).label} · key saved` : 'Not set up', openAI),
      row('backup', 'Backup', since == null ? 'Never backed up' : since === 0 ? 'Backed up today' : `Last backup ${since} day${since > 1 ? 's' : ''} ago`, openBackup,
        stale ? h('span', { class: 'tag-pr', text: 'Back up' }) : null)),
    h('div', { class: 'group' }, row('info', 'About', 'Your data, sources', openAbout)),
    h('p', { class: 'note', style: { textAlign: 'center', marginTop: '8px' }, text: `Wellness · version ${APP_VERSION} · everything stays on this phone` }));
}

function openGoals() {
  const s = get();
  const t = s.targets ? { ...s.targets } : { kcal: 2500, p: 160, c: 280, f: 75 };
  const field = (k, label) => h('label', { class: 'field' }, h('span', { text: label }), h('input', { class: 'input', inputmode: 'numeric', value: String(t[k]), onInput: (e) => { t[k] = num(e.target.value) ?? t[k]; } }));
  const sheet = openSheet({
    title: 'Goals', full: true,
    body: h('div', {},
      h('div', { class: 'group-h', style: { marginTop: '4px' } }, h('h2', { text: 'Your targets' })),
      h('div', { class: 'fields-2' }, field('kcal', 'Calories'), field('p', 'Protein (g)'), field('c', 'Carbs (g)'), field('f', 'Fat (g)')),
      h('button', { class: 'btn block', type: 'button', text: 'Save these numbers', onClick: () => { mutate((x) => { x.targets = { kcal: t.kcal, p: t.p, c: t.c, f: t.f, custom: true }; }); sheet.close(); toast('Targets saved'); } }),
      h('p', { class: 'note', style: { margin: '8px 2px 0' }, text: 'Edited numbers stay as you set them. Recalculating below goes back to the evidence-based defaults, which then follow your weight.' }),
      h('div', { class: 'group-h' }, h('h2', { text: 'Recalculate' })),
      goalForm({ saveLabel: 'Use calculated targets', onSave: () => { sheet.close(); toast('Targets updated'); } }),
      h('button', { class: 'btn quiet block', type: 'button', style: { marginTop: '10px' }, onClick: () => { sheet.close(); openWeighIn(); } }, icon('scale', 'sm'), 'Update weight')),
  });
}

function openExercises() {
  let q = '';
  const list = h('div');
  const render = () => {
    const ex = allExercises().filter((e) => e.name.toLowerCase().includes(q.toLowerCase()));
    const groups = [...MUSCLES, 'cardio'].map((m) => [m, ex.filter((e) => e.m === m)]).filter(([, a]) => a.length);
    list.replaceChildren(...groups.flatMap(([m, a]) => [
      h('div', { class: 'group-h' }, h('h2', { text: MUSCLE_LABEL[m] })),
      h('div', { class: 'group' }, a.map((e) => h('div', { class: 'row' },
        h('div', { class: 'main' }, h('div', { class: 't1', text: e.name }), h('div', { class: 't2', text: (e.type === 'bw' ? 'Bodyweight' : e.type === 'c' ? 'Cardio' : 'Weights') + (e.custom ? ' · yours' : '') })),
        e.custom ? h('button', { class: 'icon-btn', type: 'button', 'aria-label': `Delete ${e.name}`, onClick: async () => {
          if (await confirmSheet({ title: `Delete ${e.name}?`, message: 'Past workouts keep their sets, shown as “Unknown exercise”.', confirm: 'Delete', danger: true })) { mutate((s) => { s.customExercises = s.customExercises.filter((x) => x.id !== e.id); }); render(); }
        } }, icon('trash', 'sm')) : null)))]));
  };
  const input = h('input', { class: 'input', type: 'search', placeholder: 'Search', 'aria-label': 'Search exercises', onInput: (e) => { q = e.target.value.trim(); render(); } });
  openSheet({ title: 'Exercises', full: true, body: h('div', {}, h('div', { class: 'search' }, icon('search', 'sm'), input),
    h('div', { class: 'group', style: { marginTop: '12px' } }, h('button', { class: 'row row-add train', type: 'button', onClick: () => openCustomExercise({ onSaved: render }) }, icon('plus', 'sm'), 'Add your own exercise')), list) });
  render();
}

function openRoutines() {
  const body = h('div');
  const render = () => {
    const rs = routinesByUse();
    body.replaceChildren(h('div', { class: 'group' },
      rs.length ? rs.map((r) => h('button', { class: 'row', type: 'button', onClick: () => openRoutineSheet(r, { onSaved: render }) },
        h('div', { class: 'main' }, h('div', { class: 't1', text: r.name }), h('div', { class: 't2', text: `${r.items.length} exercises` })), h('span', { class: 'chev' }, icon('chev', 'sm')))) : emptyState('No routines yet', 'Build one to start workouts in a tap.'),
      h('button', { class: 'row row-add train', type: 'button', onClick: () => openRoutineSheet(null, { onSaved: render }) }, icon('plus', 'sm'), 'New routine')));
  };
  render();
  openSheet({ title: 'Routines', full: true, body });
}

function openAppearance() {
  openSheet({
    title: 'Appearance',
    body: h('div', {}, seg([{ id: 'auto', label: 'Auto' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }], get().settings.theme, (v) => { mutate((s) => { s.settings.theme = v; }); applyTheme(); }, 'Theme'),
      h('p', { class: 'note', style: { marginTop: '10px' }, text: 'Auto follows your iPhone’s light and dark setting.' })),
  });
}

function openAI() {
  const s = get();
  const body = h('div', {},
    h('div', { class: 'group-h', style: { marginTop: '4px' } }, h('h2', { text: 'Model' })),
    h('div', { class: 'group' }, MODELS.map((m) => h('button', { class: 'row', type: 'button', 'aria-pressed': String(s.settings.model === m.id), onClick: () => { mutate((x) => { x.settings.model = m.id; }); sheet.close(); openAI(); } },
      h('div', { class: 'main' }, h('div', { class: 't1', text: m.label }), h('div', { class: 't2', text: m.note })),
      s.settings.model === m.id ? h('span', { class: 'end', style: { color: 'var(--ink)' } }, icon('check')) : null))),
    h('p', { class: 'note', style: { margin: '-8px 2px 14px' }, text: 'Costs are rough estimates per photo. Your spend limit in the Anthropic Console is the real cap.' }),
    h('div', { class: 'group-h' }, h('h2', { text: 'API key' })),
    h('div', { class: 'group' },
      h('button', { class: 'row', type: 'button', onClick: () => { sheet.close(); openApiKeySheet({}); } }, h('div', { class: 'main' }, h('div', { class: 't1', text: getApiKey() ? 'Change key' : 'Add key' }), h('div', { class: 't2', text: getApiKey() ? `Saved on this phone · ends …${getApiKey().slice(-4)}` : 'Needed for photo logging' })), h('span', { class: 'chev' }, icon('chev', 'sm'))),
      getApiKey() ? h('button', { class: 'row', type: 'button', onClick: async () => { if (await confirmSheet({ title: 'Remove API key?', message: 'Photo logging will stop working until you add one again.', confirm: 'Remove', danger: true })) { setApiKey(''); sheet.close(); toast('Key removed'); } } }, h('div', { class: 'main' }, h('div', { class: 't1', text: 'Remove key' }))) : null),
    h('p', { class: 'note', text: 'The key never goes into backups. Photos are sent to Anthropic only when you tap Analyze and aren’t kept by this app. If Claude declines a photo, the request is retried on a fallback model automatically.' }));
  const sheet = openSheet({ title: 'AI photo', body });
}

function openBackup() {
  const s = get();
  const fileInput = h('input', { type: 'file', accept: 'application/json,.json', style: { display: 'none' } });
  fileInput.addEventListener('change', async () => {
    const f = fileInput.files?.[0];
    if (!f) return;
    const text = await f.text();
    if (!(await confirmSheet({ title: 'Replace everything?', message: 'Importing replaces all workouts, food logs and settings on this phone with the backup.', confirm: 'Replace', danger: true }))) return;
    try { importJSON(text); toast('Backup restored'); sheet.close(); applyTheme(); }
    catch (e) { toast(e.message || 'That file couldn’t be read.'); }
  });
  const doExport = async () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const name = `wellness-backup-${dayKey()}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: 'Wellness backup' });
      else { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); }
      mutate((x) => { x.settings.lastBackup = Date.now(); });
      sheet.close();
      toast('Backup saved');
    } catch (e) { if (e.name !== 'AbortError') toast('Export didn’t finish.'); }
  };
  const sheet = openSheet({
    title: 'Backup',
    body: h('div', {}, fileInput,
      h('p', { class: 'note', style: { fontSize: '16px', marginBottom: '12px' }, text: 'Your data lives only on this phone. Export a backup to Files or iCloud Drive every couple of weeks; if you lose the phone, that file is your history.' }),
      h('button', { class: 'btn block', type: 'button', onClick: doExport }, icon('backup', 'sm'), 'Export backup'),
      h('button', { class: 'btn quiet block', type: 'button', style: { marginTop: '10px' }, text: 'Restore from a backup', onClick: () => fileInput.click() }),
      h('p', { class: 'note', style: { marginTop: '12px' }, text: s.settings.lastBackup ? `Last backup: ${new Date(s.settings.lastBackup).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` : 'No backup yet.' })),
  });
}

function openAbout() {
  openSheet({
    title: 'About', full: true,
    body: h('div', {},
      h('p', { class: 'note', style: { fontSize: '16px' }, text: 'Wellness keeps your workouts and food logs on this phone only. There’s no account and no server. The only things that leave the phone are food searches and barcode lookups (to Open Food Facts) and meal photos you choose to analyze (to Anthropic, with your own key).' }),
      h('div', { class: 'group-h' }, h('h2', { text: 'How targets are set' })),
      h('p', { class: 'note', text: 'Calories use the Mifflin–St Jeor equation times an activity factor, then −20% for a cut or +7.5% for a lean bulk. Protein is 0.9 g per lb (1.0 on a cut), fat about 25% of calories with a floor of 0.3 g per lb, carbs the rest. Weekly sets per muscle are compared against 10–20 hard sets. Estimated 1-rep max uses the Epley formula.' }),
      h('div', { class: 'group-h' }, h('h2', { text: 'Sources' })),
      h('div', { class: 'group' }, SOURCES.map((x) => h('div', { class: 'row' }, h('div', { class: 'main' }, h('div', { class: 't2', style: { whiteSpace: 'normal', color: 'var(--ink)' }, text: x }))))),
      h('p', { class: 'note', text: 'Food data: Open Food Facts, available under the Open Database License.' })),
  });
}
