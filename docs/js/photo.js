// Food photo -> Claude vision -> structured list of foods with gram estimates.
// Uses the user's own API key stored on this device; the photo is sent only when they tap Analyze
// and is never stored by the app.
import { getApiKey, get } from './store.js';

let AnthropicCtor;
async function client(apiKey = getApiKey()) {
  if (!AnthropicCtor) ({ Anthropic: AnthropicCtor } = await import('../vendor/anthropic.js'));
  return new AnthropicCtor({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 90_000 });
}

// Pasted keys often carry spaces, line breaks, invisible characters or quotes.
export function cleanKey(raw) {
  return String(raw || '').replace(/[\s\u200B-\u200D\u2060\uFEFF"'“”‘’<>]/g, '');
}

// What's wrong with a key before it's even sent, or null if it looks right.
export function keyProblem(key) {
  if (!key) return 'Paste your key first.';
  if (/[…*•]|\.{2,}/.test(key)) return 'This looks like the shortened preview from the Console’s key list. That preview can’t be used: create a new key and copy it from the window that appears right after you create it.';
  if (!key.startsWith('sk-ant-')) return 'Anthropic API keys start with “sk-ant-”. Make sure you copied the whole key, not a key name or a different service’s key.';
  if (key.length < 40) return 'This key looks too short. Copy the whole key; it’s about 100 characters long.';
  return null;
}

// Free check: looks up the chosen model with this key. Costs nothing and sends no photo.
export async function testKey(key, model) {
  if (!navigator.onLine) throw new PhotoError('offline', 'You’re offline, so the key can’t be checked. Connect and try again.');
  const c = await client(key);
  try {
    await c.models.retrieve(model || 'claude-opus-5-5');
  } catch (e) {
    const st = e?.status;
    const why = e?.error?.error?.message || e?.message || '';
    if (st === 401) throw new PhotoError('auth', `Anthropic didn’t accept this key (${why || 'invalid key'}). It may have been deleted, disabled, or copied with a piece missing. Create a new key in the Console and paste it here.`);
    if (st === 403) throw new PhotoError('auth', `This key works but isn’t allowed to use the selected model (${why}). Check the key’s workspace permissions, or pick another model in More → AI photo.`);
    if (st === 404) throw new PhotoError('auth', 'The key works, but the selected model isn’t available to it. Pick another model in More → AI photo.');
    if (st === 429) throw new PhotoError('rate', 'Too many requests right now. Wait a minute and try again.');
    if (st >= 500) throw new PhotoError('server', 'Anthropic’s servers had a problem. Try again shortly.');
    throw new PhotoError('network', `Couldn’t reach Anthropic to check the key (${why || 'network error'}).`);
  }
}

export const MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', note: 'Most accurate · about 4¢ a photo' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', note: 'Faster · about 2¢ a photo' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', note: 'Fastest · well under 1¢, least accurate' },
];

const SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['items', 'note'],
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'grams', 'confidence', 'kcal', 'protein_g', 'carbs_g', 'fat_g'],
        properties: {
          name: { type: 'string', description: 'Short food name, e.g. "Grilled chicken breast"' },
          grams: { type: 'number', description: 'Estimated edible weight in grams' },
          confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          kcal: { type: 'number', description: 'Calories for the estimated grams' },
          protein_g: { type: 'number' },
          carbs_g: { type: 'number' },
          fat_g: { type: 'number' },
        },
      },
    },
    note: { type: 'string', description: 'One short sentence on anything uncertain (hidden oil, sauces, partial view). Empty if nothing.' },
  },
};

const SYSTEM = `You estimate the food in a meal photo for a lifter's nutrition log.
List each distinct food you can see as its own item. Estimate the edible weight in grams using visual cues (plate and utensil size, typical portions) and give calories and macros for that weight from standard nutrition references.
Be honest about uncertainty: use "low" confidence when the food or the portion is hard to judge, and mention hidden fats like cooking oil or dressing in the note.
Do not invent foods that are not visible. If the photo shows no food, return an empty items list and say so in the note.`;

