// Evidence-based targets for lifting. Each number carries a one-line reason and a source.
import { round } from './util.js';

export const ACTIVITY = [
  { id: 'sed', label: 'Mostly sitting, training 3x/week', mult: 1.375 },
  { id: 'mod', label: 'On my feet some, training 3–5x/week', mult: 1.55 },
  { id: 'high', label: 'Active day, training 5–6x/week', mult: 1.725 },
  { id: 'vhigh', label: 'Very active job or two-a-days', mult: 1.9 },
];
export const GOALS = [
  { id: 'cut', label: 'Cut', adj: -0.2 },
  { id: 'maintain', label: 'Maintain', adj: 0 },
  { id: 'bulk', label: 'Lean bulk', adj: 0.075 },
];

export function calcTargets(p) {
  const kg = p.weightLb * 0.45359237;
  const cm = p.heightIn * 2.54;
  const bmr = 10 * kg + 6.25 * cm - 5 * p.age + (p.sex === 'f' ? -161 : 5);
  const act = ACTIVITY.find((a) => a.id === p.activity) || ACTIVITY[1];
  const goal = GOALS.find((g) => g.id === p.goal) || GOALS[1];
  const tdee = bmr * act.mult;
  const kcal = round(tdee * (1 + goal.adj), 10);
  const protPerLb = goal.id === 'cut' ? 1.0 : 0.9;
  const prot = round(p.weightLb * protPerLb, 5);
  const fat = round(Math.max((kcal * 0.25) / 9, p.weightLb * 0.3), 5);
  const carbs = Math.max(0, round((kcal - prot * 4 - fat * 9) / 4, 5));
  const weekly = goal.id === 'cut' ? [0.005, 0.01] : goal.id === 'bulk' ? [0.0025, 0.005] : null;
  const rate = weekly ? weekly.map((x) => (p.weightLb * x).toFixed(1)) : null;

  const explain = [
    {
      key: 'kcal', label: 'Calories', value: kcal, unit: 'kcal',
      why: `Resting needs (Mifflin–St Jeor) × your activity = about ${round(tdee, 10).toLocaleString()} kcal to maintain. ` +
        (goal.id === 'cut' ? `−20% for a cut, aiming to lose ${rate[0]}–${rate[1]} lb a week (0.5–1% of body weight) so you keep muscle.`
          : goal.id === 'bulk' ? `+7.5% for a lean bulk, aiming to gain ${rate[0]}–${rate[1]} lb a week (0.25–0.5%) to limit fat gain.`
            : 'No adjustment: eat at maintenance.'),
      cite: goal.id === 'cut' ? 'Mifflin et al., 1990; Helms, Aragon & Fitschen, 2014' : goal.id === 'bulk' ? 'Mifflin et al., 1990; Iraki et al., 2019' : 'Mifflin et al., 1990',
    },
    {
      key: 'p', label: 'Protein', value: prot, unit: 'g',
      why: goal.id === 'cut'
        ? '1.0 g per lb: higher protein protects muscle while in a deficit.'
        : '0.9 g per lb (about 2 g/kg): above the ~1.6 g/kg point where muscle gains level off.',
      cite: goal.id === 'cut' ? 'Helms, Aragon & Fitschen, 2014; Morton et al., 2018' : 'Morton et al., 2018',
    },
    {
      key: 'f', label: 'Fat', value: fat, unit: 'g',
      why: 'About 25% of calories, never below 0.3 g per lb, to support hormones and health.',
      cite: 'Helms, Aragon & Fitschen, 2014',
    },
    {
      key: 'c', label: 'Carbs', value: carbs, unit: 'g',
      why: 'Whatever calories are left: carbs fuel hard training volume.',
      cite: 'Iraki et al., 2019',
    },
  ];
  return { kcal, p: prot, c: carbs, f: fat, tdee: round(tdee, 10), explain };
}

export const SETS_RANGE = [10, 20];
export const SETS_CITE = 'Schoenfeld, Ogborn & Krieger, 2017';

export const SOURCES = [
  'Mifflin MD et al. (1990). A new predictive equation for resting energy expenditure. Am J Clin Nutr.',
  'Helms ER, Aragon AA, Fitschen PJ (2014). Evidence-based recommendations for natural bodybuilding contest preparation. J Int Soc Sports Nutr.',
  'Morton RW et al. (2018). A systematic review, meta-analysis and meta-regression of protein supplementation on resistance training gains. Br J Sports Med.',
  'Iraki J et al. (2019). Nutrition recommendations for bodybuilders in the off-season. Sports.',
  'Schoenfeld BJ, Ogborn D, Krieger JW (2017). Dose-response relationship between weekly resistance training volume and muscle mass. J Sports Sci.',
];

// Nutrient math for a logged amount of a food.
export function amountNutrition(food, mode, qty) {
  const z = { kcal: 0, p: 0, c: 0, f: 0 };
  if (!food || !(qty > 0)) return z;
  if (mode === 'g' && food.per100) {
    const k = qty / 100;
    return { kcal: food.per100.kcal * k, p: food.per100.p * k, c: food.per100.c * k, f: food.per100.f * k };
  }
  const ps = food.perServing || (food.per100 && food.servingGrams ? scale(food.per100, food.servingGrams / 100) : null);
  if (ps) return scale(ps, qty);
  if (food.per100) return scale(food.per100, qty); // fallback: treat "serving" as 100 g
  return z;
}
export const scale = (n, k) => ({ kcal: (n.kcal || 0) * k, p: (n.p || 0) * k, c: (n.c || 0) * k, f: (n.f || 0) * k });

export function sumDay(entries) {
  return entries.reduce((a, e) => ({ kcal: a.kcal + (e.kcal || 0), p: a.p + (e.p || 0), c: a.c + (e.c || 0), f: a.f + (e.f || 0) }), { kcal: 0, p: 0, c: 0, f: 0 });
}

export const MEALS = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snacks', label: 'Snacks' },
];
export function mealForNow(d = new Date()) {
  const hr = d.getHours();
  if (hr < 10.5) return 'breakfast';
  if (hr < 15) return 'lunch';
  if (hr < 21) return 'dinner';
  return 'snacks';
}
