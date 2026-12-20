// Open Food Facts (free, no key). Data is crowd-sourced: everything is editable before logging.
const FIELDS = 'code,product_name,product_name_en,lang,brands,nutriments,serving_size,serving_quantity';

// Names in other scripts or with letters English doesn't use (æ, ł, ė…) are left out of search results.
const ENGLISHY = /^[A-Za-z0-9\s.,'’&%()\/+\-:!éèêàâçñüöï®™–—]+$/;
const brandOf = (b) => (Array.isArray(b) ? b[0] || '' : String(b || '').split(',')[0]).replace(/^[a-z]{2}:/, '').trim();

// Serving text is free-form and often not English ("Une tranche 50 g", "3 ONZ"): tidy it, or fall back to grams.
const FOREIGN_SERVING = /\b(une?|tranches?|pi[eè]ces?|parts?|pour|st[uü]ck|scheiben?|porci[oó]n|rebanadas?|fett[ae]|porzione|pezzo|cucchiai[oa]?|cuill[eè]re|portie|stuk)\b/i;
function cleanServing(s, grams) {
  if (!s) return null;
  const t = String(s).replace(/\bONZ\b/gi, 'oz').replace(/\s+/g, ' ').trim().slice(0, 40);
  if (ENGLISHY.test(t) && !FOREIGN_SERVING.test(t)) return t;
  return grams ? `${grams} g` : null;
}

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
  const name = (p.product_name_en || p.product_name || '').trim().replace(/\s+/g, ' ');
  if (!name || (!per100 && !perServing)) return null;
  return {
    id: 'off:' + p.code,
    code: p.code,
    name,
    brand: ENGLISHY.test(brandOf(p.brands)) ? brandOf(p.brands) : '',
    servingLabel: cleanServing(p.serving_size, servingGrams),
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

const isEnglish = (p) => {
  const name = (p.product_name_en || (p.lang === 'en' ? p.product_name : '') || '').trim();
  return name.length > 1 && ENGLISHY.test(name);
};

// English-language search (search.openfoodfacts.org); falls back to the classic endpoint if it's down.
export async function searchFoods(q, signal) {
  let list;
  try {
    const j = await getJSON(`https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&langs=en&page_size=40&fields=${FIELDS}`, signal);
    list = j.hits || [];
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    const j = await getJSON(`https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=40&lc=en&fields=${FIELDS}`, signal);
    list = j.products || [];
  }
  const seen = new Set();
  return list.filter(isEnglish).map((p) => toFood({ ...p, product_name_en: p.product_name_en || p.product_name }))
    .filter((f) => f && !seen.has(f.name.toLowerCase() + '|' + f.brand.toLowerCase()) && seen.add(f.name.toLowerCase() + '|' + f.brand.toLowerCase()))
    .slice(0, 25);
}

export async function foodByBarcode(code, signal) {
  const clean = String(code).replace(/\D/g, '');
  if (!clean) return null;
  const j = await getJSON(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${FIELDS}`, signal);
  if (j.status !== 1 || !j.product) return null;
  return toFood({ ...j.product, code: j.product.code || clean });
}