// Downscale to keep the upload small and the token cost down.
export async function prepareImage(file) {
  const bmp = await createImageBitmap(file).catch(() => null);
  let w, h, draw;
  if (bmp) { w = bmp.width; h = bmp.height; draw = (ctx, cw, ch) => ctx.drawImage(bmp, 0, 0, cw, ch); }
  else {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); });
    w = img.naturalWidth; h = img.naturalHeight; draw = (ctx, cw, ch) => ctx.drawImage(img, 0, 0, cw, ch);
  }
  const max = 1280;
  const k = Math.min(1, max / Math.max(w, h));
  const cw = Math.round(w * k), ch = Math.round(h * k);
  const canvas = document.createElement('canvas');
  canvas.width = cw; canvas.height = ch;
  draw(canvas.getContext('2d'), cw, ch);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  return { dataUrl, base64: dataUrl.split(',')[1] };
}

export class PhotoError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

export async function analyzePhoto(base64, signal) {
  if (!getApiKey()) throw new PhotoError('nokey', 'Add your Anthropic API key first.');
  if (!navigator.onLine) throw new PhotoError('offline', 'You’re offline. Photo analysis needs a connection.');
  const c = await client();
  const model = get().settings.model || 'claude-opus-5-5';
  const useFallbacks = model !== 'claude-haiku-5-5'; // server-side fallback on refusals (not offered for Haiku)
  let res;
  try {
    const params = {
      model,
      max_tokens: 16000,
      system: SYSTEM,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: base64 } },
          { type: 'text', text: 'What food is in this photo, and how much of each?' },
        ],
      }],
    };
    res = useFallbacks
      ? await c.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }, { signal })
      : await c.messages.create(params, { signal });
  } catch (e) {
    if (signal?.aborted) throw new PhotoError('aborted', 'Cancelled.');
    const st = e?.status;
    if (st === 401) throw new PhotoError('auth', `Anthropic didn’t accept your API key (${e?.error?.error?.message || 'invalid key'}). Update it below.`);
    if (st === 403) throw new PhotoError('auth', 'This API key isn’t allowed to use that model.');
    if (st === 429) throw new PhotoError('rate', 'Too many requests or your spend limit was reached. Try again in a minute, or check your limit in the Anthropic Console.');
    if (st === 400 && /credit balance/i.test(e?.error?.error?.message || '')) throw new PhotoError('billing', 'Your Anthropic account has no credit. Add credit at console.anthropic.com → Billing (a Claude Pro subscription doesn’t cover the API).');
    if (st === 400) throw new PhotoError('bad', `The request was refused: ${e?.error?.error?.message || e.message}`);
    if (st >= 500) throw new PhotoError('server', 'Anthropic’s servers had a problem. Try again shortly.');
    throw new PhotoError('network', 'Couldn’t reach Anthropic. Check your connection and try again.');
  }
  if (res.stop_reason === 'refusal') throw new PhotoError('refusal', 'Claude declined to analyze this photo. Log it by searching instead.');
  if (res.stop_reason === 'max_tokens') throw new PhotoError('bad', 'The answer was cut off. Try again.');
  const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let data;
  try { data = JSON.parse(text); } catch { throw new PhotoError('bad', 'Couldn’t read Claude’s answer. Try again.'); }
  const items = (data.items || []).filter((i) => i && i.name && i.grams > 0).map((i) => ({
    name: String(i.name).slice(0, 80),
    grams: Math.round(i.grams),
    confidence: ['high', 'medium', 'low'].includes(i.confidence) ? i.confidence : 'low',
    // keep per-gram ratios so editing grams rescales macros
    perG: { kcal: (i.kcal || 0) / i.grams, p: (i.protein_g || 0) / i.grams, c: (i.carbs_g || 0) / i.grams, f: (i.fat_g || 0) / i.grams },
  }));
  return { items, note: String(data.note || '').slice(0, 240), model: res.model };
}
