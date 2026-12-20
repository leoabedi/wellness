import { h, uid, fmt } from '../util.js';
import { icon } from '../icons.js';
import { get, mutate, requestPersist } from '../store.js';
import { calcTargets, ACTIVITY, GOALS } from '../nutrition.js';
import { seg, toast } from '../ui.js';
import { routineEditor } from '../routines.js';

export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// Goal setup form. Calls onSave(profile, targets) when confirmed.
export function goalForm({ onSave, saveLabel = 'Use these targets' }) {
  const p = { sex: 'm', age: 18, heightIn: 70, weightLb: 165, activity: 'mod', goal: 'maintain', ...(get().profile || {}) };
  const out = h('div');
  const ft = () => Math.floor(p.heightIn / 12), inch = () => Math.round(p.heightIn % 12);
  const numIn = (label, val, set, attrs = {}) => h('label', { class: 'field' }, h('span', { text: label }),
    h('input', { class: 'input', inputmode: 'decimal', value: String(val), ...attrs, onInput: (e) => { const n = parseFloat(e.target.value); if (!isNaN(n)) { set(n); renderTargets(); } } }));
  const targetsWrap = h('div');

  function renderTargets() {
    const valid = p.age >= 13 && p.age <= 99 && p.heightIn >= 48 && p.heightIn <= 90 && p.weightLb >= 70 && p.weightLb <= 500;
    if (!valid) { targetsWrap.replaceChildren(h('p', { class: 'note box', text: 'Fill in your details to see your targets.' })); return; }
    const t = calcTargets(p);
    targetsWrap.replaceChildren(
      h('div', { class: 'target-list' }, t.explain.map((x) => h('div', { class: 'target' },
        h('div', { class: 'tl' }, h('b', { text: x.label }), h('span', { class: 'v' }, fmt(x.value), h('small', { style: { font: '600 13px var(--font-ui)', color: 'var(--ink-2)', marginLeft: '3px' }, text: x.unit }))),
        h('p', { text: x.why }), h('cite', { text: x.cite })))),
      h('p', { class: 'note', style: { margin: '0 2px 12px' }, text: 'Estimates to start from, not prescriptions. If your weight trend over 2–3 weeks doesn’t match the goal, adjust calories by about 100–200 a day. You can edit any number in More → Goals.' }),
      h('button', { class: 'btn block', type: 'button', text: saveLabel, onClick: () => {
        mutate((s) => { s.profile = { ...p }; s.targets = { kcal: t.kcal, p: t.p, c: t.c, f: t.f, custom: false }; });
        onSave?.(p, t);
      } }));
  }

  out.append(
    h('div', { class: 'field' }, h('span', { text: 'Goal' }), seg(GOALS.map((g) => ({ id: g.id, label: g.label })), p.goal, (v) => { p.goal = v; renderTargets(); }, 'Goal')),
    h('div', { class: 'field' }, h('span', { text: 'Sex (for the calorie equation)' }), seg([{ id: 'm', label: 'Male' }, { id: 'f', label: 'Female' }], p.sex, (v) => { p.sex = v; renderTargets(); }, 'Sex')),
    h('div', { class: 'fields-3' },
      numIn('Age', p.age, (v) => { p.age = v; }),
      numIn('Height ft', ft(), (v) => { p.heightIn = v * 12 + inch(); }),
      numIn('in', inch(), (v) => { p.heightIn = ft() * 12 + v; })),
    numIn('Weight (lb)', p.weightLb, (v) => { p.weightLb = v; }),
    h('label', { class: 'field' }, h('span', { text: 'Activity' }),
      h('select', { class: 'input', onChange: (e) => { p.activity = e.target.value; renderTargets(); } },
        ACTIVITY.map((a) => h('option', { value: a.id, selected: a.id === p.activity, text: a.label })))),
    targetsWrap);
  renderTargets();
  return out;
}

export function openOnboarding(onDone) {
  let step = 0;
  const root = h('div', { class: 'onb', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Set up Wellness' });
  const inner = h('div', { class: 'onb-inner' });
  root.append(inner);
  document.body.append(root);
  document.body.style.overflow = 'hidden';
  const steps = isStandalone() ? 2 : 3;
  const routine = { id: uid(), name: '', items: [], lastUsed: null };

  const finish = () => {
    mutate((s) => { s.settings.onboarded = true; });
    requestPersist();
    root.remove();
    document.body.style.overflow = '';
    onDone?.();
  };
  const bar = () => h('div', { class: 'onb-steps', 'aria-label': `Step ${step + 1} of ${steps}` }, Array.from({ length: steps }, (_, i) => h('i', { class: i <= step ? 'on' : '' })));
  const skip = (label = 'Skip for now') => h('button', { class: 'btn text block', type: 'button', text: label, onClick: next });
  function next() { step++; if (step >= steps) finish(); else render(); root.scrollTop = 0; }

  function render() {
    if (step === 0) {
      inner.replaceChildren(bar(),
        h('h1', { text: 'Set your targets' }),
        h('p', { class: 'lede', text: 'Calories and macros built for lifting, each with the reason behind it.' }),
        goalForm({ onSave: () => next(), saveLabel: 'Use these targets' }),
        skip());
    } else if (step === 1) {
      inner.replaceChildren(bar(),
        h('h1', { text: 'Build your first routine' }),
        h('p', { class: 'lede', text: 'Your Push, Pull, Legs, or whatever you run. Each set starts from your last numbers.' }),
        routineEditor(routine),
        h('button', { class: 'btn train block', type: 'button', style: { marginTop: '6px' }, text: 'Save routine', onClick: () => {
          if (!routine.name.trim() || !routine.items.length) { toast('Add a name and at least one exercise, or skip.'); return; }
          routine.name = routine.name.trim();
          mutate((s) => { s.routines.push(routine); });
          next();
        } }),
        skip());
    } else {
      inner.replaceChildren(bar(),
        h('h1', { text: 'Add it to your Home Screen' }),
        h('p', { class: 'lede', text: 'It opens full screen like an app, works offline at the gym, and iPhone keeps its data safe. Sites that aren’t added can have their data cleared.' }),
        h('div', { class: 'install-art' },
          h('img', { class: 'ic-tile', src: 'icons/icon-180.png', alt: '' }),
          h('ol', {}, h('li', {}, 'Tap Share in Safari’s toolbar'), h('li', {}, 'Choose Add to Home Screen'), h('li', {}, 'Open Wellness from your Home Screen'))),
        h('button', { class: 'btn block', type: 'button', text: 'Done', onClick: finish }));
    }
  }
  render();
}
