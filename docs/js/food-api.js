// Open Food Facts (free, no key). Data is crowd-sourced: everything is editable before logging.
const FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity';

function toFood(p) {
  const n = p.nutriments || {};
  let kcal100 = n['energy-kcal_100g'];
  if (kcal100 == null && n.energy_100g != null) kcal100 = n.energy_100g / 4.184;
  const per100 = kcal100 != null ? { kcal: +kcal100 || 0, p: +n.proteins_100g || 0, c: +n.carbohydrates_100g || 0, f: +n.fat_100g || 0 } : null;
  const sg = parseFloat(p.serving_quantity);
  const servingGrams = sg > 0 ? sg : null;
  let perServing = null;
  if (per100 && servingGrams) perServing = { kcal: per100.kcal * servingGrams / 100, p: per100.p * servingGrams / 100, c: per100.c * servingGrams / 100, f: per100.f * servingGrams / 100 };
  else if (n['energy-kcal_serving'] != null) perServing = { kcal: +n['energy-kcal_serving'] || 0, p: +n.proteins_serving || 0, c: +n.carbohydrates_serving || 0, f: +n.fat_serving || 0 };
  const name = (p.product_name_en || p.product_name || '').trim();
  if (!name || (!per100 && !perServing)) return null;
  return {
    id: 'off:' + p.code,
    code: p.code,
    name,
    brand: (p.brands || '').split(',')[0].trim(),
    servingLabel: p.serving_size ? String(p.serving_size).slice(0, 40) : null,
    servingGrams,
    per100,
    perServing,
    source: 'off',
  };
}

async function getJSON(url, signal) {
  const r = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error(`Food database error (${r.status})`);
  return r.json();
}

export async function searchFoods(q, signal) {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&fields=${FIELDS}`;
  const j = await getJSON(url, signal);
  return (j.products || []).map(toFood).filter(Boolean);
}

export async function foodByBarcode(code, signal) {
  const clean = String(code).replace(/\D/g, '');
  if (!clean) return null;
  const j = await getJSON(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${FIELDS}`, signal);
  if (j.status !== 1 || !j.product) return null;
  return toFood({ ...j.product, code: j.product.code || clean });
}
