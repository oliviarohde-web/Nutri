'use strict';
/* =========================================================
   Nutri – persönlicher Kalorien- und Nährstofftracker
   Daten: lokal (IndexedDB). Quellen: Schweizer Nährwertdatenbank
   (V 7.1, BLV), Open Food Facts, USDA FoodData Central.
   ========================================================= */

const VERSION = '1.2.0';

/* ---------- Hilfsfunktionen ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const num = v => { if (v === '' || v == null) return null; const n = parseFloat(String(v).replace(',', '.').replace(/['’\s]/g, '')); return isFinite(n) ? n : null; };
function fmt(v, d = 0) {
  if (v == null || !isFinite(v)) return '–';
  const ad = Math.abs(v);
  let dec = d;
  if (d === 'auto') dec = ad >= 100 ? 0 : ad >= 10 ? 1 : ad >= 1 ? 1 : 2;
  return v.toLocaleString('de-CH', { maximumFractionDigits: dec, minimumFractionDigits: 0 });
}
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
const todayStr = () => ymd(new Date());
const weekStart = s => { const d = parseYmd(s); const wd = (d.getDay() + 6) % 7; d.setDate(d.getDate() - wd); return ymd(d); };
const WD = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const WDL = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const longDate = s => { const d = parseYmd(s); return `${WDL[d.getDay()]}, ${d.getDate()}. ${MON[d.getMonth()]}`; };
const shortDate = s => { const d = parseYmd(s); return `${d.getDate()}.${d.getMonth() + 1}.`; };
const fullDate = s => { const d = parseYmd(s); return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`; };
const nowHM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const daysBetween = (a, b) => { const out = []; let c = a; while (c <= b) { out.push(c); c = addDays(c, 1); } return out; };
const norm = s => String(s || '').toLowerCase().replace(/ß/g, 'ss').normalize('NFD').replace(/[̀-ͯ]/g, '');

/* ---------- Symbole (Linien, 1.5px) ---------- */
const P = {
  day: '<path d="M4 11.5 12 4.5l8 7V20h-5v-5.5H9V20H4z"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  chart: '<path d="M5 20v-8M10 20V5M15 20v-6M20 20V9"/>',
  set: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  breakfast: '<path d="M3 18h18M6.5 18a5.5 5.5 0 0111 0M12 4v4M9.5 6.5 12 4l2.5 2.5M4.6 11.6l1.5 1M19.4 11.6l-1.5 1"/>',
  lunch: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  dinner: '<path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z"/>',
  snack: '<path d="M12 7.5c-1.6-1.1-5.3-1.4-6.6 1.8-1.2 3 .1 7.4 2.2 9.7 1.4 1.5 3 1.5 4.4.7 1.4.8 3 .8 4.4-.7 2.1-2.3 3.4-6.7 2.2-9.7-1.3-3.2-5-2.9-6.6-1.8z"/><path d="M12 7.5c0-2 .9-3.4 2.6-4"/>',
  drink: '<path d="M12 3.5s-6 6.9-6 11a6 6 0 0012 0c0-4.1-6-11-6-11z"/>',
  note: '<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.5V8h5M9 12.5h7M9 16h5"/>',
  camera: '<path d="M4 8h3l1.8-2.5h6.4L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="M5 12.5l4.2 4L19 7"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>',
  flame: '<path d="M12 21c3.6 0 6-2.4 6-5.8 0-3.7-2.8-5.6-3.9-9.2-.6 2-1.6 3.1-2.6 3.6C11.8 6.8 10.9 4.6 9 3c.3 3.6-3 5.8-3 10.2C6 18.6 8.4 21 12 21z"/>',
  trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7"/>',
  copy: '<rect x="8" y="8" width="11.5" height="11.5" rx="2.5"/><path d="M5 15.5V6.5A2 2 0 016.5 4.5h9"/>',
  more: '<circle cx="6" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18" cy="12" r="1.2"/>',
  spark: '<path d="M12 3.5l1.8 5 5 1.8-5 1.8-1.8 5-1.8-5-5-1.8 5-1.8z"/>',
  edit: '<path d="M4.5 19.5l1-4L16 5l3 3L8.5 18.5z"/>',
  down: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  up: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>',
  bolt: '<path d="M13 3 5.5 13.5H12L11 21l7.5-10.5H12z"/>',
  list: '<path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  shield: '<path d="M12 3.5l7 2.8v5.2c0 4.4-3 7.6-7 9-4-1.4-7-4.6-7-9V6.3z"/><path d="M8.8 12.2l2.2 2.1 4.2-4.3"/>',
};
const I = (n, w = 1.5) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

/* ---------- Nährstoffe ---------- */
// Reihenfolge entspricht swissdb.json (+ Koffein am Ende)
const KEYS = ['kj', 'kcal', 'fat', 'sfa', 'mufa', 'pufa', 'la', 'ala', 'epa', 'dha', 'chol', 'carb', 'sugar', 'starch', 'fiber', 'prot', 'salt', 'alc', 'water', 'vitA_re', 'vitA', 'retinol', 'bcarAct', 'bcar', 'b1', 'b2', 'b6', 'b12', 'niacinEq', 'niacin', 'folate', 'panto', 'vitC', 'vitD', 'vitE', 'k', 'na', 'cl', 'ca', 'mg', 'p', 'fe', 'i', 'zn', 'se', 'caf'];
const NUTR = [
  ['kcal', 'Energie', 'kcal', 'main'], ['prot', 'Protein', 'g', 'main'], ['carb', 'Kohlenhydrate', 'g', 'main'], ['fat', 'Fett', 'g', 'main'],
  ['fiber', 'Nahrungsfasern', 'g', 'kh'], ['sugar', 'Zucker', 'g', 'kh'], ['starch', 'Stärke', 'g', 'kh'],
  ['sfa', 'Gesättigte Fettsäuren', 'g', 'fett'], ['mufa', 'Einfach ungesättigte FS', 'g', 'fett'], ['pufa', 'Mehrfach ungesättigte FS', 'g', 'fett'],
  ['la', 'Linolsäure (ω-6)', 'g', 'fett'], ['ala', 'α-Linolensäure (ω-3)', 'g', 'fett'], ['epa', 'EPA (ω-3)', 'g', 'fett'], ['dha', 'DHA (ω-3)', 'g', 'fett'], ['chol', 'Cholesterin', 'mg', 'fett'],
  ['vitA', 'Vitamin A (RAE)', 'µg', 'vit'], ['retinol', 'Retinol', 'µg', 'vit'], ['bcar', 'Betacarotin', 'µg', 'vit'],
  ['b1', 'Vitamin B1 (Thiamin)', 'mg', 'vit'], ['b2', 'Vitamin B2 (Riboflavin)', 'mg', 'vit'], ['niacinEq', 'Niacin-Äquivalente', 'mg', 'vit'], ['niacin', 'Niacin', 'mg', 'vit'],
  ['panto', 'Pantothensäure', 'mg', 'vit'], ['b6', 'Vitamin B6', 'mg', 'vit'], ['folate', 'Folat', 'µg', 'vit'], ['b12', 'Vitamin B12', 'µg', 'vit'],
  ['vitC', 'Vitamin C', 'mg', 'vit'], ['vitD', 'Vitamin D', 'µg', 'vit'], ['vitE', 'Vitamin E (α-Tocopherol)', 'mg', 'vit'],
  ['k', 'Kalium', 'mg', 'min'], ['na', 'Natrium', 'mg', 'min'], ['cl', 'Chlorid', 'mg', 'min'], ['ca', 'Calcium', 'mg', 'min'], ['mg', 'Magnesium', 'mg', 'min'], ['p', 'Phosphor', 'mg', 'min'],
  ['fe', 'Eisen', 'mg', 'spur'], ['zn', 'Zink', 'mg', 'spur'], ['i', 'Jod', 'µg', 'spur'], ['se', 'Selen', 'µg', 'spur'],
  ['salt', 'Salz (NaCl)', 'g', 'other'], ['water', 'Wasser', 'g', 'other'], ['alc', 'Alkohol', 'g', 'other'], ['caf', 'Koffein', 'mg', 'other'],
];
const NUTR_BY = Object.fromEntries(NUTR.map(n => [n[0], { k: n[0], label: n[1], unit: n[2], group: n[3] }]));
const GROUPS = { main: 'Makronährstoffe', kh: 'Kohlenhydrate – Details', fett: 'Fette – Details', vit: 'Vitamine', min: 'Mengenelemente', spur: 'Spurenelemente', other: 'Weitere' };

/* Referenzwerte D-A-CH (gerundet, Jod: Schweiz/Österreich). In den Einstellungen anpassbar. */
const REF_AGE = {
  f: {
    '15-18': { vitA: 800, vitE: 12, b1: 1.0, b2: 1.1, b6: 1.4, niacinEq: 13, vitC: 90, ca: 1200, mg: 350, p: 1250, fe: 15, zn: 11, se: 60 },
    '19-24': { vitA: 700, vitE: 12, b1: 1.0, b2: 1.1, b6: 1.4, niacinEq: 13, vitC: 95, ca: 1000, mg: 310, p: 700, fe: 15, zn: 8, se: 60 },
    '25-50': { vitA: 700, vitE: 12, b1: 1.0, b2: 1.0, b6: 1.4, niacinEq: 12, vitC: 95, ca: 1000, mg: 300, p: 700, fe: 15, zn: 8, se: 60 },
    '51-64': { vitA: 700, vitE: 12, b1: 1.0, b2: 1.0, b6: 1.4, niacinEq: 11, vitC: 95, ca: 1000, mg: 300, p: 700, fe: 10, zn: 8, se: 60 },
    '65+': { vitA: 700, vitE: 11, b1: 1.0, b2: 1.0, b6: 1.4, niacinEq: 11, vitC: 95, ca: 1000, mg: 300, p: 700, fe: 10, zn: 8, se: 60 },
  },
  m: {
    '15-18': { vitA: 950, vitE: 15, b1: 1.3, b2: 1.4, b6: 1.6, niacinEq: 16, vitC: 105, ca: 1200, mg: 400, p: 1250, fe: 12, zn: 14, se: 70 },
    '19-24': { vitA: 850, vitE: 15, b1: 1.3, b2: 1.4, b6: 1.6, niacinEq: 16, vitC: 110, ca: 1000, mg: 400, p: 700, fe: 11, zn: 14, se: 70 },
    '25-50': { vitA: 850, vitE: 14, b1: 1.2, b2: 1.4, b6: 1.6, niacinEq: 15, vitC: 110, ca: 1000, mg: 350, p: 700, fe: 11, zn: 14, se: 70 },
    '51-64': { vitA: 850, vitE: 13, b1: 1.2, b2: 1.3, b6: 1.6, niacinEq: 15, vitC: 110, ca: 1000, mg: 350, p: 700, fe: 11, zn: 14, se: 70 },
    '65+': { vitA: 800, vitE: 12, b1: 1.1, b2: 1.3, b6: 1.4, niacinEq: 14, vitC: 110, ca: 1000, mg: 350, p: 700, fe: 11, zn: 14, se: 70 },
  },
};
const REF_COMMON = { vitD: 20, b12: 4, folate: 300, panto: 5, k: 4000, na: 1500, cl: 2300, i: 150, fiber: 30 };
const REF_MAX = { salt: 5, sugar: 50, caf: 400 };
function refs() {
  const s = S.settings;
  const base = { ...REF_COMMON, ...(REF_AGE[s.sex]?.[s.age] || REF_AGE.f['25-50']) };
  const out = {};
  for (const [k, v] of Object.entries(base)) out[k] = { v, max: false };
  for (const [k, v] of Object.entries(REF_MAX)) out[k] = { v, max: true };
  for (const [k, v] of Object.entries(s.refOverride || {})) if (v != null) out[k] = { v, max: out[k]?.max || false };
  if (s.kcal) out.kcal = { v: s.kcal }; if (s.prot) out.prot = { v: s.prot }; if (s.carb) out.carb = { v: s.carb }; if (s.fat) out.fat = { v: s.fat };
  return out;
}

const MEALS = [
  { k: 'breakfast', label: 'Frühstück', icon: 'breakfast', c: 'peach' },
  { k: 'lunch', label: 'Mittagessen', icon: 'lunch', c: 'mint' },
  { k: 'dinner', label: 'Abendessen', icon: 'dinner', c: 'lav' },
  { k: 'snack', label: 'Snacks', icon: 'snack', c: 'butter' },
];
const DRINK = { k: 'drink', label: 'Getränke', icon: 'drink', c: 'sky' };
const MEAL_BY = Object.fromEntries([...MEALS, DRINK].map(m => [m.k, m]));
const DTYPES = ['Wasser', 'Kaffee', 'Tee', 'Milch & Milchgetränke', 'Saft', 'Softdrink', 'Alkohol', 'Sonstiges'];
const DTYPE_COL = { 'Wasser': 'var(--sky)', 'Kaffee': '#C9A487', 'Tee': 'var(--mint)', 'Milch & Milchgetränke': 'var(--butter)', 'Saft': 'var(--peach)', 'Softdrink': 'var(--rose)', 'Alkohol': 'var(--lav)', 'Sonstiges': '#CFCDC6' };

/* Koffein-Schätzwerte (mg pro 100 g bzw. 100 ml) – nicht in der Schweizer Datenbank enthalten */
function caffeineGuess(name) {
  const n = norm(name);
  if (/kaffee loslich|instant/.test(n) && /pulver/.test(n)) return 3100;
  if (/ristretto|espresso(?! creme)/.test(n) && !/creme/.test(n)) return 210;
  if (/espresso creme|cafe creme|kaffee, schwarz|kaffee schwarz|filterkaffee|^kaffee/.test(n)) return 45;
  if (/cappuccino/.test(n)) return 35;
  if (/milchkaffee|latte macchiato|cafe latte|flat white/.test(n)) return 25;
  if (/energy/.test(n)) return 32;
  if (/eistee/.test(n)) return 7;
  if (/gruntee|gruner tee|matcha/.test(n)) return 12;
  if (/mate/.test(n)) return 15;
  if (/schwarztee|^tee|tee, ungezuckert|black tea/.test(n) && !/krauter|fruchte|pfefferminz|kamille|rooibos/.test(n)) return 20;
  if (/cola/.test(n)) return 10;
  return null;
}
function drinkTypeGuess(name, cat = '') {
  const n = norm(name), c = norm(cat);
  if (/alkoholhaltig/.test(c) || /\bbier|wein|prosecco|champagner|cocktail|schnaps|likor|vodka|gin\b|whisky|rum\b|cider|sekt/.test(n)) return 'Alkohol';
  if (/eistee|cola|limonade|energy|susgetrank|sussgetrank|tonic|rivella|ginger|sirup/.test(n) || /sussgetranke/.test(c)) return 'Softdrink';
  if (/kaffee|espresso|cappuccino|latte|ristretto|cafe/.test(n)) return 'Kaffee';
  if (/\btee\b|tee,|^tee|mate|matcha/.test(n) || /\/tee/.test(c)) return 'Tee';
  if (/wasser|mineral/.test(n) || /trinkwasser|mineralwasser/.test(c)) return 'Wasser';
  if (/saft|nektar|smoothie|schorle/.test(n)) return 'Saft';
  if (/milch|kakao|shake|ovomaltine|drink|kefir|buttermilch/.test(n) || /milch/.test(c)) return 'Milch & Milchgetränke';
  return 'Sonstiges';
}

/* ---------- Speicher (IndexedDB) ---------- */
const DB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('nutri', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
  },
  tx(mode) { return this.db.transaction('kv', mode).objectStore('kv'); },
  get(k) { return new Promise((res, rej) => { const r = this.tx('readonly').get(k); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  set(k, v) { return new Promise((res, rej) => { const r = this.tx('readwrite').put(v, k); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  del(k) { return new Promise((res, rej) => { const r = this.tx('readwrite').delete(k); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
  all() {
    return new Promise((res, rej) => {
      const out = {}; const r = this.tx('readonly').openCursor();
      r.onsuccess = () => { const c = r.result; if (c) { out[c.key] = c.value; c.continue(); } else res(out); };
      r.onerror = () => rej(r.error);
    });
  },
  clear() { return new Promise((res, rej) => { const r = this.tx('readwrite').clear(); r.onsuccess = () => res(); r.onerror = () => rej(r.error); }); },
};

/* ---------- Zustand ---------- */
const DEFAULT_SETTINGS = { name: '', kcal: 2000, prot: 100, carb: 230, fat: 70, water: 2000, sex: 'f', age: '19-24', remind: '21:00', usdaKey: '', refOverride: {}, lastTdee: null };
const S = {
  settings: { ...DEFAULT_SETTINGS },
  days: {}, customFoods: [], recents: [], tdee: {},
  view: 'day', date: todayStr(), calMonth: todayStr().slice(0, 7),
  period: null, anaNutr: 'kcal',
  swiss: [], swissReady: false,
};
function day(d) {
  if (!S.days[d]) S.days[d] = { date: d, entries: [], confirmed: false, confirmedAt: null, notes: [] };
  return S.days[d];
}
const saveDay = d => DB.set('day:' + d, S.days[d]);
const saveSettings = () => DB.set('settings', S.settings);
const saveFoods = () => DB.set('customFoods', S.customFoods);
const saveRecents = () => DB.set('recents', S.recents);
const saveTdee = () => DB.set('tdee', S.tdee);

/* ---------- Berechnung ---------- */
function eVal(e, k) {
  if (e.abs) return e.abs[k] ?? null;
  const p = e.per100?.[k];
  return p == null ? null : p * e.grams / 100;
}
function totals(entries) {
  const t = {}, miss = {};
  for (const k of KEYS) { t[k] = 0; miss[k] = 0; }
  for (const e of entries) for (const k of KEYS) { const v = eVal(e, k); if (v == null) miss[k]++; else t[k] += v; }
  return { t, miss, n: entries.length };
}
const eaten = d => (S.days[d]?.entries || []).filter(e => !e.planned);
const planned = d => (S.days[d]?.entries || []).filter(e => e.planned);
const drinkMl = e => e.ml ?? (e.unit === 'ml' ? e.amount : e.grams || 0);

/* ---------- Datenquellen ---------- */
async function loadSwiss() {
  try {
    const r = await fetch('swissdb.json'); const j = await r.json();
    S.swiss = j.foods.map(f => {
      const per100 = {}; j.keys.forEach((k, i) => { per100[k] = f.v[i]; });
      per100.caf = caffeineGuess(f.n);
      const cat = f.c.split(';')[0];
      const isDrink = /getranke|getränke|mineralwasser|trinkwasser|milch\/milch$/i.test(cat) || /Getränke/.test(f.c);
      return { id: 'ch:' + f.id, name: f.n, sub: (cat.split('/')[1] || cat.split('/')[0] || ''), cat: f.c, src: 'ch', per100, density: f.d || null, isDrink, dtype: isDrink ? drinkTypeGuess(f.n, f.c) : null, _s: norm(f.n + ' ' + f.s) };
    });
    S.swissReady = true;
  } catch (err) { console.error(err); toast('Datenbank konnte nicht geladen werden'); }
}
function searchLocal(q) {
  const t = norm(q).split(/\s+/).filter(Boolean); if (!t.length) return [];
  const pool = [...S.customFoods.map(f => ({ ...f, _s: norm(f.name + ' ' + (f.sub || '')) })), ...S.swiss];
  const out = [];
  for (const f of pool) {
    if (!t.every(x => f._s.includes(x))) continue;
    const n = norm(f.name);
    let sc = n.startsWith(t[0]) ? 0 : new RegExp('(^|[\\s,(-])' + t[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(n) ? 1 : 2;
    if (f.src === 'own') sc -= 0.5;
    out.push([sc, n.length, f]);
  }
  out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return out.slice(0, 60).map(x => x[2]);
}
const OFF_MAP = { // Schlüssel: [OFF-Feld, Faktor zu unserer Einheit]
  kcal: ['energy-kcal_100g', 1], fat: ['fat_100g', 1], sfa: ['saturated-fat_100g', 1], mufa: ['monounsaturated-fat_100g', 1], pufa: ['polyunsaturated-fat_100g', 1],
  la: ['linoleic-acid_100g', 1], ala: ['alpha-linolenic-acid_100g', 1], epa: ['eicosapentaenoic-acid_100g', 1], dha: ['docosahexaenoic-acid_100g', 1],
  chol: ['cholesterol_100g', 1000], carb: ['carbohydrates_100g', 1], sugar: ['sugars_100g', 1], starch: ['starch_100g', 1], fiber: ['fiber_100g', 1], prot: ['proteins_100g', 1], salt: ['salt_100g', 1],
  vitA: ['vitamin-a_100g', 1e6], bcar: ['beta-carotene_100g', 1e6], b1: ['vitamin-b1_100g', 1000], b2: ['vitamin-b2_100g', 1000], niacin: ['vitamin-pp_100g', 1000], panto: ['pantothenic-acid_100g', 1000],
  b6: ['vitamin-b6_100g', 1000], folate: ['vitamin-b9_100g', 1e6], b12: ['vitamin-b12_100g', 1e6], vitC: ['vitamin-c_100g', 1000], vitD: ['vitamin-d_100g', 1e6], vitE: ['vitamin-e_100g', 1000],
  k: ['potassium_100g', 1000], na: ['sodium_100g', 1000], cl: ['chloride_100g', 1000], ca: ['calcium_100g', 1000], mg: ['magnesium_100g', 1000], p: ['phosphorus_100g', 1000],
  fe: ['iron_100g', 1000], i: ['iodine_100g', 1e6], zn: ['zinc_100g', 1000], se: ['selenium_100g', 1e6], caf: ['caffeine_100g', 1000],
};
async function searchOFF(q) {
  const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=40&fields=code,product_name,product_name_de,brands,nutriments,quantity,countries_tags,categories_tags`;
  const r = await fetch(url); if (!r.ok) throw new Error('OFF ' + r.status);
  const j = await r.json();
  const out = [];
  for (const p of j.products || []) {
    const n = p.nutriments || {}; const per100 = {};
    for (const k of KEYS) { const m = OFF_MAP[k]; per100[k] = m && n[m[0]] != null && n[m[0]] !== '' ? +n[m[0]] * m[1] : null; }
    if (per100.kcal == null && n['energy_100g'] != null) per100.kcal = +n['energy_100g'] / 4.184;
    if (per100.kcal == null) continue;
    if (per100.salt == null && per100.na != null) per100.salt = per100.na * 2.5 / 1000;
    if (per100.na == null && per100.salt != null) per100.na = per100.salt / 2.5 * 1000;
    const name = p.product_name_de || p.product_name; if (!name) continue;
    const cats = (p.categories_tags || []).join(' ');
    const isDrink = /beverages|boissons|getranke/.test(cats);
    out.push({ id: 'off:' + p.code, name, sub: [p.brands, p.quantity].filter(Boolean).join(' · '), src: 'off', per100, density: null, isDrink, dtype: isDrink ? drinkTypeGuess(name, cats) : null, ch: (p.countries_tags || []).includes('en:switzerland') });
  }
  out.sort((a, b) => (b.ch - a.ch));
  return out;
}
const USDA_MAP = { kcal: [1008, 2047, 2048], prot: [1003], fat: [1004], carb: [1005], fiber: [1079], sugar: [2000, 1063], starch: [1009], sfa: [1258], mufa: [1292], pufa: [1293], la: [1269], ala: [1404, 1270], epa: [1278], dha: [1272], chol: [1253], alc: [1018], water: [1051], vitA: [1106], retinol: [1105], bcar: [1107], b1: [1165], b2: [1166], niacin: [1167], panto: [1170], b6: [1175], folate: [1177, 1190], b12: [1178], vitC: [1162], vitD: [1114], vitE: [1109], k: [1092], na: [1093], cl: [1088], ca: [1087], mg: [1090], p: [1091], fe: [1089], i: [1100], zn: [1095], se: [1103], caf: [1057] };
async function searchUSDA(q) {
  const key = S.settings.usdaKey || 'DEMO_KEY';
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(key)}&query=${encodeURIComponent(q)}&pageSize=30&dataType=${encodeURIComponent('Foundation,SR Legacy,Survey (FNDDS)')}`;
  const r = await fetch(url); if (!r.ok) throw new Error('USDA ' + r.status);
  const j = await r.json();
  return (j.foods || []).map(f => {
    const byId = {}; for (const n of f.foodNutrients || []) if (n.value != null) byId[n.nutrientId] = n.value;
    const per100 = {};
    for (const k of KEYS) { const ids = USDA_MAP[k]; per100[k] = null; if (ids) for (const id of ids) if (byId[id] != null) { per100[k] = byId[id]; break; } }
    // USDA: Kohlenhydrate "by difference" enthalten Nahrungsfasern → verfügbare KH
    if (per100.carb != null && per100.fiber != null) per100.carb = Math.max(0, per100.carb - per100.fiber);
    if (per100.na != null) per100.salt = per100.na * 2.5 / 1000;
    if (per100.kcal == null) return null;
    const isDrink = /beverage|coffee|tea|juice|milk|water|soda|wine|beer/i.test((f.foodCategory || '') + ' ' + f.description);
    return { id: 'usda:' + f.fdcId, name: f.description.charAt(0) + f.description.slice(1).toLowerCase(), sub: f.foodCategory || f.dataType, src: 'usda', per100, density: null, isDrink, dtype: isDrink ? drinkTypeGuess(f.description) : null };
  }).filter(Boolean);
}
const SRC_LABEL = { ch: 'CH', off: 'OFF', usda: 'USDA', own: 'EIGEN', quick: 'SCHNELL' };
const srcBadge = s => `<span class="src ${s === 'quick' ? 'own' : s}">${SRC_LABEL[s] || s}</span>`;
function pushRecent(food) {
  const slim = { id: food.id, name: food.name, sub: food.sub, src: food.src, per100: food.per100, density: food.density, isDrink: food.isDrink, dtype: food.dtype, portion: food.portion || null };
  S.recents = [slim, ...S.recents.filter(f => f.id !== food.id)].slice(0, 40);
  saveRecents();
}

/* ---------- UI-Grundlagen ---------- */
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 2200); }
const sheetStack = [];
function openSheet(title, body, opts = {}) {
  const root = $('#sheets');
  const scrim = document.createElement('div'); scrim.className = 'scrim';
  const sh = document.createElement('div'); sh.className = 'sheet';
  sh.innerHTML = `<div class="grab"></div><div class="sh"><h2>${title}</h2><button class="iconbtn" data-a="closeSheet" aria-label="Schliessen">${I('x')}</button></div><div class="sb">${body}</div>`;
  root.append(scrim, sh);
  scrim.addEventListener('click', () => closeSheet());
  const entry = { sh, scrim, onClose: opts.onClose };
  sheetStack.push(entry);
  requestAnimationFrame(() => { scrim.classList.add('show'); sh.classList.add('show'); });
  opts.onMount && opts.onMount(sh);
  return sh;
}
function closeSheet(all = false) {
  do {
    const e = sheetStack.pop(); if (!e) return;
    e.sh.classList.remove('show'); e.scrim.classList.remove('show');
    setTimeout(() => { e.sh.remove(); e.scrim.remove(); }, 280);
    e.onClose && e.onClose();
  } while (all && sheetStack.length);
}
const topSheet = () => sheetStack[sheetStack.length - 1]?.sh;

/* Ringe */
function ring(pct, size, stroke, color, inner = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, p = clamp(pct, 0, 1);
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--fill)" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c * p} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>${inner}</svg>`;
}
function dotRing(pct, over) {
  // Punkt-Ring wie im Moodboard: äusseres Punktfeld + innerer Fortschrittskreis
  const S0 = 132, cx = S0 / 2; let s = '';
  for (let ring = 0; ring < 4; ring++) {
    const r = 62 - ring * 7, n = Math.round(2 * Math.PI * r / 7);
    for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; s += `<circle cx="${(cx + r * Math.cos(a)).toFixed(1)}" cy="${(cx + r * Math.sin(a)).toFixed(1)}" r="0.9" fill="#CFCDC6"/>`; }
  }
  const r = 30, n = 24, on = Math.round(clamp(pct, 0, 1) * n);
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + i / n * 2 * Math.PI;
    const col = i < on ? (over ? 'var(--rose)' : 'var(--ink)') : '#D9D7D1';
    s += `<circle cx="${(cx + r * Math.cos(a)).toFixed(1)}" cy="${(cx + r * Math.sin(a)).toFixed(1)}" r="${i < on ? 2.6 : 1.8}" fill="${col}"/>`;
  }
  return `<svg width="${S0}" height="${S0}" viewBox="0 0 ${S0} ${S0}">${s}</svg>`;
}

/* Balkendiagramm (abgerundete Säulen). data: [{label, v|null}] */
function barChart(data, o = {}) {
  const W = 340, H = o.h || 150, padB = 22, padT = 14;
  const vals = data.map(d => d.v).filter(v => v != null);
  const maxV = Math.max(1, ...vals, o.goal || 0) * 1.08;
  const n = data.length, slot = W / n, bw = clamp(slot * 0.62, 3, 28);
  let s = '';
  data.forEach((d, i) => {
    const x = i * slot + (slot - bw) / 2;
    if (d.v == null) {
      s += `<rect x="${x.toFixed(1)}" y="${H - padB - 14}" width="${bw.toFixed(1)}" height="14" rx="${Math.min(bw / 2, 7)}" fill="none" stroke="#D3D1CA" stroke-dasharray="2 2"/>`;
    } else {
      const h = Math.max(bw < 8 ? 2 : bw, (d.v / maxV) * (H - padB - padT));
      s += `<rect x="${x.toFixed(1)}" y="${(H - padB - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="${(bw / 2).toFixed(1)}" fill="${d.color || o.color || 'var(--peach)'}"/>`;
    }
    const every = Math.ceil(n / 10);
    if (i % every === 0 || n <= 10) s += `<text x="${(i * slot + slot / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" font-size="9.5" fill="#8E8E96">${esc(d.label)}</text>`;
  });
  if (o.goal) {
    const y = H - padB - (o.goal / maxV) * (H - padB - padT);
    s += `<line x1="0" x2="${W}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--ink)" stroke-width="1" stroke-dasharray="3 4" opacity=".45"/><text x="${W}" y="${(y - 4).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#4A4A52">${esc(o.goalLabel || 'Ziel')} ${fmt(o.goal)}</text>`;
  }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}">${s}</svg>`;
}

/* Nährwerttabelle */
function nutrTable(tot, opts = {}) {
  const R = refs(); const { t, miss, n } = tot;
  let h = '<div class="nt">'; let g0 = '';
  for (const [k, label, unit, g] of NUTR) {
    if (opts.skipMain && g === 'main') continue;
    if (g !== g0) { h += `<div class="g">${GROUPS[g]}</div>`; g0 = g; }
    const v = t[k], ref = R[k];
    const allMiss = n > 0 && miss[k] === n;
    const inc = !allMiss && miss[k] > 0;
    const pct = ref && !allMiss ? v / ref.v : null;
    const col = ref?.max ? (pct > 1 ? 'var(--rose)' : 'var(--mint)') : (pct >= 1 ? 'var(--mint)' : pct >= 0.66 ? 'var(--butter)' : 'var(--peach)');
    h += `<button class="nr" data-a="info" data-k="${k}" data-v="${allMiss ? '' : v}" style="display:block;width:100%;text-align:left"><div class="top2"><span>${label}<span class="ii">i</span>${inc ? '<span class="inc" title="unvollständig"></span>' : ''}</span><span class="v">${allMiss ? '<span class="muted">nicht erfasst</span>' : fmt(v, 'auto') + ' ' + unit}${ref && !allMiss ? `<span class="muted"> / ${ref.max ? 'max ' : ''}${fmt(ref.v, 'auto')} · ${fmt(pct * 100)} %</span>` : ''}</span></div>${ref && !allMiss ? `<div class="bar"><i style="width:${clamp(pct, 0, 1) * 100}%;background:${col}"></i></div>` : ''}</button>`;
  }
  h += '</div><p class="tiny muted" style="margin:10px 2px 0">Tippe auf einen Nährstoff für Funktion, Mangel, Überversorgung und gute Lebensmittelquellen.</p>';
  if (Object.values(miss).some(x => x > 0 && x < n)) h += `<p class="small muted" style="margin-top:12px"><span class="inc" style="margin:0 6px 0 0"></span>Für mindestens einen Eintrag fehlt dieser Wert in der Datenquelle. Der angezeigte Wert ist deshalb ein Minimum.</p>`;
  return h;
}


/* ---------- Wissenskasten ----------
   Quellen: D-A-CH-Referenzwerte (DGE/ÖGE/SGE), EFSA Tolerable Upper Intake Levels (UL).
   f = Funktion, lo = zu wenig, hi = zu viel, ul = Obergrenze, note = Hinweis */
const KNOW = {
  kcal: { f: 'Energie aus Protein, Kohlenhydraten, Fett, Alkohol und Nahrungsfasern. Der Bedarf hängt von Grundumsatz und körperlicher Aktivität ab.', lo: 'Länger anhaltendes Energiedefizit: Gewichtsverlust, Müdigkeit, Kälteempfindlichkeit, Leistungsabfall, bei Frauen Zyklusstörungen; bei starkem Defizit Verlust von Muskelmasse und Knochendichte.', hi: 'Anhaltender Überschuss: Gewichtszunahme (überwiegend Fettgewebe).', note: 'Die kcal-Angaben der Datenbanken haben je nach Lebensmittel eine Unsicherheit von etwa 10–20 %.' },
  prot: { f: 'Baustoff für Muskeln, Enzyme, Hormone, Antikörper und Transportproteine.', lo: 'Abbau von Muskelmasse, Schwäche, schlechtere Wundheilung, Infektanfälligkeit; bei schwerem Mangel Ödeme.', hi: 'Bei gesunden Nieren bis etwa 2 g/kg Körpergewicht unproblematisch. Bei Nierenerkrankungen ärztlich abklären.', note: 'D-A-CH: 0,8 g/kg Körpergewicht für Erwachsene. Bei Krafttraining oder im Kaloriendefizit werden oft 1,2–2 g/kg empfohlen.' },
  carb: { f: 'Wichtigste schnell verfügbare Energiequelle, vor allem für Gehirn und intensive Muskelarbeit.', lo: 'Bei sehr geringer Zufuhr: Müdigkeit, geringere Leistung bei intensivem Sport, Ketose.', hi: 'Ein Überschuss wirkt sich vor allem über die Energiebilanz aus. Entscheidend ist die Qualität: Vollkorn und Ballaststoffe statt Zucker.', note: 'Angezeigt werden «verfügbare» Kohlenhydrate, also ohne Nahrungsfasern.' },
  fat: { f: 'Energiespeicher, Bestandteil der Zellmembranen, Träger der fettlöslichen Vitamine A, D, E und K, Lieferant essenzieller Fettsäuren.', lo: 'Sehr wenig Fett: schlechtere Aufnahme der Vitamine A, D, E und K, Mangel an essenziellen Fettsäuren, Hormonstörungen.', hi: 'Hohe Energiedichte. Bei viel gesättigten Fettsäuren steigt das LDL-Cholesterin.', note: 'Richtwert: etwa 30 % der Energie, bevorzugt aus ungesättigten Fettsäuren.' },
  fiber: { f: 'Fördert die Darmtätigkeit und das Sättigungsgefühl, ernährt die Darmbakterien und flacht den Blutzuckeranstieg ab.', lo: 'Verstopfung. Langfristig ist eine geringe Zufuhr mit einem höheren Risiko für Darmkrebs, Typ-2-Diabetes und Herz-Kreislauf-Erkrankungen verbunden.', hi: 'Bei schneller Steigerung Blähungen und Bauchschmerzen. Steigere die Menge schrittweise und trinke genug.', note: 'Richtwert: mindestens 30 g pro Tag.' },
  sugar: { f: 'Schnell verfügbare Energie. Einen physiologischen Bedarf an zugesetztem Zucker gibt es nicht.', lo: 'Kein Mangel möglich.', hi: 'Karies, hohe Energiezufuhr bei geringer Sättigung. Viel zugesetzter Zucker ist mit Übergewicht und Typ-2-Diabetes verbunden.', ul: 'WHO: freier Zucker unter 10 % der Energie (≈ 50 g), idealerweise unter 5 %.', note: 'Der Wert umfasst alle Zucker, also auch Fruchtzucker aus Obst und Milchzucker. Der WHO-Richtwert bezieht sich nur auf zugesetzten Zucker sowie Zucker aus Honig, Sirup und Saft.' },
  starch: { f: 'Komplexes Kohlenhydrat aus Getreide, Kartoffeln und Hülsenfrüchten. Wird langsamer zu Glukose abgebaut als Zucker.' },
  sfa: { f: 'Energieträger und Membranbestandteil. Der Körper kann gesättigte Fettsäuren selbst bilden.', hi: 'Erhöhen das LDL-Cholesterin und damit das Risiko für Herz-Kreislauf-Erkrankungen.', ul: 'Empfehlung: unter 10 % der Energie (bei 2000 kcal ≈ 22 g).', note: 'Hauptquellen: Butter, Rahm, Käse, Wurst, Kokos- und Palmfett.' },
  mufa: { f: 'Vor allem Ölsäure (Olivenöl, Rapsöl, Nüsse, Avocado). Ersetzt man damit gesättigte Fettsäuren, sinkt das LDL-Cholesterin.' },
  pufa: { f: 'Umfassen die essenziellen Omega-6- und Omega-3-Fettsäuren. Ersetzt man damit gesättigte Fettsäuren, sinkt das kardiovaskuläre Risiko.', note: 'Richtwert: etwa 7–10 % der Energie.' },
  la: { f: 'Essenzielle Omega-6-Fettsäure, die der Körper nicht selbst bilden kann. Wichtig für Haut und Zellmembranen und Ausgangsstoff für Gewebshormone.', lo: 'Selten. Schuppige Haut, schlechte Wundheilung.', note: 'D-A-CH: 2,5 % der Energie (bei 2000 kcal ≈ 5,5 g). Quellen: Sonnenblumen-, Distel-, Maiskeimöl, Nüsse.' },
  ala: { f: 'Essenzielle pflanzliche Omega-3-Fettsäure. Der Körper wandelt nur einen kleinen Teil (unter 10 %) in EPA und DHA um.', lo: 'Selten. Hautveränderungen, neurologische Symptome.', note: 'D-A-CH: 0,5 % der Energie (bei 2000 kcal ≈ 1,1 g). Quellen: Leinsamen und Leinöl, Rapsöl, Baumnüsse, Chiasamen.' },
  epa: { f: 'Langkettige Omega-3-Fettsäure. Wirkt entzündungshemmend, senkt die Triglyceride und ist wichtig für Herz und Gefässe.', note: 'EFSA: 250 mg EPA + DHA pro Tag, das entspricht etwa 1–2 Portionen fettem Seefisch pro Woche.' },
  dha: { f: 'Langkettige Omega-3-Fettsäure. Baustein von Gehirn und Netzhaut.', lo: 'Eine geringe Zufuhr ist mit einem höheren kardiovaskulären Risiko verbunden. In der Schwangerschaft ist DHA wichtig für die Entwicklung des Kindes.', note: 'EFSA: 250 mg EPA + DHA pro Tag, in der Schwangerschaft zusätzlich 100–200 mg DHA. Vegane Alternative: Algenöl.' },
  chol: { f: 'Baustein der Zellmembranen, Vorstufe von Steroidhormonen, Vitamin D und Gallensäuren. Der Körper bildet den Grossteil selbst.', hi: 'Das Cholesterin aus der Nahrung beeinflusst den Blutcholesterinspiegel bei den meisten Menschen nur mässig. Gesättigte Fettsäuren wirken stärker.', note: 'Es gibt keinen Referenzwert mehr.' },
  vitA: { f: 'Sehvorgang (Dämmerungssehen), Wachstum und Erhalt von Haut und Schleimhäuten, Immunsystem, Zelldifferenzierung.', lo: 'Nachtblindheit, trockene Augen (Xerophthalmie), trockene Haut, Infektanfälligkeit. In Europa selten.', hi: 'Nur durch Retinol, also tierisches Vitamin A oder Supplemente: Kopfschmerzen, Übelkeit, Leberschäden, geringere Knochendichte. In der Schwangerschaft fruchtschädigend. Betacarotin aus Lebensmitteln ist nicht toxisch.', ul: 'EFSA: 3000 µg Retinol pro Tag. Gilt nicht für Betacarotin.', note: 'RAE = Retinol-Aktivitätsäquivalente: Retinol + Betacarotin/12. Leber enthält sehr viel Retinol, in der Schwangerschaft deshalb meiden.' },
  retinol: { f: 'Vorgeformtes Vitamin A aus tierischen Lebensmitteln (Leber, Eier, Milchprodukte).', hi: 'Siehe Vitamin A: Leberschäden, Knochen, in der Schwangerschaft fruchtschädigend.', ul: 'EFSA: 3000 µg pro Tag.' },
  bcar: { f: 'Pflanzliche Vorstufe von Vitamin A (Provitamin A) und Antioxidans. Der Körper wandelt nur so viel um, wie er braucht.', hi: 'Aus Lebensmitteln unbedenklich. Bei sehr hoher Zufuhr harmlose Gelbfärbung der Haut (Carotinodermie), die sich zurückbildet. Hochdosierte Supplemente (über 15 mg pro Tag) erhöhten bei Raucherinnen und Rauchern in Studien das Lungenkrebsrisiko.', note: 'Quellen: Karotten, Süsskartoffeln, Kürbis, Spinat, Grünkohl, Aprikosen.' },
  b1: { f: 'Coenzym im Kohlenhydratstoffwechsel. Wichtig für Nerven- und Muskelfunktion.', lo: 'Müdigkeit, Reizbarkeit, Konzentrationsstörungen, Muskelschwäche. Schwerer Mangel: Beriberi, Wernicke-Enzephalopathie (vor allem bei Alkoholabhängigkeit).', hi: 'Aus Lebensmitteln nicht bekannt. Es gibt keine Obergrenze.', note: 'Quellen: Vollkorn, Hülsenfrüchte, Schweinefleisch, Sonnenblumenkerne.' },
  b2: { f: 'Bestandteil von Coenzymen (FAD, FMN) im Energiestoffwechsel. Antioxidativer Schutz.', lo: 'Eingerissene Mundwinkel (Rhagaden), Entzündungen von Mundschleimhaut und Zunge, Hautveränderungen, Lichtempfindlichkeit der Augen.', hi: 'Nicht bekannt, es gibt keine Obergrenze. Überschüsse färben den Urin gelb.', note: 'Quellen: Milch und Milchprodukte, Eier, Fleisch, Pilze, Mandeln.' },
  niacinEq: { f: 'Niacin-Äquivalente = Niacin + Tryptophan/60. Der Körper kann Niacin aus der Aminosäure Tryptophan bilden. Massgeblich für die Bedarfsdeckung.', lo: 'Pellagra: Hautentzündung (Dermatitis), Durchfall, Demenz. In Europa sehr selten.', hi: 'Nur durch Supplemente: Nikotinsäure verursacht Hautrötung (Flush), hohe Dosen schädigen die Leber.', ul: 'EFSA: Nikotinsäure 10 mg/Tag, Nikotinamid 900 mg/Tag (nur Supplemente).' },
  niacin: { f: 'Vitamin B3. Coenzym (NAD/NADP) in über 400 Stoffwechselreaktionen, vor allem im Energiestoffwechsel.', note: 'Für den Bedarf zählen die Niacin-Äquivalente (siehe dort).' },
  panto: { f: 'Vitamin B5. Bestandteil von Coenzym A, zentral für den Fett-, Kohlenhydrat- und Eiweissstoffwechsel.', lo: 'Sehr selten, weil es in fast allen Lebensmitteln vorkommt. Kribbeln und Brennen in den Füssen («burning feet»), Müdigkeit.', hi: 'Nicht bekannt.' },
  b6: { f: 'Coenzym im Aminosäurestoffwechsel. Wichtig für die Bildung von Neurotransmittern, Hämoglobin und das Immunsystem.', lo: 'Hautentzündungen, Mundwinkelrhagaden, Anämie, Reizbarkeit, depressive Verstimmung, Nervenstörungen.', hi: 'Nur durch Supplemente: periphere Neuropathie (Kribbeln und Taubheit in Händen und Füssen).', ul: 'EFSA: 12 mg pro Tag.', note: 'Quellen: Fisch, Geflügel, Kartoffeln, Bananen, Hülsenfrüchte, Vollkorn.' },
  folate: { f: 'Zellteilung und Blutbildung, DNA-Synthese. In der Frühschwangerschaft entscheidend für die Entwicklung des Neuralrohrs.', lo: 'Megaloblastäre Anämie (Müdigkeit, Blässe), Schleimhautveränderungen. In der Schwangerschaft erhöhtes Risiko für Neuralrohrdefekte beim Kind.', hi: 'Aus Lebensmitteln unbedenklich. Synthetische Folsäure in hoher Dosis kann einen Vitamin-B12-Mangel verschleiern.', ul: 'EFSA: 1000 µg synthetische Folsäure pro Tag.', note: 'Bei Kinderwunsch wird empfohlen, zusätzlich 400 µg Folsäure pro Tag einzunehmen, ab mindestens 4 Wochen vor der Schwangerschaft. Quellen: Blattgemüse, Hülsenfrüchte, Vollkorn, Orangen.' },
  b12: { f: 'Blutbildung, Zellteilung, Funktion des Nervensystems (Myelinscheiden), Abbau von Homocystein.', lo: 'Müdigkeit, megaloblastäre Anämie, Kribbeln und Taubheitsgefühle, Gangunsicherheit, Konzentrations- und Gedächtnisstörungen. Nervenschäden können bleiben. Die Leber speichert B12 für mehrere Jahre, deshalb entwickelt sich ein Mangel langsam.', hi: 'Nicht bekannt, es gibt keine Obergrenze.', note: 'Kommt praktisch nur in tierischen Lebensmitteln vor. Bei veganer Ernährung immer supplementieren. Die Versorgung lässt sich über Holo-Transcobalamin im Blut prüfen.' },
  vitC: { f: 'Antioxidans, Kollagenbildung (Bindegewebe, Haut, Gefässe), Immunsystem. Verbessert die Aufnahme von pflanzlichem Eisen.', lo: 'Müdigkeit, Infektanfälligkeit, schlechte Wundheilung. Skorbut (Zahnfleischbluten, Einblutungen) ist in Europa sehr selten.', hi: 'Ab etwa 1 g pro Tag Durchfall und Magen-Darm-Beschwerden. Bei Veranlagung erhöhtes Risiko für Nierensteine.', note: 'Raucherinnen und Raucher haben einen höheren Bedarf (+50 %). Quellen: Paprika, Kiwi, Zitrusfrüchte, Brokkoli, Beeren.' },
  vitD: { f: 'Calcium- und Phosphataufnahme, Knochenmineralisierung, Muskelfunktion, Immunsystem.', lo: 'Bei Kindern Rachitis, bei Erwachsenen Osteomalazie (Knochenerweichung), Knochenschmerzen, Muskelschwäche. Langfristig erhöhtes Osteoporose- und Sturzrisiko.', hi: 'Nur durch Supplemente: Hyperkalzämie mit Übelkeit, Durst, Nierensteinen und Nierenschäden.', ul: 'EFSA: 100 µg (4000 IE) pro Tag.', note: 'Der Referenzwert von 20 µg gilt ohne Eigenbildung in der Haut. Über die Ernährung kommt man meist nur auf 2–4 µg. In der Schweiz bildet die Haut von etwa Oktober bis März kaum Vitamin D. Das BLV empfiehlt Erwachsenen 15 µg (600 IE), ab 60 Jahren 20 µg (800 IE). Der Status lässt sich über 25-OH-Vitamin-D im Blut bestimmen.' },
  vitE: { f: 'Wichtigstes fettlösliches Antioxidans. Schützt Zellmembranen und mehrfach ungesättigte Fettsäuren vor Oxidation.', lo: 'Bei Gesunden selten, meist nur bei gestörter Fettaufnahme. Nervenschäden (Gangunsicherheit, Neuropathie), Muskelschwäche, hämolytische Anämie.', hi: 'Nur durch Supplemente: erhöhte Blutungsneigung, vor allem zusammen mit Blutverdünnern.', ul: 'EFSA: 300 mg pro Tag.', note: 'Der Bedarf steigt mit der Zufuhr an mehrfach ungesättigten Fettsäuren. Quellen: Pflanzenöle, Nüsse, Samen, Weizenkeime.' },
  k: { f: 'Wichtigster Mineralstoff innerhalb der Zellen. Steuert Nerven- und Muskelerregbarkeit, Herzrhythmus und Blutdruck.', lo: 'Muskelschwäche, Krämpfe, Verstopfung, Herzrhythmusstörungen. Meist durch Erbrechen, Durchfall oder Entwässerungsmittel, selten durch die Ernährung.', hi: 'Bei gesunden Nieren wird der Überschuss ausgeschieden. Bei Nierenerkrankungen oder bestimmten Medikamenten drohen Herzrhythmusstörungen.', note: 'Eine kaliumreiche Ernährung senkt den Blutdruck. Quellen: Gemüse, Kartoffeln, Hülsenfrüchte, Bananen, Trockenfrüchte, Nüsse.' },
  na: { f: 'Wichtigster Mineralstoff ausserhalb der Zellen. Reguliert Wasserhaushalt, Blutvolumen und Nervenleitung.', lo: 'Durch die Ernährung kaum möglich. Bei sehr starkem Schwitzen oder übermässigem Trinken kann der Natriumspiegel im Blut sinken (Hyponatriämie): Kopfschmerzen, Übelkeit, Verwirrtheit.', hi: 'Erhöht den Blutdruck und damit das Risiko für Schlaganfall und Herz-Kreislauf-Erkrankungen.', ul: '1500 mg Natrium als Schätzwert für eine angemessene Zufuhr. 2000 mg Natrium ≈ 5 g Salz.', note: 'Die App erfasst kein Salz, das du beim Kochen oder am Tisch hinzufügst. Der tatsächliche Wert liegt deshalb meist höher.' },
  cl: { f: 'Wasser- und Säure-Basen-Haushalt, Bestandteil der Magensäure.', lo: 'Selten, meist bei starkem Erbrechen.', hi: 'Siehe Salz (Natriumchlorid).' },
  ca: { f: 'Hauptbestandteil von Knochen und Zähnen. Wichtig für Muskelkontraktion, Nervenleitung und Blutgerinnung.', lo: 'Langfristig geringere Knochendichte und erhöhtes Osteoporoserisiko. Der Blutspiegel bleibt dabei meist normal, weil der Körper Calcium aus den Knochen holt.', hi: 'Vor allem durch Supplemente: Verstopfung, Nierensteine, Hyperkalzämie.', ul: 'EFSA: 2500 mg pro Tag.', note: 'Quellen: Milchprodukte, besonders Hartkäse, calciumreiches Mineralwasser (über 300 mg/l), Grünkohl, Brokkoli, Mandeln, calciumangereicherte Pflanzendrinks.' },
  mg: { f: 'Cofaktor von über 300 Enzymen. Energiestoffwechsel, Muskel- und Nervenfunktion, Knochen.', lo: 'Muskelkrämpfe (vor allem in den Waden), Muskelzucken, Müdigkeit, Reizbarkeit, Herzrhythmusstörungen.', hi: 'Aus Lebensmitteln unbedenklich. Supplemente verursachen ab etwa 250 mg Durchfall.', ul: 'EFSA: 250 mg pro Tag aus Supplementen (zusätzlich zur Nahrung).', note: 'Quellen: Vollkorn, Haferflocken, Hülsenfrüchte, Nüsse, Kürbis- und Sonnenblumenkerne, dunkle Schokolade, magnesiumreiches Mineralwasser.' },
  p: { f: 'Bestandteil von Knochen, Zähnen, DNA und ATP (Energieträger). Säure-Basen-Haushalt.', lo: 'Durch die Ernährung praktisch nicht möglich.', hi: 'Langfristig hohe Zufuhr aus Phosphat-Zusatzstoffen (Schmelzkäse, Wurst, Cola) wird mit Gefäss- und Knochenschäden in Verbindung gebracht, vor allem bei Nierenerkrankungen.' },
  fe: { f: 'Sauerstofftransport im Blut (Hämoglobin) und im Muskel (Myoglobin), Energiestoffwechsel, Immunsystem.', lo: 'Eisenmangel und später Anämie: Müdigkeit, Blässe, Leistungsabfall, Kurzatmigkeit bei Belastung, Konzentrationsstörungen, Kälteempfindlichkeit, Haarausfall, brüchige Nägel, eingerissene Mundwinkel. Frauen sind wegen der Menstruation häufiger betroffen.', hi: 'Aus Lebensmitteln selten. Supplemente können Übelkeit und Verstopfung verursachen. Bei erblicher Hämochromatose lagert sich Eisen in den Organen ab.', ul: 'EFSA (2024): sichere Zufuhr bis 40 mg pro Tag.', note: 'Eisen aus Fleisch und Fisch wird zu 15–35 % aufgenommen, pflanzliches Eisen nur zu 2–15 %. Vitamin C in derselben Mahlzeit verbessert die Aufnahme. Kaffee, Schwarztee und Calcium zur Mahlzeit hemmen sie. Die Speicher lassen sich über Ferritin im Blut prüfen.' },
  zn: { f: 'Bestandteil von über 300 Enzymen. Immunsystem, Wundheilung, Haut, Haare, Geschmack, Fruchtbarkeit.', lo: 'Infektanfälligkeit, schlechte Wundheilung, Haarausfall, Hautveränderungen, Geschmacks- und Riechstörungen.', hi: 'Nur durch Supplemente: Übelkeit. Langfristig behindert viel Zink die Kupferaufnahme (Kupfermangel, Anämie).', ul: 'EFSA: 25 mg pro Tag.', note: 'Phytat aus Vollkorn und Hülsenfrüchten hemmt die Aufnahme. Bei pflanzenbetonter Ernährung ist der Bedarf deshalb höher. Quellen: Fleisch, Käse, Kürbiskerne, Haferflocken, Linsen.' },
  i: { f: 'Bestandteil der Schilddrüsenhormone, die Stoffwechsel, Wachstum und Gehirnentwicklung steuern.', lo: 'Vergrösserte Schilddrüse (Kropf), Schilddrüsenunterfunktion: Müdigkeit, Kälteempfindlichkeit, Gewichtszunahme, Verstopfung, trockene Haut. In der Schwangerschaft gefährdet ein Mangel die Gehirnentwicklung des Kindes.', hi: 'Schilddrüsenfunktionsstörungen (Über- oder Unterfunktion), vor allem bei vorbestehender Schilddrüsenerkrankung.', ul: 'EFSA: 600 µg pro Tag.', note: 'In der Schweiz kommt Jod vor allem aus jodiertem Salz (25 mg/kg, also 5 g ≈ 125 µg). Jodsalz beim Kochen erfasst die App nicht. Weitere Quellen: Meeresfisch, Milchprodukte, Eier.' },
  se: { f: 'Bestandteil antioxidativer Enzyme (Glutathionperoxidasen). Schilddrüsenstoffwechsel, Immunsystem.', lo: 'Muskelschwäche, Störungen der Schilddrüsenfunktion, geschwächte Immunabwehr. In Gebieten mit extrem selenarmen Böden tritt eine Herzmuskelerkrankung auf (Keshan-Krankheit).', hi: 'Selenose: Haarausfall, brüchige Nägel, Knoblauchgeruch im Atem, Hautausschlag, Nervenschäden.', ul: 'EFSA (2023): 255 µg pro Tag.', note: 'Die Böden in der Schweiz und Europa sind selenarm. Paranüsse enthalten sehr viel, aber stark schwankend: höchstens 1–2 Stück pro Tag. Quellen: Fisch, Eier, Fleisch.' },
  salt: { f: 'Natriumchlorid. Lieferant von Natrium und Chlorid. In der Schweiz meist jodiert und fluoridiert.', hi: 'Erhöht den Blutdruck. Langfristig steigt das Risiko für Schlaganfall, Herz- und Nierenerkrankungen.', ul: 'WHO und BLV: höchstens 5 g pro Tag. In der Schweiz liegt der Durchschnitt bei etwa 9 g.', note: 'Salz, das du beim Kochen oder am Tisch hinzufügst, ist nicht erfasst. Der tatsächliche Wert liegt deshalb meist höher.' },
  water: { f: 'Lösungs- und Transportmittel, Temperaturregulation. Der Körper besteht zu 50–60 % aus Wasser.', lo: 'Schon bei 2 % Flüssigkeitsverlust: Kopfschmerzen, Müdigkeit, Konzentrationsstörungen, dunkler Urin, Verstopfung.', hi: 'Bei extremen Mengen (mehrere Liter in kurzer Zeit) Hyponatriämie.', note: 'Hier ist das Wasser aus allen Lebensmitteln und Getränken zusammengezählt. Richtwert für die Getränke allein: etwa 1,5 l pro Tag, bei Hitze und Sport mehr.' },
  alc: { f: 'Ethanol, 7 kcal pro Gramm. Kein Nährstoff, es gibt keinen Bedarf.', hi: 'Erhöht unter anderem das Risiko für Krebs (Brust, Darm, Leber, Speiseröhre), Leber- und Herzerkrankungen, Bluthochdruck und Abhängigkeit. Stört Schlaf und Regeneration.', ul: 'Es gibt keine risikofreie Menge. Weniger ist besser.' },
  caf: { f: 'Anregend auf das Nervensystem: steigert Wachheit und Konzentration und kann die Leistung im Ausdauersport verbessern. Wirkt etwa 3–6 Stunden.', lo: 'Kein Mangel möglich. Wer regelmässig Koffein trinkt und plötzlich aufhört, kann Entzugssymptome bekommen: Kopfschmerzen, Müdigkeit.', hi: 'Unruhe, Nervosität, Herzrasen, Schlafstörungen, Magenbeschwerden, Angstgefühle.', ul: 'EFSA: bis 400 mg pro Tag und bis 200 mg auf einmal unbedenklich, in der Schwangerschaft bis 200 mg pro Tag.', note: 'Die Koffeinwerte sind Schätzungen je Getränkeart: Espresso ca. 60–80 mg, Tasse Kaffee ca. 80–100 mg, Schwarztee ca. 40 mg, Cola (330 ml) ca. 33 mg.' },
};

/* Übliche Portionsgrössen (g) nach Kategorie der Schweizer Nährwertdatenbank */
function portionFor(f) {
  const c = norm(f.cat || ''), n = norm(f.name);
  if (/sauce|dressing|mayonnaise/.test(n)) return 20;
  if (/schale|pure\b|puree|konzentrat|kondensmilch|melasse|sirup|honig|konfit/.test(n)) return 20;
  if (/fette und ole/.test(c)) return 10;
  if (/getrocknet/.test(n) && /hulsenfruchte/.test(c)) return 60;
  if (/texturiert|mehl|getrocknet|pulver|dorr/.test(n)) return 30;
  if (/getranke|trinkwasser|mineralwasser/.test(c)) return 250;
  if (/ol\b|ole|oel/.test(n) && /fette und ole/.test(c)) return 10;
  if (/butter|margarine/.test(n)) return 10;
  if (/rahm/.test(n)) return 30;
  if (/nusse, samen/.test(c)) return 30;
  if (/kase/.test(c) || /kase/.test(n)) return 40;
  if (/joghurt|quark|skyr/.test(n)) return 180;
  if (/milch\b|milch\//.test(c) && /milch/.test(n)) return 200;
  if (/eier/.test(c)) return 60;
  if (/wurstwaren/.test(c)) return 50;
  if (/fisch|fleisch|innereien/.test(c)) return /leber|niere|herz|zunge|hirn/.test(n) ? 100 : 150;
  if (/brot|flocken|cerealien/.test(c)) return /flocken|musli|cerealien/.test(n) ? 50 : 80;
  if (/gekocht|zubereitet/.test(n)) return 200;
  if (/getreideprodukte|hulsenfruchte/.test(c)) return /kartoffel/.test(n) ? 200 : 60;
  if (/pflanzliche proteinlieferanten/.test(c)) return 120;
  if (/gemuse|fruchte/.test(c)) return /getrocknet|dorr/.test(n) ? 30 : 150;
  if (/susigkeiten|sussigkeiten|snacks/.test(c)) return 30;
  return 100;
}
const SRC_EXCL = /pulver|getrocknet, gemahlen|gewurz|kraut|rosmarin|thymian|oregano|basilikum|petersilie|schnittlauch|minze|melisse|dill|koriander|kresse|salbei|barlauch|liebstockel|alge|hefe|kleie|keim(?!ol)|backpulver|bouillon|instant|ersatz|energy/;
const _srcCache = {};
function topSources(k, limit = 8, plant = false) {
  const ck = k + (plant ? ':p' : ''); if (_srcCache[ck]) return _srcCache[ck];
  const out = []; const seen = new Set();
  for (const f of S.swiss) {
    if (!f.id.startsWith('ch:g')) continue;
    const c = norm(f.cat || ''), n = norm(f.name);
    if (/^gerichte|^verschiedenes|speziallebensmittel|alkoholhaltige/.test(c) || SRC_EXCL.test(n)) continue;
    if (plant && /fleisch|fisch|eier|milch|kase|wurst|innereien|blut/.test(c + ' ' + n)) continue;
    const v = f.per100[k]; if (!v) continue;
    const por = portionFor(f); const amt = v * por / 100;
    out.push({ f, por, amt });
  }
  out.sort((a, b) => b.amt - a.amt);
  const res = [];
  for (const x of out) { const key = norm(x.f.name).split(/[ ,(]/)[0]; if (seen.has(key)) continue; seen.add(key); res.push(x); if (res.length >= limit) break; }
  return (_srcCache[ck] = res);
}
function infoSheet(k, cur) {
  const nd = NUTR_BY[k], K0 = KNOW[k] || {}, R = refs()[k];
  const sec = (t, x, ic) => x ? `<div class="kb"><div class="kt">${ic ? `<span class="kdot" style="background:${ic}"></span>` : ''}${t}</div><div class="kx">${esc(x)}</div></div>` : '';
  const curH = cur != null && isFinite(cur) ? `<div class="card" style="padding:16px 18px"><div class="between"><div><div class="label">Heute bzw. ausgewählt</div><div style="font-size:26px;font-weight:500;margin-top:4px" class="num">${fmt(cur, 'auto')} <span class="small muted">${nd.unit}</span></div></div>${R ? `<div style="text-align:right"><div class="label">${R.max ? 'Obergrenze' : 'Referenz'}</div><div class="num" style="margin-top:4px">${fmt(R.v, 'auto')} ${nd.unit}</div><div class="small muted">${fmt(cur / R.v * 100)} %</div></div>` : ''}</div>${R ? `<div class="bar" style="margin-top:12px"><i style="width:${clamp(cur / R.v, 0, 1) * 100}%;background:${R.max ? (cur > R.v ? 'var(--rose)' : 'var(--mint)') : cur / R.v >= 1 ? 'var(--mint)' : cur / R.v >= .66 ? 'var(--butter)' : 'var(--peach)'}"></i></div>` : ''}</div>` : '';
  const showSrc = !['kcal', 'water', 'alc', 'caf', 'sugar', 'salt', 'na', 'cl', 'chol', 'sfa'].includes(k);
  let src = '';
  if (showSrc && S.swissReady) {
    const all = topSources(k), pl = topSources(k, 6, true);
    const plOnly = pl.filter(x => !all.includes(x) && !all.some(y => y.f === x.f));
    const list = [...all, ...plOnly]; infoSheet._list = list;
    const row = (x, i) => `<button class="res" data-a="infoAdd" data-i="${i}"><div class="n"><div class="a">${esc(x.f.name)}</div><div class="b">${x.por} ${x.f.isDrink ? 'ml' : 'g'} · ${fmt(x.f.per100[k], 'auto')} ${nd.unit}/100 g</div></div><div class="k" style="text-align:right"><b style="font-weight:500">${fmt(x.amt, 'auto')} ${nd.unit}</b>${R && !R.max ? `<div class="tiny muted">${fmt(x.amt / R.v * 100)} % der Referenz</div>` : ''}</div></button>`;
    src = `<div class="sec-t">Besonders reich daran · pro Portion</div>` + all.map((x, i) => row(x, i)).join('') + (plOnly.length ? `<div class="sec-t">Pflanzliche Quellen</div>` + plOnly.map((x, i) => row(x, all.length + i)).join('') : '') + `<p class="tiny muted" style="margin:8px 2px 0">Quelle: Schweizer Nährwertdatenbank. Portionen sind typische Mengen. Ein Tipp auf ein Lebensmittel trägt es ein.</p>`;
  }
  openSheet(nd.label, `${curH}
    ${sec('Funktion', K0.f)}${sec('Zu wenig', K0.lo, 'var(--peach)')}${sec('Zu viel', K0.hi, 'var(--rose)')}${sec('Obergrenze', K0.ul, 'var(--lav)')}${sec('Hinweis', K0.note, 'var(--mint)')}
    ${src}
    <p class="tiny muted" style="margin:16px 2px 0">Allgemeine Information auf Basis der D-A-CH-Referenzwerte und der EFSA-Obergrenzen. Ersetzt keine ärztliche Abklärung. Ein einzelner Tag erlaubt keine Aussage über einen Mangel.</p>`);
}

/* ---------- Symptomtracker ---------- */
const SYM_COL = ['var(--peach)', 'var(--mint)', 'var(--lav)', 'var(--sky)', 'var(--rose)', 'var(--butter)'];
const symList = () => S.settings.symptoms?.length ? S.settings.symptoms : ['Bauchschmerzen', 'Übelkeit', 'Kopfschmerzen'];
const symColor = t => SYM_COL[Math.max(0, symList().indexOf(t)) % SYM_COL.length];
function symptomsCard(d) {
  const L = (S.days[d]?.symptoms || []).slice().sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  return `<div class="card meal"><div class="hd"><span class="badge" style="background:var(--peach-s);color:var(--ink2)">${I('pulse')}</span><div class="t"><h3>Symptome</h3><div class="s">${L.length ? L.length + ' Eintr' + (L.length > 1 ? 'äge' : 'ag') : 'Keine Beschwerden erfasst'}</div></div></div>
    ${L.map(x => `<button class="item" data-a="editSym" data-id="${x.id}" style="width:100%;text-align:left"><span class="kdot" style="width:10px;height:10px;background:${symColor(x.type)}"></span><div class="n"><div class="a">${esc(x.type)}</div><div class="b">${x.time || ''}${x.note ? ' · ' + esc(x.note) : ''}</div></div><div class="r">${x.int}/10<div class="bar" style="width:54px;margin-top:5px"><i style="width:${x.int * 10}%;background:${symColor(x.type)}"></i></div></div></button>`).join('')}
    <button class="add" data-a="editSym">${I('plus')} Symptom erfassen</button></div>`;
}
function symSheet(id) {
  const D = day(S.date); const x = id ? D.symptoms?.find(y => y.id === id) : null;
  const types = symList(); const t0 = x?.type || types[0];
  const sh = openSheet(x ? 'Symptom bearbeiten' : 'Symptom erfassen', `
    <div class="chips" style="flex-wrap:wrap;margin-bottom:14px" id="symT">${types.map(t => `<button class="chip ${t === t0 ? 'on' : ''}" data-a="symType" data-t="${esc(t)}">${esc(t)}</button>`).join('')}<button class="chip" data-a="symNew">${I('plus').replace('<svg', '<svg width="14" height="14" style="margin-right:4px"')}Eigenes</button></div>
    <label class="field"><span>Intensität: <b id="symV">${x?.int ?? 5}</b> / 10</span><input type="range" min="1" max="10" step="1" id="symI" value="${x?.int ?? 5}" style="width:100%;accent-color:#1C1C21"></label>
    <div class="between small muted" style="margin:-6px 4px 14px"><span>1 kaum spürbar</span><span>10 stärkste vorstellbar</span></div>
    <label class="field"><span>Uhrzeit</span><input class="inp" type="time" id="symTm" value="${x?.time || nowHM()}"></label>
    <label class="field"><span>Notiz (optional)</span><input class="inp" id="symN" value="${esc(x?.note || '')}" placeholder="z. B. nach dem Mittagessen, Dauer 2 h"></label>
    <button class="btn full" data-a="saveSym">Speichern</button>
    ${x ? `<button class="btn danger full" style="margin-top:10px" data-a="delSym">${I('trash')} Löschen</button>` : ''}`);
  sh._sym = x; sh._type = t0;
  $('#symI', sh).addEventListener('input', e => { $('#symV', sh).textContent = e.target.value; });
}
function symAnalysis(all) {
  const types = new Set(symList()); for (const d of all) for (const x of S.days[d]?.symptoms || []) types.add(x.type);
  const rows = [...types].map(t => {
    const per = all.map(d => { const L = (S.days[d]?.symptoms || []).filter(x => x.type === t); return L.length ? Math.max(...L.map(x => x.int)) : 0; });
    const ints = all.flatMap(d => (S.days[d]?.symptoms || []).filter(x => x.type === t).map(x => x.int));
    return { t, per, days: per.filter(v => v > 0).length, n: ints.length, avg: ints.length ? ints.reduce((a, b) => a + b, 0) / ints.length : 0, max: Math.max(0, ...ints) };
  });
  const any = rows.some(r => r.n);
  const W = 340, cell = Math.min(14, W / all.length);
  const dots = r => `<svg class="chart" viewBox="0 0 ${W} 18">${r.per.map((v, i) => `<circle cx="${(i + .5) * (W / all.length)}" cy="9" r="${(cell / 2 - 1).toFixed(1)}" fill="${v ? symColor(r.t) : '#ECEBE7'}" opacity="${v ? (0.35 + v / 10 * 0.65).toFixed(2) : 1}"/>`).join('')}</svg>`;
  return `<div class="card"><div class="label">Symptome · alle Tage im Zeitraum</div>
    ${any ? rows.map(r => `<div class="nr"><div class="top2"><span><span class="kdot" style="background:${symColor(r.t)}"></span>${esc(r.t)}</span><span class="v">${r.days} / ${all.length} Tage<span class="muted">${r.n ? ` · Ø ${fmt(r.avg, 1)} · max ${r.max}` : ''}</span></span></div><div style="margin-top:6px">${dots(r)}</div></div>`).join('') + '<p class="tiny muted" style="margin:8px 2px 0">Jeder Punkt ist ein Tag. Je kräftiger die Farbe, desto höher die maximale Intensität. Symptome werden unabhängig von der Tagesbestätigung gezählt.</p>' : '<div class="empty">Im Zeitraum keine Symptome erfasst.</div>'}
    ${any ? symFoods(all) : ''}</div>`;
}
function symFoods(all) {
  // Lebensmittel, die an Tagen mit Symptomen häufiger vorkamen als an Tagen ohne (rein beschreibend)
  const withS = all.filter(d => (S.days[d]?.symptoms || []).length), without = all.filter(d => !(S.days[d]?.symptoms || []).length && eaten(d).length);
  if (withS.length < 2 || without.length < 2) return '<p class="tiny muted" style="margin:10px 2px 0">Ab mindestens 2 Tagen mit und 2 Tagen ohne Symptome werden hier Lebensmittel angezeigt, die an Symptomtagen häufiger gegessen wurden.</p>';
  const cnt = ds => { const m = {}; for (const d of ds) for (const nm of new Set(eaten(d).filter(e => e.meal !== 'drink' || e.dtype !== 'Wasser').map(e => e.name))) m[nm] = (m[nm] || 0) + 1; return m; };
  const a = cnt(withS), b = cnt(without);
  const L = Object.keys(a).map(nm => ({ nm, pa: a[nm] / withS.length, pb: (b[nm] || 0) / without.length })).filter(x => x.pa >= 0.5 && x.pa - x.pb >= 0.3).sort((x, y) => (y.pa - y.pb) - (x.pa - x.pb)).slice(0, 6);
  return `<div class="label" style="margin-top:16px">Häufiger an Symptomtagen</div>${L.length ? L.map(x => `<div class="nr"><div class="top2"><span>${esc(x.nm)}</span><span class="v">${fmt(x.pa * 100)} %<span class="muted"> vs. ${fmt(x.pb * 100)} %</span></span></div></div>`).join('') : '<p class="small muted" style="margin:6px 2px 0">Keine auffälligen Unterschiede.</p>'}
    <p class="tiny muted" style="margin:8px 2px 0">Anteil der Tage mit bzw. ohne Symptome, an denen das Lebensmittel gegessen wurde. Das ist ein Hinweis, kein Nachweis eines Zusammenhangs. Bei wiederkehrenden Beschwerden ärztlich abklären lassen.</p>`;
}


/* ---------- Assistent: Tagesanalyse, Muster, Übergabe an Claude ---------- */
const BENEFIT = {
  fiber: 'Fördert die Darmgesundheit und sättigt lange. Eine hohe Zufuhr ist mit einem tieferen Risiko für Darmkrebs, Typ-2-Diabetes und Herz-Kreislauf-Erkrankungen verbunden.',
  prot: 'Unterstützt Erhalt und Aufbau von Muskelmasse und sättigt gut.',
  omega3: 'Langkettige Omega-3-Fettsäuren (EPA/DHA) senken die Triglyceride und schützen Herz und Gefässe.',
  fe: 'Wichtig für den Sauerstofftransport. Viele Frauen sind mit Eisen knapp versorgt.',
  ca: 'Baustein für Knochen und Zähne, wichtig für die Knochendichte im Alter.',
  mg: 'Unterstützt Muskel- und Nervenfunktion und den Energiestoffwechsel.',
  vitC: 'Stärkt Immunsystem und Bindegewebe und verbessert die Aufnahme von pflanzlichem Eisen.',
  folate: 'Wichtig für Zellteilung und Blutbildung.',
  b12: 'Wichtig für Blutbildung und Nervensystem.',
  i: 'Nötig für die Schilddrüsenhormone, die den Stoffwechsel steuern.',
  zn: 'Unterstützt Immunsystem, Haut und Wundheilung.',
  se: 'Schützt die Zellen vor oxidativem Stress und unterstützt die Schilddrüse.',
  k: 'Wirkt dem Blutdruckanstieg durch Natrium entgegen.',
  vitE: 'Schützt die Zellmembranen vor Oxidation.',
  vitD: 'Unterstützt Knochen, Muskeln und Immunsystem und ist über die Nahrung schwer zu erreichen.',
  vitA: 'Wichtig für Sehen, Haut, Schleimhäute und Immunsystem.',
  water: 'Eine gute Flüssigkeitsversorgung unterstützt Konzentration, Leistungsfähigkeit und Verdauung.',
};
const PRIO = ['fiber', 'prot', 'omega3', 'fe', 'ca', 'mg', 'vitC', 'folate', 'b12', 'i', 'zn', 'se', 'k', 'vitE', 'vitA', 'vitD', 'water'];
const MICRO_SCORE = ['vitA', 'b1', 'b2', 'niacinEq', 'b6', 'folate', 'b12', 'panto', 'vitC', 'vitE', 'k', 'ca', 'mg', 'fe', 'zn', 'i', 'se'];
const firstSentence = s => (s || '').split(/(?<=\.)\s/)[0];
function isNatSugar(e) {
  const s = norm((e.sub || '') + ' ' + e.name);
  if (/gezuckert|schoko|kakao|vanille|sirup|honig|konfi|glace|dessert|fruchtjoghurt|fruchtquark|aromatisiert|eistee|limonade|cola|saft|nektar|smoothie|kondensmilch|riegel|musli|guetzli|kuchen/.test(s)) return false;
  return /milch|joghurt|quark|kefir|fruchte frisch|gemuse|\broh\b|nature/.test(s);
}
function contrib(entries, k, top = 3, filter) {
  const L = []; let tot = 0;
  for (const e of entries) { if (filter && !filter(e)) continue; const v = eVal(e, k); if (!v) continue; tot += v; const ex = L.find(x => x.name === e.name); if (ex) ex.v += v; else L.push({ name: e.name, v }); }
  L.sort((a, b) => b.v - a.v);
  return L.slice(0, top).map(x => ({ ...x, pct: tot ? x.v / tot : 0 }));
}
const shortName = n => n.split(',')[0].replace(/\s*\(.*?\)/g, '');
const fmtContrib = (L, unit) => L.map(x => `${shortName(x.name)} ${fmt(x.pct * 100)} %`).join(' · ');
function sourceTip(k) {
  if (!S.swissReady) return '';
  const a = topSources(k, 8), p = topSources(k, 6, true);
  const pick = [];
  const an = a.find(x => !/leber|niere|blut/.test(norm(x.f.name))); if (an) pick.push(an);
  for (const x of p) { if (pick.length >= 3) break; if (!pick.some(y => shortName(y.f.name) === shortName(x.f.name))) pick.push(x); }
  const u = NUTR_BY[k].unit;
  return pick.map(x => `${shortName(x.f.name)} (${x.por} g ≈ ${fmt(x.amt, 'auto')} ${u})`).join(', ');
}
function dayAnalysis(d) {
  const E = eaten(d); if (!E.length) return null;
  const T = totals(E), t = T.t, st = S.settings, R = refs();
  const pct = k => R[k] ? t[k] / R[k].v : null;
  const allMiss = k => T.miss[k] === T.n;
  const ml = E.filter(e => e.meal === 'drink').reduce((s, e) => s + drinkMl(e), 0);
  const freeSugar = E.filter(e => !isNatSugar(e)).reduce((s, e) => s + (eVal(e, 'sugar') || 0), 0);
  const sfaPct = t.kcal ? t.sfa * 9 / t.kcal : 0;
  const o3 = (t.epa || 0) + (t.dha || 0);
  // Punktzahl
  const lin = (dev, ok, zero) => clamp(1 - (dev - ok) / (zero - ok), 0, 1);
  const pE = st.kcal ? lin(Math.abs(t.kcal - st.kcal) / st.kcal, 0.05, 0.3) : 1;
  const pP = st.prot ? clamp(t.prot / st.prot, 0, 1) : 1;
  const pC = st.carb ? lin(Math.abs(t.carb - st.carb) / st.carb, 0.1, 0.5) : 1;
  const pF = st.fat ? lin(Math.abs(t.fat - st.fat) / st.fat, 0.1, 0.5) : 1;
  const mk = MICRO_SCORE.filter(k => R[k] && !allMiss(k));
  const pM = mk.length ? mk.reduce((s, k) => s + Math.min(1, t[k] / R[k].v), 0) / mk.length : 0;
  const pFi = clamp(t.fiber / (R.fiber?.v || 30), 0, 1);
  const pSu = lin(freeSugar, 50, 100), pSa = lin(t.salt, 5, 10), pSf = lin(sfaPct, 0.10, 0.20);
  const pW = st.water ? clamp(ml / st.water, 0, 1) : 1;
  const parts = [
    ['Energie im Zielbereich', pE * 20, 20], ['Makronährstoffe', pP * 10 + pC * 5 + pF * 5, 20], ['Vitamine & Mineralstoffe', pM * 25, 25],
    ['Nahrungsfasern', pFi * 10, 10], ['Zucker, Salz, gesättigte Fette', (pSu + pSa + pSf) * 5, 15], ['Flüssigkeit', pW * 10, 10],
  ];
  const score = Math.round(parts.reduce((s, p) => s + p[1], 0));
  const good = [], bad = [];
  // Stärken
  for (const k of PRIO) {
    if (good.length >= 4) break;
    if (k === 'omega3') { if (o3 >= 0.25) good.push({ t: 'Omega-3 (EPA + DHA)', v: `${fmt(o3 * 1000)} mg · Empfehlung 250 mg`, x: BENEFIT.omega3 }); continue; }
    if (k === 'water') { if (st.water && ml >= st.water) good.push({ t: 'Trinkziel erreicht', v: `${fmt(ml)} ml`, x: BENEFIT.water }); continue; }
    if (k === 'prot') { if (st.prot && t.prot >= st.prot * 0.95) good.push({ t: 'Protein', v: `${fmt(t.prot)} g · Ziel ${fmt(st.prot)} g`, x: BENEFIT.prot }); continue; }
    if (allMiss(k) || !R[k]) continue;
    if (pct(k) >= 1) good.push({ t: NUTR_BY[k].label, v: `${fmt(t[k], 'auto')} ${NUTR_BY[k].unit} · ${fmt(pct(k) * 100)} % der Referenz`, x: BENEFIT[k] || '', src: fmtContrib(contrib(E, k, 2)) });
  }
  if (freeSugar <= 25 && t.kcal > 800) good.push({ t: 'Wenig freier Zucker', v: `≈ ${fmt(freeSugar)} g`, x: 'Die WHO empfiehlt idealerweise unter 25 g freien Zucker pro Tag. Das schützt die Zähne und senkt die Energiedichte.' });
  // Kritisch: Energie & Makros
  if (st.kcal && Math.abs(t.kcal - st.kcal) / st.kcal > 0.15) {
    const over = t.kcal > st.kcal;
    bad.push({ t: over ? 'Energie über dem Ziel' : 'Energie deutlich unter dem Ziel', v: `${fmt(t.kcal)} kcal · Ziel ${fmt(st.kcal)} (${over ? '+' : ''}${fmt((t.kcal / st.kcal - 1) * 100)} %)`, x: over ? 'Ein anhaltender Überschuss führt zu Gewichtszunahme. Einzelne Tage sind über die Woche betrachtet weniger relevant.' : 'Ein grosses Defizit über längere Zeit kann zu Müdigkeit, Verlust von Muskelmasse, tieferer Knochendichte und Zyklusstörungen führen.', src: 'Grösste Quellen: ' + fmtContrib(contrib(E, 'kcal', 3)), tip: over ? `Portion der grössten Energiequelle (${shortName(contrib(E, 'kcal', 1)[0]?.name || '')}) etwas verkleinern.` : 'Eine zusätzliche proteinreiche Zwischenmahlzeit einplanen, z. B. Joghurt mit Nüssen.' });
  }
  if (st.prot && t.prot < st.prot * 0.8) bad.push({ t: 'Protein unter dem Ziel', v: `${fmt(t.prot)} g · Ziel ${fmt(st.prot)} g`, x: firstSentence(KNOW.prot.lo) + ' Protein sättigt zudem stärker als Kohlenhydrate und Fett.', tip: 'Zu jeder Mahlzeit eine Proteinquelle einbauen (Ziel etwa 20–30 g pro Mahlzeit), z. B. ' + sourceTip('prot') + '.' });
  // Begrenzer
  if (freeSugar > 50) {
    const L = contrib(E, 'sugar', 3, e => !isNatSugar(e));
    bad.push({ t: 'Viel freier Zucker', v: `≈ ${fmt(freeSugar)} g · max. 50 g (WHO)`, x: KNOW.sugar.hi, src: 'Hauptquellen: ' + fmtContrib(L), tip: `${shortName(L[0]?.name || '')} reduzieren oder eine ungezuckerte Variante wählen.` });
  }
  if (t.sugar > 90 && freeSugar <= 50) {
    const L = contrib(E, 'sugar', 2, isNatSugar);
    good.push({ t: 'Zucker überwiegend natürlich', v: `${fmt(t.sugar)} g gesamt, davon ≈ ${fmt(t.sugar - freeSugar)} g aus Milch, Obst oder Gemüse`, x: `Laktose aus Milch und Zucker aus ganzem Obst zählen nach WHO nicht zu den freien Zuckern. Diese Lebensmittel liefern zusätzlich Protein, Calcium, Fasern und Vitamine. Bei Milch gilt: Wenn du Kalorien sparen möchtest, ist sie ein Hebel (${fmtContrib(L)}).` });
  }
  if (t.salt > 5) bad.push({ t: 'Viel Salz', v: `${fmt(t.salt, 1)} g · max. 5 g`, x: KNOW.salt.hi, src: 'Hauptquellen: ' + fmtContrib(contrib(E, 'salt', 3)), tip: 'Verarbeitete Produkte wie Käse, Brot, Wurst und Fertiggerichte sind die grössten Quellen. Mit Kräutern würzen.' });
  if (sfaPct > 0.12) bad.push({ t: 'Viele gesättigte Fettsäuren', v: `${fmt(t.sfa)} g · ${fmt(sfaPct * 100)} % der Energie (Empfehlung unter 10 %)`, x: KNOW.sfa.hi, src: 'Hauptquellen: ' + fmtContrib(contrib(E, 'sfa', 3)), tip: 'Einen Teil von Butter, Rahm und Käse durch Raps- oder Olivenöl, Nüsse oder Samen ersetzen.' });
  if (t.caf > 400) bad.push({ t: 'Viel Koffein', v: `${fmt(t.caf)} mg · max. 400 mg`, x: KNOW.caf.hi, tip: 'Nach 14 Uhr auf koffeinfreie Getränke wechseln. Koffein kann den Schlaf noch 6 Stunden später stören.' });
  if (t.alc > 0) bad.push({ t: 'Alkohol', v: `${fmt(t.alc, 1)} g`, x: KNOW.alc.hi, tip: 'Alkoholfreie Alternativen wählen. Weniger ist immer besser.' });
  if (st.water && ml < st.water * 0.75) bad.push({ t: 'Wenig getrunken', v: `${fmt(ml)} ml · Ziel ${fmt(st.water)} ml`, x: KNOW.water.lo, tip: 'Eine Wasserflasche sichtbar hinstellen und zu jeder Mahlzeit ein Glas trinken.' });
  if (t.fiber < (R.fiber?.v || 30) * 0.66 && !allMiss('fiber')) bad.push({ t: 'Wenig Nahrungsfasern', v: `${fmt(t.fiber, 1)} g · Ziel 30 g`, x: firstSentence(KNOW.fiber.lo) + ' ' + KNOW.fiber.lo.split('. ').slice(1).join('. '), tip: 'Vollkorn statt Weissmehl, Hülsenfrüchte, Gemüse und Beeren, z. B. ' + sourceTip('fiber') + '.' });
  // Mikronährstoffe
  for (const k of PRIO) {
    if (['fiber', 'prot', 'water', 'omega3'].includes(k) || !R[k] || allMiss(k)) continue;
    const p = pct(k); if (p >= 0.66) continue;
    const nd = NUTR_BY[k];
    const item = { t: nd.label, v: `${fmt(t[k], 'auto')} ${nd.unit} · ${fmt(p * 100)} % der Referenz (${fmt(R[k].v, 'auto')} ${nd.unit})`, x: firstSentence(KNOW[k]?.lo), k };
    if (k === 'vitD') { item.x = 'Über die Nahrung sind 20 µg kaum erreichbar. Im Winter bildet die Haut in der Schweiz praktisch kein Vitamin D.'; item.tip = 'Fetter Fisch hilft (z. B. ' + sourceTip('vitD') + '). Ob du supplementieren solltest, kann eine Blutbestimmung (25-OH-Vitamin-D) klären.'; }
    else item.tip = 'Gute Quellen: ' + sourceTip(k) + '.';
    if (k === 'i') item.x += ' Jodsalz beim Kochen ist nicht erfasst, der Wert ist deshalb vermutlich unterschätzt.';
    if (k === 'fe') item.tip += ' Mit Vitamin C kombinieren und Kaffee oder Schwarztee nicht zur Mahlzeit trinken.';
    bad.push(item);
  }
  if (o3 < 0.1 && !allMiss('epa')) bad.push({ t: 'Kaum Omega-3 (EPA + DHA)', v: `${fmt(o3 * 1000)} mg · Empfehlung 250 mg/Tag`, x: firstSentence(KNOW.dha.lo), tip: '1–2 Portionen fetter Fisch pro Woche (Lachs, Sardinen, Hering) oder Algenöl. Pflanzlich liefern Leinsamen, Baumnüsse und Rapsöl die Vorstufe ALA.' });
  const quick = E.filter(e => e.abs).length + E.filter(e => !e.abs && e.per100 && e.per100.fe == null).length;
  const tomorrow = bad.filter(b => b.tip).slice(0, 3).map(b => `${b.t}: ${b.tip}`);
  return { score, parts, good, bad, tomorrow, quick, t, ml, freeSugar, confirmed: !!S.days[d]?.confirmed };
}
const scoreLabel = s => s >= 85 ? 'Sehr gut' : s >= 70 ? 'Gut' : s >= 50 ? 'Ausbaufähig' : 'Kritisch';
const scoreCol = s => s >= 85 ? 'var(--mint)' : s >= 70 ? 'var(--sky)' : s >= 50 ? 'var(--butter)' : 'var(--peach)';
function analysisHTML(d, compact) {
  const A = dayAnalysis(d);
  if (!A) return '<div class="card empty">Für diesen Tag sind noch keine gegessenen Einträge erfasst.</div>';
  const item = (b, col) => `<div class="ai"><div class="ait"><span class="kdot" style="background:${col}"></span><b>${esc(b.t)}</b></div><div class="aiv num">${esc(b.v)}</div>${b.x ? `<div class="aix">${esc(b.x)}</div>` : ''}${b.src ? `<div class="aix muted">${esc(b.src)}</div>` : ''}${b.tip ? `<div class="aitip">${I('spark').replace('<svg', '<svg width="14" height="14"')}<span>${esc(b.tip)}</span></div>` : ''}</div>`;
  return `
  <div class="card"><div class="between"><div><div class="label">Tagesbewertung${A.confirmed ? '' : ' · vorläufig (nicht bestätigt)'}</div><div class="big" style="margin-top:8px">${A.score}<span class="small muted" style="font-size:15px"> / 100</span></div><div style="margin-top:6px"><span class="pill" style="background:${scoreCol(A.score)};color:#1C1C21">${scoreLabel(A.score)}</span></div></div>
    <div>${ring(A.score / 100, 104, 9, scoreCol(A.score), `<text x="52" y="57" text-anchor="middle" font-size="15" fill="#1C1C21">${A.score}</text>`)}</div></div>
    <details style="margin-top:12px"><summary class="small muted">Zusammensetzung der Punktzahl</summary>${A.parts.map(([l, v, m]) => `<div class="nr"><div class="top2"><span>${l}</span><span class="v">${fmt(v, 1)} / ${m}</span></div><div class="bar"><i style="width:${v / m * 100}%;background:var(--lav)"></i></div></div>`).join('')}
    <p class="tiny muted" style="margin:8px 2px 0">Mikronährstoffe: Ø Erreichung der D-A-CH-Referenz (max. 100 % je Nährstoff, ohne Vitamin D). Zucker: geschätzter freier Zucker (ohne Laktose und ganzes Obst).</p></details>
    ${A.quick ? `<p class="tiny muted" style="margin:10px 2px 0">${A.quick} Einträge ohne vollständige Mikronährstoffdaten. Diese Werte sind deshalb eher unterschätzt.</p>` : ''}</div>
  <div class="card"><div class="label" style="margin-bottom:6px">Das war gut</div>${A.good.length ? A.good.map(b => item(b, 'var(--mint)')).join('') : '<p class="small muted">Noch keine Referenzwerte erreicht.</p>'}</div>
  <div class="card"><div class="label" style="margin-bottom:6px">Verbesserungspotenzial</div>${A.bad.length ? A.bad.slice(0, compact ? 4 : 6).map(b => item(b, b.k ? 'var(--peach)' : 'var(--rose)')).join('') : '<p class="small muted">Keine kritischen Werte.</p>'}${compact && A.bad.length > 4 ? `<p class="small muted" style="margin-top:8px">+ ${A.bad.length - 4} weitere im Assistenten</p>` : ''}${!compact && A.bad.length > 6 ? `<details style="margin-top:6px"><summary class="small muted" style="padding:8px 0">${A.bad.length - 6} weitere anzeigen</summary>${A.bad.slice(6).map(b => item(b, b.k ? 'var(--peach)' : 'var(--rose)')).join('')}</details>` : ''}</div>
  ${A.tomorrow.length ? `<div class="card" style="background:linear-gradient(130deg,var(--lav-s),#fff 75%)"><div class="label" style="margin-bottom:8px">Für morgen</div>${A.tomorrow.map((x, i) => `<div class="row" style="align-items:flex-start;gap:10px;padding:6px 0"><span class="num" style="font-family:var(--serif);font-size:18px;line-height:1.2">${i + 1}</span><span style="font-size:14.5px">${esc(x)}</span></div>`).join('')}</div>` : ''}
  <p class="tiny muted" style="margin:0 4px 14px">Automatische Auswertung auf Basis der D-A-CH-Referenzwerte, WHO- und EFSA-Empfehlungen. Ein einzelner Tag erlaubt keine Aussage über einen Mangel. Keine medizinische Diagnose.</p>`;
}

/* Ernährungsmuster */
function patterns() {
  const t0 = todayStr(); const all = daysBetween(addDays(t0, -29), t0);
  const D = all.filter(d => S.days[d]?.confirmed && eaten(d).length);
  const n = D.length; const out = [];
  if (n < 3) return { n, out };
  const st = S.settings;
  const avg = f => D.reduce((s, d) => s + f(d), 0) / n;
  const mealT = (d, m, k) => totals(eaten(d).filter(e => e.meal === m)).t[k];
  const kc = avg(d => totals(eaten(d)).t.kcal), cb = avg(d => totals(eaten(d)).t.carb);
  // Energie- und KH-Verteilung
  const share = [...MEALS, DRINK].map(m => ({ m, k: avg(d => mealT(d, m.k, 'kcal')), c: avg(d => mealT(d, m.k, 'carb')), p: avg(d => mealT(d, m.k, 'prot')) }));
  const topC = share.slice().sort((a, b) => b.c - a.c)[0];
  if (cb > 0) out.push({ ic: 'chart', t: `Die meisten Kohlenhydrate isst du ${{ breakfast: 'zum Frühstück', lunch: 'zum Mittagessen', dinner: 'zum Abendessen', snack: 'bei Snacks', drink: 'über Getränke' }[topC.m.k]}`, x: `Ø ${fmt(topC.c)} g, das sind ${fmt(topC.c / cb * 100)} % der täglichen Kohlenhydrate. Verteilung: ${share.filter(s => s.c > 0).map(s => `${s.m.label} ${fmt(s.c / cb * 100)} %`).join(', ')}.` });
  const dinner = share.find(s => s.m.k === 'dinner');
  if (kc && dinner.k / kc > 0.4) out.push({ ic: 'dinner', t: 'Kalorien stark auf den Abend konzentriert', x: `Ø ${fmt(dinner.k / kc * 100)} % der Energie stammen vom Abendessen. Eine gleichmässigere Verteilung kann Heisshunger am Abend reduzieren und die Sättigung über den Tag verbessern.` });
  const snack = share.find(s => s.m.k === 'snack');
  if (kc && snack.k / kc > 0.2) out.push({ ic: 'snack', t: 'Snacks machen einen grossen Anteil aus', x: `Ø ${fmt(snack.k)} kcal (${fmt(snack.k / kc * 100)} %) pro Tag stammen aus Snacks. Proteinreiche Snacks wie Joghurt, Nüsse oder Hüttenkäse sättigen länger.` });
  const bf = share.find(s => s.m.k === 'breakfast');
  if (bf.p < 20 && bf.k > 0) out.push({ ic: 'breakfast', t: 'Wenig Protein zum Frühstück', x: `Ø ${fmt(bf.p)} g. Etwa 20–30 g Protein pro Mahlzeit gelten als günstig für Sättigung und Muskelproteinsynthese, z. B. mit Skyr, Quark, Eiern oder Hüttenkäse.` });
  // Wochentag vs. Wochenende
  const we = D.filter(d => [0, 6].includes(parseYmd(d).getDay())), wd = D.filter(d => ![0, 6].includes(parseYmd(d).getDay()));
  if (we.length >= 2 && wd.length >= 2) {
    const a = we.reduce((s, d) => s + totals(eaten(d)).t.kcal, 0) / we.length, b = wd.reduce((s, d) => s + totals(eaten(d)).t.kcal, 0) / wd.length;
    if (Math.abs(a - b) / b > 0.15) out.push({ ic: 'cal', t: `Am Wochenende ${a > b ? 'mehr' : 'weniger'} Kalorien`, x: `Ø ${fmt(a)} kcal am Wochenende gegenüber ${fmt(b)} kcal unter der Woche (${a > b ? '+' : ''}${fmt((a / b - 1) * 100)} %).` });
  }
  // Wiederkehrend niedrige / gute Nährstoffe
  const R = refs();
  const lows = [], highs = [];
  for (const k of [...MICRO_SCORE, 'fiber']) {
    if (!R[k]) continue;
    const ds = D.filter(d => { const T = totals(eaten(d)); return T.miss[k] < T.n; }); if (ds.length < 3) continue;
    const low = ds.filter(d => totals(eaten(d)).t[k] < R[k].v * 0.66).length / ds.length;
    const ok = ds.filter(d => totals(eaten(d)).t[k] >= R[k].v).length / ds.length;
    if (low >= 0.7) lows.push(NUTR_BY[k].label); else if (ok >= 0.7) highs.push(NUTR_BY[k].label);
  }
  if (lows.length) out.push({ ic: 'list', t: 'Wiederkehrend knapp', x: `An über 70 % der Tage unter zwei Dritteln der Referenz: ${lows.join(', ')}. Tippe in der Nährwertliste auf den Nährstoff, um gute Lebensmittelquellen zu sehen.`, warn: true });
  if (highs.length) out.push({ ic: 'check', t: 'Zuverlässig gut gedeckt', x: highs.join(', ') + '.' });
  // Zuckerquellen
  const sugarSrc = {}; let fsTot = 0;
  for (const d of D) for (const e of eaten(d)) { if (isNatSugar(e)) continue; const v = eVal(e, 'sugar') || 0; fsTot += v; sugarSrc[shortName(e.name)] = (sugarSrc[shortName(e.name)] || 0) + v; }
  const fs = fsTot / n;
  if (fs > 25) { const top = Object.entries(sugarSrc).sort((a, b) => b[1] - a[1]).slice(0, 3); out.push({ ic: 'flame', t: `Ø ≈ ${fmt(fs)} g freier Zucker pro Tag`, x: `Grösste Quellen: ${top.map(([nm, v]) => `${nm} (${fmt(v / fsTot * 100)} %)`).join(', ')}. Die WHO empfiehlt höchstens 50 g, idealerweise unter 25 g.`, warn: fs > 50 }); }
  // Häufigste Lebensmittel
  const freq = {}; for (const d of D) for (const nm of new Set(eaten(d).filter(e => e.meal !== 'drink').map(e => shortName(e.name)))) freq[nm] = (freq[nm] || 0) + 1;
  const fr = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (fr.length) out.push({ ic: 'list', t: 'Am häufigsten gegessen', x: fr.map(([nm, c]) => `${nm} (${c}×)`).join(', ') + '. Abwechslung erhöht die Chance, alle Mikronährstoffe zu decken.' });
  // Koffein spät
  const late = D.filter(d => eaten(d).some(e => e.meal === 'drink' && (eVal(e, 'caf') || 0) > 20 && (e.time || '') >= '15:00')).length;
  if (late / n > 0.3) out.push({ ic: 'drink', t: 'Koffein am Nachmittag oder Abend', x: `An ${late} von ${n} Tagen nach 15 Uhr. Die Halbwertszeit von Koffein beträgt etwa 3–6 Stunden. Spätes Koffein kann die Schlafqualität verringern.` });
  // Trinken
  if (st.water) { const reach = D.filter(d => eaten(d).filter(e => e.meal === 'drink').reduce((s, e) => s + drinkMl(e), 0) >= st.water).length; out.push({ ic: 'drink', t: `Trinkziel an ${reach} von ${n} Tagen erreicht`, x: `Ø ${fmt(avg(d => eaten(d).filter(e => e.meal === 'drink').reduce((s, e) => s + drinkMl(e), 0)))} ml pro Tag.`, warn: reach / n < 0.5 }); }
  // Energie vs. Ziel
  if (st.kcal) out.push({ ic: 'flame', t: `Ø ${fmt(kc)} kcal pro bestätigtem Tag`, x: `Das sind ${fmt(kc / st.kcal * 100)} % deines Ziels von ${fmt(st.kcal)} kcal. Grundlage: ${n} bestätigte Tage in den letzten 30 Tagen.` });
  return { n, out };
}

/* Übergabe an Claude */
function buildPrompt(q) {
  const st = S.settings, R = refs(); const t0 = todayStr();
  const days = daysBetween(addDays(t0, -13), t0).filter(d => S.days[d] && (S.days[d].entries.length || S.days[d].symptoms?.length));
  let s = `${q.trim() || 'Analysiere meine Ernährung und gib mir konkrete Verbesserungsvorschläge.'}\n\n`;
  s += `Kontext: Daten aus meiner persönlichen Ernährungs-App (Nährwerte aus der Schweizer Nährwertdatenbank, Referenzwerte D-A-CH). Bitte antworte präzise, wissenschaftlich fundiert und auf Deutsch. Nur bestätigte Tage (✓) sind vollständig getrackt.\n`;
  s += `Profil: ${st.sex === 'm' ? 'männlich' : 'weiblich'}, ${st.age} Jahre. Ziele: ${st.kcal} kcal, Protein ${st.prot} g, KH ${st.carb} g, Fett ${st.fat} g, Trinken ${st.water} ml.\n\nLetzte 14 Tage:\n`;
  for (const d of days) {
    const E = eaten(d), t = totals(E).t, ml = E.filter(e => e.meal === 'drink').reduce((a, e) => a + drinkMl(e), 0);
    s += `${fullDate(d)} ${S.days[d].confirmed ? '✓' : '(nicht bestätigt)'} | ${fmt(t.kcal)} kcal | P ${fmt(t.prot)} | KH ${fmt(t.carb)} | F ${fmt(t.fat)} | Zucker ${fmt(t.sugar)} | Fasern ${fmt(t.fiber)} | Getränke ${fmt(ml)} ml\n`;
    for (const m of [...MEALS, DRINK]) { const L = E.filter(e => e.meal === m.k); if (L.length) s += `  ${m.label}: ${L.map(e => `${shortName(e.name)} ${e.amount ? fmt(e.amount, 'auto') + ' ' + (e.unit === 'portion' ? 'Port.' : e.unit) : fmt(eVal(e, 'kcal')) + ' kcal'}${e.time && m.k === 'drink' ? ' ' + e.time : ''}`).join(', ')}\n`; }
    const sy = S.days[d].symptoms || []; if (sy.length) s += `  Symptome: ${sy.map(x => `${x.type} ${x.int}/10 ${x.time || ''}${x.note ? ' (' + x.note + ')' : ''}`).join(', ')}\n`;
  }
  const C = days.filter(d => S.days[d].confirmed && eaten(d).length);
  if (C.length) {
    s += `\nØ Mikronährstoffe der ${C.length} bestätigten Tage (% der Referenz):\n`;
    s += MICRO_SCORE.concat(['vitD', 'fiber']).filter(k => R[k]).map(k => `${NUTR_BY[k].label} ${fmt(C.reduce((a, d) => a + totals(eaten(d)).t[k], 0) / C.length / R[k].v * 100)} %`).join(', ') + '\n';
  }
  const A = dayAnalysis(t0); if (A) s += `\nAutomatische Tagesanalyse heute: ${A.score}/100. Kritisch: ${A.bad.map(b => b.t).join(', ') || '–'}.\n`;
  return s;
}
function copyText(txt) {
  const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta);
  ta.select(); ta.setSelectionRange(0, txt.length); let ok = false; try { ok = document.execCommand('copy'); } catch { } ta.remove();
  if (!ok && navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => { });
  return ok;
}
const ASK = ['Was kann ich bei Heisshunger (Cravings) tun?', 'Welche Muster siehst du in meiner Ernährung?', 'Was sollte ich morgen essen, um meine Nährstofflücken zu schliessen?', 'Bewerte meine letzte Woche.', 'Gibt es Zusammenhänge zwischen meinem Essen und meinen Symptomen?'];
function viewAsst() {
  const d = S.asstDate || todayStr(); const P = patterns();
  return `
  <div class="top"><div><div class="label">Persönlich</div><h1 style="margin-top:6px">Assistent</h1></div></div>
  <div class="between" style="margin:0 0 12px"><button class="iconbtn" data-a="asstDay" data-n="-1">${I('left')}</button><div style="text-align:center"><div class="label">Tagesanalyse</div><div style="font-family:var(--serif);font-size:18px;margin-top:2px">${d === todayStr() ? 'Heute' : longDate(d)}</div></div><button class="iconbtn" data-a="asstDay" data-n="1" ${d >= todayStr() ? 'style="opacity:.3;pointer-events:none"' : ''}>${I('right')}</button></div>
  ${analysisHTML(d)}
  <h2 style="margin:18px 4px 10px">Ernährungsmuster</h2>
  <div class="card">${P.n < 3 ? `<div class="empty">Muster werden ab 3 bestätigten Tagen in den letzten 30 Tagen erkannt (aktuell ${P.n}).</div>` : P.out.map(p => `<div class="ai"><div class="ait"><span class="badge" style="width:30px;height:30px;border-radius:10px;background:${p.warn ? 'var(--peach-s)' : 'var(--fill)'}">${I(p.ic).replace('<svg', '<svg width="16" height="16"')}</span><b>${esc(p.t)}</b></div><div class="aix">${esc(p.x)}</div></div>`).join('') + `<p class="tiny muted" style="margin:10px 2px 0">Grundlage: ${P.n} bestätigte Tage der letzten 30 Tage.</p>`}</div>
  <h2 style="margin:18px 4px 10px">Frage stellen</h2>
  <div class="card">
    <div class="chips" style="flex-wrap:wrap;margin-bottom:12px">${ASK.map((q, i) => `<button class="chip" data-a="askPick" data-i="${i}" style="white-space:normal;text-align:left">${esc(q)}</button>`).join('')}</div>
    <textarea class="inp" id="askQ" placeholder="Eigene Frage, z. B. «Warum habe ich abends so oft Lust auf Süsses?»" style="min-height:90px"></textarea>
    <button class="btn full" style="margin-top:12px" data-a="askClaude">${I('spark')} An Claude übergeben</button>
    <p class="small muted" style="margin:10px 4px 0">Kopiert deine Frage zusammen mit einer Zusammenfassung der letzten 14 Tage (Einträge, Nährwerte, Symptome) und öffnet Claude. Falls das Textfeld dort leer ist: lange tippen → «Einsetzen».</p>
    <button class="linkbtn" data-a="askPreview" style="margin-top:6px">Übergebene Daten ansehen</button>
  </div>`;
}

/* ---------- Ansicht: Tag ---------- */
function greet() { const h = new Date().getHours(); return h < 11 ? 'Guten Morgen' : h < 17 ? 'Guten Tag' : 'Guten Abend'; }
function viewDay() {
  const d = S.date, D = S.days[d] || { entries: [], notes: [] }, st = S.settings, isToday = d === todayStr(), isFuture = d > todayStr();
  const tot = totals(eaten(d)).t; const plan = totals(planned(d)).t; const hasPlan = planned(d).length > 0;
  const left = st.kcal - tot.kcal;
  // Wochenleiste
  const ws = weekStart(d); let week = '';
  for (let i = 0; i < 7; i++) {
    const x = addDays(ws, i), X = S.days[x];
    const cls = ['wd', x === d ? 'sel' : '', x === todayStr() ? 'today' : '', X?.confirmed ? 'ok' : '', X?.entries?.some(e => !e.planned) ? 'has' : '', X?.entries?.length && X.entries.every(e => e.planned) ? 'plan' : ''].join(' ');
    week += `<button class="${cls}" data-a="goDate" data-d="${x}"><span class="dn">${WD[i]}</span><span class="c">${parseYmd(x).getDate()}</span></button>`;
  }
  const macro = (k, label, col) => { const v = tot[k], g = st[k] || 0; return `<button class="mini" data-a="dayNutr"><div class="v">${fmt(v)}<span class="small muted"> / ${fmt(g)} g</span></div><div class="l">${label}</div><div class="ring">${ring(g ? v / g : 0, 54, 6, col, `<text x="27" y="31" text-anchor="middle" font-size="11" fill="#4A4A52">${g ? fmt(v / g * 100) : 0}%</text>`)}</div></button>`; };
  let meals = '';
  for (const m of MEALS) meals += mealCard(d, m);
  meals += drinkCard(d);
  const greetLine = isToday ? `${greet()}${st.name ? ', ' + esc(st.name) : ''}` : isFuture ? 'Planung' : 'Rückblick';
  return `
  <div class="top">
    <div><div class="label">${greetLine}</div><h1 style="margin-top:6px">${isToday ? 'Heute' : longDate(d).split(',')[0]}</h1><div class="sub">${longDate(d)}${isFuture ? ' · geplant' : ''}</div></div>
    <div class="row">${!isToday ? `<button class="iconbtn" data-a="goDate" data-d="${todayStr()}" aria-label="Heute">${I('day')}</button>` : ''}<button class="iconbtn" data-a="tab" data-v="cal" aria-label="Kalender">${I('cal')}</button></div>
  </div>
  <div class="week"><button class="nav" data-a="shiftWeek" data-n="-7">${I('left')}</button><div class="days">${week}</div><button class="nav" data-a="shiftWeek" data-n="7">${I('right')}</button></div>
  <button class="card kcal" data-a="dayNutr" style="width:100%;text-align:left">
    <div><div class="big">${fmt(Math.abs(left))}</div><div class="muted" style="margin-top:8px">${left >= 0 ? 'kcal übrig' : 'kcal über dem Ziel'}</div>
      <div class="meta"><span>Gegessen <b>${fmt(tot.kcal)}</b></span><span>Ziel <b>${fmt(st.kcal)}</b></span></div>
      ${hasPlan ? `<div class="meta"><span>Geplant <b>${fmt(plan.kcal)}</b> kcal</span></div>` : ''}</div>
    <div>${dotRing(st.kcal ? tot.kcal / st.kcal : 0, left < 0)}</div>
  </button>
  <div class="grid3">${macro('prot', 'Protein', 'var(--rose)')}${macro('carb', 'Kohlenhydrate', 'var(--peach)')}${macro('fat', 'Fett', 'var(--sky)')}</div>
  <button class="card flat between" data-a="dayNutr" style="width:100%;padding:14px 18px"><span class="row"><span class="badge" style="background:var(--lav-s);color:#5B4A9E">${I('spark')}</span><span style="text-align:left"><div>Vitamine & Mineralstoffe</div><div class="small muted">Alle Nährwerte des Tages</div></span></span><span class="chev">${I('right')}</span></button>
  ${hasPlan ? `<div class="card flat between" style="padding:14px 18px"><div><div>${planned(d).length} geplante Einträge</div><div class="small muted">${fmt(plan.kcal)} kcal noch nicht als gegessen markiert</div></div><button class="btn sm soft" data-a="eatAll">Alle gegessen</button></div>` : ''}
  ${meals}
  ${symptomsCard(d)}
  ${confirmCard(d)}
  ${notesCard(d)}
  `;
}
function entryLine(e) {
  const k = eVal(e, 'kcal');
  const amt = e.abs && !e.amount ? 'Schnelleintrag' : `${fmt(e.amount, 'auto')} ${e.unit === 'portion' ? 'Port.' : e.unit}`;
  const macros = ['prot', 'carb', 'fat'].map((x, i) => { const v = eVal(e, x); return v == null ? null : `${['P', 'KH', 'F'][i]} ${fmt(v, 1)}`; }).filter(Boolean).join(' · ');
  return `<div class="item ${e.planned ? 'planned' : ''}">
    <button class="chk ${e.planned ? 'plan' : 'on'}" data-a="toggleEaten" data-id="${e.id}" aria-label="gegessen">${e.planned ? '' : I('check', 2.2)}</button>
    <button class="n" data-a="editEntry" data-id="${e.id}" style="text-align:left"><div class="a">${esc(e.name)}</div><div class="b">${e.meal === 'drink' && e.time ? e.time + ' · ' : ''}${amt}${macros ? ' · ' + macros : ''}</div></button>
    <div class="r">${fmt(k)}<div class="b">kcal</div></div></div>`;
}
function mealCard(d, m) {
  const es = (S.days[d]?.entries || []).filter(e => e.meal === m.k);
  const t = totals(es.filter(e => !e.planned)).t;
  return `<div class="card meal">
    <div class="hd"><span class="badge" style="background:var(--${m.c}-s);color:var(--ink2)">${I(m.icon)}</span>
      <button class="t" data-a="mealNutr" data-m="${m.k}" style="text-align:left"><h3>${m.label}</h3><div class="s">${es.length ? `P ${fmt(t.prot)} · KH ${fmt(t.carb)} · F ${fmt(t.fat)} g` : 'Noch nichts erfasst'}</div></button>
      <div class="k"><b>${fmt(t.kcal)}</b><div class="small muted">kcal</div></div>
      <button class="iconbtn" style="width:34px;height:34px;box-shadow:none;background:var(--fill)" data-a="mealMenu" data-m="${m.k}" aria-label="Optionen">${I('more')}</button></div>
    ${es.map(entryLine).join('')}
    <button class="add" data-a="addFood" data-m="${m.k}">${I('plus')} Lebensmittel hinzufügen</button></div>`;
}
function drinkCard(d) {
  const es = (S.days[d]?.entries || []).filter(e => e.meal === 'drink').sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const done = es.filter(e => !e.planned);
  const ml = done.reduce((s, e) => s + drinkMl(e), 0), goal = S.settings.water || 0;
  const t = totals(done).t;
  return `<div class="card meal">
    <div class="hd"><span class="badge" style="background:var(--sky-s);color:var(--ink2)">${I('drink')}</span>
      <button class="t" data-a="mealNutr" data-m="drink" style="text-align:left"><h3>Getränke</h3><div class="s">${fmt(ml)} / ${fmt(goal)} ml${t.caf ? ` · Koffein ${fmt(t.caf)} mg` : ''}</div></button>
      <div class="k"><b>${fmt(t.kcal)}</b><div class="small muted">kcal</div></div>
      <button class="iconbtn" style="width:34px;height:34px;box-shadow:none;background:var(--fill)" data-a="mealMenu" data-m="drink" aria-label="Optionen">${I('more')}</button></div>
    <div class="bar" style="margin:4px 0 10px"><i style="width:${goal ? clamp(ml / goal, 0, 1) * 100 : 0}%;background:var(--sky)"></i></div>
    ${es.map(entryLine).join('')}
    <button class="add" data-a="addFood" data-m="drink">${I('plus')} Getränk hinzufügen</button></div>`;
}
function confirmCard(d) {
  const D = S.days[d];
  if (d > todayStr()) return '';
  if (D?.confirmed) {
    const at = D.confirmedAt ? new Date(D.confirmedAt) : null;
    return `<button class="card confirm ok" data-a="confirmSheet" style="width:100%;text-align:left"><span class="ic" style="background:var(--lav);color:#fff">${I('check', 2.2)}</span><div style="flex:1"><h3>Tag bestätigt</h3><div class="small muted">Vollständig und korrekt getrackt${at ? ' · ' + pad(at.getHours()) + ':' + pad(at.getMinutes()) : ''}</div></div></button>`;
  }
  return `<div class="card confirm"><span class="ic" style="background:var(--lav-s);color:#5B4A9E">${I('shield')}</span><div style="flex:1"><h3>Tag bestätigen</h3><div class="small muted">Erst bestätigte Tage zählen in der Analyse.</div></div><button class="btn sm" data-a="confirmSheet">Bestätigen</button></div>`;
}
function notesCard(d) {
  const notes = S.days[d]?.notes || [];
  return `<div class="card meal"><div class="hd"><span class="badge" style="background:var(--rose-s);color:var(--ink2)">${I('note')}</span><div class="t"><h3>Notizen & Bilder</h3><div class="s">${notes.length ? notes.length + ' Notiz' + (notes.length > 1 ? 'en' : '') : 'Rezeptideen, Gedanken, Fotos'}</div></div></div>
    ${notes.map(n => `<button class="note" data-a="editNote" data-id="${n.id}" style="display:block;width:100%;text-align:left">${n.text ? `<div class="txt">${esc(n.text)}</div>` : ''}${n.photos?.length ? `<div class="thumbs">${n.photos.map(p => `<img data-photo="${p}" alt="">`).join('')}</div>` : ''}</button>`).join('')}
    <button class="add" data-a="editNote">${I('plus')} Notiz hinzufügen</button></div>`;
}

/* ---------- Ansicht: Kalender ---------- */
function viewCal() {
  const [y, m] = S.calMonth.split('-').map(Number);
  const first = `${y}-${pad(m)}-01`; const start = weekStart(first);
  const last = ymd(new Date(y, m, 0));
  let cells = WD.map(w => `<div class="h">${w}</div>`).join('');
  let c = start; const td = todayStr();
  let conf = 0, sum = 0;
  for (let i = 0; i < 42; i++) {
    const X = S.days[c]; const out = c < first || c > last;
    const k = X ? totals(X.entries.filter(e => !e.planned)).t.kcal : 0;
    const hasE = X?.entries?.some(e => !e.planned); const onlyPlan = X?.entries?.length && !hasE;
    if (!out && X?.confirmed) { conf++; sum += k; }
    const cls = ['d', out ? 'out' : '', c === td ? 'today' : '', X?.confirmed ? 'ok' : hasE ? 'has' : onlyPlan ? 'plan' : ''].join(' ');
    cells += `<button class="${cls}" data-a="goDate" data-d="${c}">${X?.symptoms?.length ? '<span class="symdot"></span>' : ''}${parseYmd(c).getDate()}${hasE ? `<span class="kc">${fmt(k)}</span>` : onlyPlan ? '<span class="kc">geplant</span>' : ''}</button>`;
    c = addDays(c, 1);
    if (i >= 34 && c > last && (i + 1) % 7 === 0) break;
  }
  return `
  <div class="top"><div><div class="label">Übersicht</div><h1 style="margin-top:6px">Kalender</h1></div></div>
  <div class="card">
    <div class="between" style="margin-bottom:12px"><button class="iconbtn" data-a="shiftMonth" data-n="-1">${I('left')}</button><h2>${MON[m - 1]} ${y}</h2><button class="iconbtn" data-a="shiftMonth" data-n="1">${I('right')}</button></div>
    <div class="cal">${cells}</div>
    <div class="legend" style="margin-top:14px"><span><i style="background:var(--lav-s);border:1.5px solid var(--lav)"></i>bestätigt</span><span><i style="border:1.5px dashed #CFCDC6"></i>erfasst, nicht bestätigt</span><span><i style="border:1.5px dotted var(--lav)"></i>geplant</span><span><i style="background:var(--peach);border-radius:50%"></i>Symptome</span></div>
  </div>
  <div class="grid2"><div class="mini"><div class="v">${conf}</div><div class="l">bestätigte Tage</div></div><div class="mini"><div class="v">${conf ? fmt(sum / conf) : '–'}</div><div class="l">Ø kcal (bestätigt)</div></div></div>
  <button class="btn sec full" style="margin-top:12px" data-a="anaMonth">Monatsanalyse öffnen</button>`;
}

/* ---------- Ansicht: Analyse ---------- */
function periodPresets() {
  const t = todayStr(), ws = weekStart(t), m0 = t.slice(0, 8) + '01';
  const pm = parseYmd(m0); pm.setMonth(pm.getMonth() - 1); const pm0 = ymd(pm); const pmEnd = addDays(m0, -1);
  return [['Diese Woche', ws, addDays(ws, 6)], ['Letzte Woche', addDays(ws, -7), addDays(ws, -1)], ['7 Tage', addDays(t, -6), t], ['30 Tage', addDays(t, -29), t], ['Dieser Monat', m0, ymd(new Date(pm.getFullYear(), pm.getMonth() + 2, 0))], ['Letzter Monat', pm0, pmEnd]];
}
function viewAna() {
  if (!S.period) { const p = periodPresets()[0]; S.period = { from: p[1], to: p[2] }; }
  const { from, to } = S.period; const st = S.settings, R = refs();
  const all = daysBetween(from, to); const conf = all.filter(d => S.days[d]?.confirmed);
  const n = conf.length;
  const presets = periodPresets().map(p => `<button class="chip ${p[1] === from && p[2] === to ? 'on' : ''}" data-a="setPeriod" data-f="${p[1]}" data-t="${p[2]}">${p[0]}</button>`).join('');
  let h = `
  <div class="top"><div><div class="label">Statistik</div><h1 style="margin-top:6px">Analyse</h1></div></div>
  <div class="chips" style="margin-bottom:12px">${presets}</div>
  <div class="card flat" style="padding:14px">
    <div class="grid2"><label class="field" style="margin:0"><span>Von</span><input class="inp" type="date" value="${from}" data-in="periodFrom"></label><label class="field" style="margin:0"><span>Bis</span><input class="inp" type="date" value="${to}" data-in="periodTo"></label></div>
    <div class="between" style="margin-top:12px"><span class="small muted">${fullDate(from)} – ${fullDate(to)} · ${all.length} Tage</span><span class="pill" style="background:var(--lav-s);color:#4B3C8A">${n} / ${all.length} bestätigt</span></div>
  </div>`;
  if (!n) return h + symAnalysis(all) + `<div class="card empty">Im gewählten Zeitraum gibt es keine bestätigten Tage.<br><span class="small">Unbestätigte Tage werden nicht berücksichtigt.</span></div>`;
  const T = {}; for (const d of conf) T[d] = totals(eaten(d));
  const avg = k => conf.reduce((s, d) => s + T[d].t[k], 0) / n;
  const anyMiss = k => conf.some(d => T[d].miss[k] > 0 && T[d].miss[k] < T[d].n);
  const allMiss = k => conf.every(d => T[d].n === 0 || T[d].miss[k] === T[d].n);
  const short = all.length > 14 ? d => String(parseYmd(d).getDate()) : d => WD[(parseYmd(d).getDay() + 6) % 7] + ' ' + parseYmd(d).getDate();
  const series = k => all.map(d => ({ label: short(d), v: S.days[d]?.confirmed ? T[d].t[k] : null }));
  const aK = avg('kcal');
  // Kalorien
  h += `<div class="card"><div class="between"><div><div class="label">Kalorien · Ø pro bestätigtem Tag</div><div class="big" style="font-size:40px;margin-top:8px">${fmt(aK)}<span class="small muted" style="font-size:14px"> kcal</span></div></div><span class="pill">${st.kcal ? fmt(aK / st.kcal * 100) + ' % vom Ziel' : ''}</span></div>
    <div style="margin-top:14px">${barChart(series('kcal'), { color: 'var(--peach)', goal: st.kcal, goalLabel: 'Ziel' })}</div>
    <div class="legend"><span><i style="background:var(--peach)"></i>bestätigt</span><span><i style="border:1px dashed #BDBBB4"></i>nicht bestätigt (nicht gewertet)</span></div></div>`;
  // Energiebilanz
  const pk = from + '_' + to; const tdee = S.tdee[pk] ?? null;
  const sumK = conf.reduce((s, d) => s + T[d].t.kcal, 0);
  h += `<div class="card"><div class="label">Energiebilanz</div>
    <label class="field" style="margin:10px 0 6px"><span>TDEE für diesen Zeitraum (kcal/Tag)</span><input class="inp" inputmode="numeric" placeholder="${st.lastTdee ? 'zuletzt ' + st.lastTdee : 'z. B. 2200'}" value="${tdee ?? ''}" data-in="tdee" data-k="${pk}"></label>
    ${tdee ? (() => { const def = tdee * n - sumK; return `<div class="grid2" style="margin-top:10px"><div class="mini" style="box-shadow:none;background:var(--fill)"><div class="v">${fmt(Math.abs(def))}</div><div class="l">kcal ${def >= 0 ? 'Defizit' : 'Überschuss'} gesamt</div></div><div class="mini" style="box-shadow:none;background:var(--fill)"><div class="v">${fmt(Math.abs(def / n))}</div><div class="l">kcal ${def >= 0 ? 'Defizit' : 'Überschuss'} Ø / Tag</div></div></div>
      <p class="small muted" style="margin:10px 2px 0">Berechnung: TDEE × ${n} bestätigte Tage − ${fmt(sumK)} kcal aufgenommen. Entspricht rechnerisch ≈ ${fmt(Math.abs(def) / 7700, 2)} kg Fettgewebe (Näherung 7'700 kcal/kg).</p>`; })() : '<p class="small muted" style="margin:4px 2px 0">Gib deinen TDEE ein, um Defizit bzw. Überschuss zu berechnen. Gewertet werden nur bestätigte Tage.</p>'}
  </div>`;
  // Makros
  const aP = avg('prot'), aC = avg('carb'), aF = avg('fat'), aA = avg('alc'), aFi = avg('fiber');
  const eP = aP * 4, eC = aC * 4, eF = aF * 9, eA = aA * 7, eFi = aFi * 2, eT = eP + eC + eF + eA + eFi || 1;
  const mrow = (l, v, g, col) => `<div class="nr"><div class="top2"><span>${l}</span><span class="v">${fmt(v, 1)} g${g ? `<span class="muted"> / ${fmt(g)} g · ${fmt(v / g * 100)} %</span>` : ''}</span></div>${g ? `<div class="bar"><i style="width:${clamp(v / g, 0, 1) * 100}%;background:${col}"></i></div>` : ''}</div>`;
  h += `<div class="card"><div class="label">Makronährstoffe · Ø pro Tag</div>
    ${mrow('Protein', aP, st.prot, 'var(--rose)')}${mrow('Kohlenhydrate', aC, st.carb, 'var(--peach)')}${mrow('Fett', aF, st.fat, 'var(--sky)')}
    <div class="label" style="margin-top:16px">Energieanteile</div>
    <div style="display:flex;height:12px;border-radius:8px;overflow:hidden;margin-top:8px">${[[eP, 'var(--rose)'], [eC, 'var(--peach)'], [eF, 'var(--sky)'], [eFi, 'var(--mint)'], [eA, 'var(--lav)']].map(([v, c]) => `<i style="width:${v / eT * 100}%;background:${c}"></i>`).join('')}</div>
    <div class="legend"><span><i style="background:var(--rose)"></i>Protein ${fmt(eP / eT * 100)} %</span><span><i style="background:var(--peach)"></i>KH ${fmt(eC / eT * 100)} %</span><span><i style="background:var(--sky)"></i>Fett ${fmt(eF / eT * 100)} %</span>${eFi ? `<span><i style="background:var(--mint)"></i>Fasern ${fmt(eFi / eT * 100)} %</span>` : ''}${eA ? `<span><i style="background:var(--lav)"></i>Alkohol ${fmt(eA / eT * 100)} %</span>` : ''}</div>
    <p class="tiny muted" style="margin:8px 2px 0">Umrechnung: Protein und KH 4, Fett 9, Alkohol 7, Nahrungsfasern 2 kcal/g.</p></div>`;
  // Mahlzeitenverteilung
  const mk = [...MEALS, DRINK].map(m => ({ m, v: conf.reduce((s, d) => s + totals(eaten(d).filter(e => e.meal === m.k)).t.kcal, 0) / n }));
  const mMax = Math.max(1, ...mk.map(x => x.v));
  h += `<div class="card"><div class="label">Kalorien nach Mahlzeit · Ø pro Tag</div>${mk.map(({ m, v }) => `<div class="nr"><div class="top2"><span>${m.label}</span><span class="v">${fmt(v)} kcal<span class="muted"> · ${fmt(v / (aK || 1) * 100)} %</span></span></div><div class="bar"><i style="width:${v / mMax * 100}%;background:var(--${m.c})"></i></div></div>`).join('')}</div>`;
  // Nährstoffverlauf
  const nk = S.anaNutr; const nd = NUTR_BY[nk]; const ref = R[nk];
  h += `<div class="card"><div class="label">Verlauf eines Nährstoffs</div>
    <select class="inp" style="margin:10px 0 12px" data-in="anaNutr">${NUTR.map(([k, l, u]) => `<option value="${k}" ${k === nk ? 'selected' : ''}>${l} (${u})</option>`).join('')}</select>
    ${allMiss(nk) ? '<div class="empty">Für diesen Nährstoff liegen im Zeitraum keine Daten vor.</div>' : `<div class="between"><div><span class="big" style="font-size:30px">${fmt(avg(nk), 'auto')}</span> <span class="muted">${nd.unit} Ø/Tag${anyMiss(nk) ? '<span class="inc"></span>' : ''}</span></div>${ref ? `<span class="pill">${ref.max ? 'max ' : 'Ziel '}${fmt(ref.v, 'auto')} ${nd.unit}</span>` : ''}</div>
    <div style="margin-top:12px">${barChart(series(nk), { color: nk === 'prot' ? 'var(--rose)' : nk === 'fat' ? 'var(--sky)' : nk === 'carb' ? 'var(--peach)' : 'var(--lav)', goal: ref?.v, goalLabel: ref?.max ? 'max' : 'Ziel' })}</div>`}
  </div>`;
  // Mikronährstoffe
  const tt = { t: {}, miss: {}, n: 1 };
  tt.n = 2; for (const k of KEYS) { tt.t[k] = avg(k); tt.miss[k] = allMiss(k) ? 2 : anyMiss(k) ? 1 : 0; }
  let micro = nutrTable(tt, { skipMain: true });
  h += `<div class="card"><div class="label">Vitamine & Mineralstoffe · Ø pro Tag</div>${micro}
    <p class="tiny muted" style="margin:8px 2px 0">Referenz: D-A-CH-Referenzwerte (${st.sex === 'm' ? 'männlich' : 'weiblich'}, ${st.age} J.), gerundet. Salz max. 5 g, Zucker max. 50 g (≈10 % Energie), Koffein max. 400 mg (EFSA).</p></div>`;
  // Trinken
  const dml = d => eaten(d).filter(e => e.meal === 'drink').reduce((s, e) => s + drinkMl(e), 0);
  const aMl = conf.reduce((s, d) => s + dml(d), 0) / n;
  const types = {}; for (const d of conf) for (const e of eaten(d).filter(e => e.meal === 'drink')) { const t = e.dtype || 'Sonstiges'; types[t] = (types[t] || 0) + drinkMl(e); }
  const tSum = Object.values(types).reduce((a, b) => a + b, 0) || 1;
  const cafDays = conf.map(d => T[d].t.caf); const cafMax = Math.max(0, ...cafDays);
  h += `<div class="card"><div class="label">Trinkanalyse</div>
    <div class="grid2" style="margin:10px 0 14px"><div class="mini" style="box-shadow:none;background:var(--sky-s)"><div class="v">${fmt(aMl)}</div><div class="l">ml Ø pro Tag${st.water ? ` · ${fmt(aMl / st.water * 100)} % vom Ziel` : ''}</div></div><div class="mini" style="box-shadow:none;background:var(--fill)"><div class="v">${fmt(avg('caf'))}</div><div class="l">mg Koffein Ø · max ${fmt(cafMax)}</div></div></div>
    ${barChart(all.map(d => ({ label: short(d), v: S.days[d]?.confirmed ? dml(d) : null })), { color: 'var(--sky)', goal: st.water, goalLabel: 'Ziel', h: 130 })}
    <div class="label" style="margin-top:16px">Nach Getränkeart · gesamt</div>
    ${Object.keys(types).length ? Object.entries(types).sort((a, b) => b[1] - a[1]).map(([t, v]) => `<div class="nr"><div class="top2"><span>${t}</span><span class="v">${fmt(v)} ml<span class="muted"> · ${fmt(v / tSum * 100)} % · Ø ${fmt(v / n)} ml/Tag</span></span></div><div class="bar"><i style="width:${v / tSum * 100}%;background:${DTYPE_COL[t]}"></i></div></div>`).join('') : '<div class="empty">Keine Getränke erfasst.</div>'}
    <p class="tiny muted" style="margin:8px 2px 0">Koffeinwerte sind Schätzwerte pro Getränkeart (nicht in der Schweizer Nährwertdatenbank enthalten).</p></div>`;
  h += symAnalysis(all);
  return h;
}

/* ---------- Ansicht: Einstellungen ---------- */
function viewSet() {
  const s = S.settings;
  const inp = (k, label, mode = 'numeric', ph = '') => `<label class="field"><span>${label}</span><input class="inp" inputmode="${mode}" value="${esc(s[k] ?? '')}" placeholder="${ph}" data-set="${k}" ${mode === 'numeric' ? 'data-num="1"' : ''}></label>`;
  return `
  <div class="top"><div><div class="label">Persönlich</div><h1 style="margin-top:6px">Einstellungen</h1></div></div>
  <div class="card"><h3 style="margin-bottom:12px">Profil</h3>${inp('name', 'Name', 'text', 'Olivia')}</div>
  <div class="card"><h3 style="margin-bottom:12px">Tagesziele</h3>
    ${inp('kcal', 'Kalorien (kcal)')}<div class="grid3" style="box-shadow:none;margin:0">${inp('prot', 'Protein (g)')}${inp('carb', 'KH (g)')}${inp('fat', 'Fett (g)')}</div>
    <p class="small muted" style="margin:0 4px 12px">Makros entsprechen ${fmt((s.prot || 0) * 4 + (s.carb || 0) * 4 + (s.fat || 0) * 9)} kcal.</p>
    ${inp('water', 'Trinkziel (ml)')}</div>
  <div class="card"><h3 style="margin-bottom:12px">Referenzwerte Mikronährstoffe</h3>
    <div class="grid2"><label class="field"><span>Geschlecht</span><select class="inp" data-set="sex"><option value="f" ${s.sex === 'f' ? 'selected' : ''}>weiblich</option><option value="m" ${s.sex === 'm' ? 'selected' : ''}>männlich</option></select></label>
    <label class="field"><span>Altersgruppe</span><select class="inp" data-set="age">${['15-18', '19-24', '25-50', '51-64', '65+'].map(a => `<option ${s.age === a ? 'selected' : ''}>${a}</option>`).join('')}</select></label></div>
    <button class="btn sec full" data-a="refSheet">Zielwerte einzeln anpassen</button>
    <p class="small muted" style="margin:10px 4px 0">Grundlage: D-A-CH-Referenzwerte (DGE/ÖGE/SGE), gerundet.</p></div>
  <div class="card"><h3 style="margin-bottom:12px">Tagesbestätigung</h3>
    <label class="field"><span>Bestätigungsabfrage beim Öffnen ab</span><input class="inp" type="time" value="${s.remind}" data-set="remind"></label>
    <p class="small muted" style="margin:0 4px">Öffnest du die App nach dieser Uhrzeit und ist der Tag noch nicht bestätigt, erscheint die Bestätigung automatisch. Die Mitteilung um 21:00 richtest du in der App «Kurzbefehle» ein (Automation → Tageszeit → «Mitteilung anzeigen»).</p></div>
  <div class="card"><h3 style="margin-bottom:12px">Symptome</h3>
    <div class="chips" style="flex-wrap:wrap">${symList().map(t => `<button class="chip" data-a="rmSymType" data-t="${esc(t)}">${esc(t)} ${I('x').replace('<svg', '<svg width="12" height="12" style="margin-left:6px"')}</button>`).join('')}<button class="chip" data-a="addSymType">${I('plus').replace('<svg', '<svg width="14" height="14" style="margin-right:4px"')}Hinzufügen</button></div>
    <p class="small muted" style="margin:10px 4px 0">Entfernen betrifft nur die Auswahlliste. Bereits erfasste Einträge bleiben erhalten.</p></div>
  <div class="card"><h3 style="margin-bottom:12px">Datenquellen</h3>
    <p class="small muted" style="margin:0 4px 12px">Schweizer Nährwertdatenbank V 7.1 (offline, ${S.swiss.length} Lebensmittel) · Open Food Facts · USDA FoodData Central.</p>
    ${inp('usdaKey', 'USDA-API-Schlüssel (optional)', 'text', 'leer = DEMO_KEY (begrenzt)')}
    <p class="small muted" style="margin:0 4px">Kostenloser Schlüssel: api.data.gov/signup. Ohne Schlüssel sind nur wenige USDA-Suchen pro Stunde möglich.</p></div>
  <div class="card"><h3 style="margin-bottom:12px">Eigene Lebensmittel</h3>
    ${S.customFoods.length ? S.customFoods.map(f => `<div class="item"><div class="n"><div class="a">${esc(f.name)}</div><div class="b">${fmt(f.per100.kcal)} kcal / 100 ${f.isDrink ? 'ml' : 'g'}</div></div><button class="iconbtn" style="width:34px;height:34px" data-a="editOwn" data-id="${f.id}">${I('edit')}</button></div>`).join('') : '<p class="small muted" style="margin:0 4px">Noch keine.</p>'}
    <button class="add" data-a="newOwn">${I('plus')} Neues Lebensmittel</button></div>
  <div class="card"><h3 style="margin-bottom:12px">Daten</h3>
    <p class="small muted" style="margin:0 4px 12px">Alle Daten liegen nur auf diesem Gerät. Exportiere regelmässig eine Sicherung (inkl. Fotos).</p>
    <div class="grid2"><button class="btn sec" data-a="exportData">${I('down')} Exportieren</button><label class="btn sec">${I('up')} Importieren<input type="file" accept="application/json,.json" hidden data-in="importData"></label></div>
    <p class="tiny muted" style="margin:12px 4px 0" id="storeInfo"></p></div>
  <p class="tiny muted" style="text-align:center">Nutri ${VERSION}</p>`;
}

/* ---------- Rendering ---------- */
function render() {
  const v = S.view;
  $('#app').innerHTML = v === 'day' ? viewDay() : v === 'cal' ? viewCal() : v === 'ana' ? viewAna() : v === 'asst' ? viewAsst() : viewSet();
  const tabs = [['day', 'Tag', 'day'], ['cal', 'Kalender', 'cal'], ['ana', 'Analyse', 'chart'], ['asst', 'Assistent', 'spark'], ['set', 'Profil', 'set']];
  $('#tabbar').innerHTML = tabs.map(([k, l, ic]) => `<button class="tab ${v === k ? 'on' : ''}" data-a="tab" data-v="${k}">${I(ic)}<span>${l}</span></button>`).join('');
  hydratePhotos($('#app'));
  if (v === 'set') storeInfo();
}
const photoCache = {};
async function hydratePhotos(root) {
  for (const img of $$('img[data-photo]', root)) {
    const id = img.dataset.photo;
    if (!photoCache[id]) photoCache[id] = await DB.get('photo:' + id);
    if (photoCache[id]) img.src = photoCache[id];
  }
}
async function storeInfo() {
  const el = $('#storeInfo'); if (!el || !navigator.storage?.estimate) return;
  const e = await navigator.storage.estimate(); const p = await navigator.storage.persisted?.();
  el.textContent = `Belegt: ${fmt((e.usage || 0) / 1048576, 1)} MB · Dauerhafter Speicher: ${p ? 'ja' : 'nein'}`;
}

/* ---------- Sheets: Lebensmittel hinzufügen ---------- */
let ctx = null;
function addFoodSheet(meal) {
  ctx = { date: S.date, meal, q: '', local: [], off: null, usda: null, offErr: null, usdaErr: null };
  const isDrink = meal === 'drink';
  openSheet(isDrink ? 'Getränk hinzufügen' : MEAL_BY[meal].label, `
    <div class="search">${I('search')}<input class="inp" id="q" placeholder="${isDrink ? 'Getränk suchen' : 'Lebensmittel suchen'}" autocomplete="off" enterkeyhint="search" data-in="q"></div>
    <div class="chips" style="margin:12px 0 4px"><button class="chip" data-a="quickEntry">${I('bolt').replace('<svg', '<svg width="15" height="15" style="margin-right:5px"')}Schnelleintrag</button><button class="chip" data-a="newOwn">${I('plus').replace('<svg', '<svg width="15" height="15" style="margin-right:5px"')}Eigenes ${isDrink ? 'Getränk' : 'Lebensmittel'}</button></div>
    <div id="sres"></div>`, { onClose: () => { ctx = null; }, onMount: sh => { renderResults(); setTimeout(() => $('#q', sh)?.focus(), 300); } });
}
function resItem(f, list, i) {
  const k = f.per100?.kcal;
  return `<button class="res" data-a="pick" data-l="${list}" data-i="${i}"><div class="n"><div class="a">${esc(f.name)}</div><div class="b">${srcBadge(f.src)}${esc(f.sub || '')}</div></div><div class="k">${fmt(k)} kcal<div class="tiny muted" style="text-align:right">/100 ${f.isDrink ? 'ml' : 'g'}</div></div></button>`;
}
function renderResults() {
  const el = $('#sres'); if (!el) return;
  const isDrink = ctx.meal === 'drink';
  if (!ctx.q.trim()) {
    let h = '';
    if (isDrink) {
      const picks = ['Trinkwasser (Mittelwert Schweiz)', 'Kaffee, schwarz, ungezuckert', 'Espresso crème, ungezuckert', 'Milchkaffee, ungezuckert', 'Cappuccino (ohne Schokoladenpulver), ungezuckert', 'Tee, ungezuckert'];
      ctx.quick = picks.map(n => S.swiss.find(f => f.name === n)).filter(Boolean);
      h += `<div class="sec-t">Schnellauswahl</div>` + ctx.quick.map((f, i) => resItem(f, 'quick', i)).join('');
    }
    ctx.rec = S.recents.filter(f => isDrink ? f.isDrink : true).slice(0, 25);
    if (ctx.rec.length) h += `<div class="sec-t">Zuletzt verwendet</div>` + ctx.rec.map((f, i) => resItem(f, 'rec', i)).join('');
    if (!h) h = `<div class="empty">Suche in der Schweizer Nährwertdatenbank.<br>Mit «Online suchen» zusätzlich in Open Food Facts und USDA.</div>`;
    el.innerHTML = h; return;
  }
  ctx.local = searchLocal(ctx.q);
  let h = `<div class="sec-t">Schweizer Nährwertdatenbank${S.customFoods.length ? ' & eigene' : ''}</div>`;
  h += ctx.local.length ? ctx.local.map((f, i) => resItem(f, 'local', i)).join('') : '<div class="empty small">Keine Treffer.</div>';
  if (ctx.off === null && ctx.usda === null && !ctx.loading) h += `<button class="btn sec full" style="margin-top:14px" data-a="online">${I('search')} Online suchen</button><p class="tiny muted" style="text-align:center;margin:6px 0 0">Open Food Facts (Markenprodukte) · USDA</p>`;
  if (ctx.loading || ctx.off || ctx.offErr) {
    h += `<div class="sec-t">Open Food Facts · Markenprodukte</div>`;
    h += ctx.offErr ? `<div class="empty small">Nicht erreichbar (${esc(ctx.offErr)}).</div>` : ctx.off ? (ctx.off.length ? ctx.off.map((f, i) => resItem(f, 'off', i)).join('') : '<div class="empty small">Keine Treffer.</div>') : '<div class="empty"><span class="spin"></span></div>';
    h += `<div class="sec-t">USDA · englische Suchbegriffe</div>`;
    h += ctx.usdaErr ? `<div class="empty small">Nicht erreichbar (${esc(ctx.usdaErr)}).</div>` : ctx.usda ? (ctx.usda.length ? ctx.usda.map((f, i) => resItem(f, 'usda', i)).join('') : '<div class="empty small">Keine Treffer (englisch suchen, z. B. «oats»).</div>') : '<div class="empty"><span class="spin"></span></div>';
  }
  el.innerHTML = h;
}
async function onlineSearch() {
  const q = ctx.q.trim(); if (!q) return;
  const my = ctx; my.loading = true; my.off = my.usda = null; my.offErr = my.usdaErr = null; renderResults();
  const a = searchOFF(q).then(r => { my.off = r; }).catch(e => { my.offErr = e.message || 'Fehler'; });
  const b = searchUSDA(q).then(r => { my.usda = r; }).catch(e => { my.usdaErr = e.message || 'Fehler'; });
  a.finally(() => ctx === my && renderResults()); b.finally(() => ctx === my && renderResults());
  await Promise.allSettled([a, b]); my.loading = false; if (ctx === my) renderResults();
}

/* Menge wählen / Eintrag bearbeiten */
function amountSheet(food, entry, o = {}) {
  const isEdit = !!entry;
  const date = entry ? S.date : ctx.date;
  const meal0 = entry ? entry.meal : ctx.meal;
  const isDrink = meal0 === 'drink' || food.isDrink;
  const units = ['g']; if (isDrink || food.density) units.push('ml'); if (food.portion) units.push('portion');
  const unit0 = entry ? entry.unit : o.unit || (meal0 === 'drink' ? 'ml' : food.portion ? 'portion' : 'g');
  const amt0 = entry ? entry.amount : o.amount || (meal0 === 'drink' ? 250 : food.portion ? 1 : 100);
  const isPlanned = entry ? entry.planned : date > todayStr();
  const mealOpts = [...MEALS, DRINK].map(m => `<option value="${m.k}" ${m.k === meal0 ? 'selected' : ''}>${m.label}</option>`).join('');
  const sh = openSheet(isEdit ? 'Eintrag bearbeiten' : 'Menge', `
    <div class="card flat" style="padding:14px 16px"><div class="small muted">${srcBadge(food.src)}${esc(food.sub || '')}</div><div style="font-family:var(--serif);font-size:19px;margin-top:6px">${esc(food.name)}</div></div>
    <div class="grid2"><label class="field"><span>Menge</span><input class="inp" id="am" inputmode="decimal" value="${amt0}"></label>
    <label class="field"><span>Einheit</span><select class="inp" id="un">${units.map(u => `<option value="${u}" ${u === unit0 ? 'selected' : ''}>${u === 'portion' ? `Portion (${food.portion} g)` : u}</option>`).join('')}</select></label></div>
    <div class="grid2"><label class="field"><span>Mahlzeit</span><select class="inp" id="ml">${mealOpts}</select></label>
    <label class="field" id="tmw"><span>Uhrzeit</span><input class="inp" type="time" id="tm" value="${entry?.time || nowHM()}"></label></div>
    <label class="row" style="margin:2px 4px 14px;gap:10px"><input type="checkbox" id="pl" ${isPlanned ? 'checked' : ''} style="width:20px;height:20px;accent-color:#BCAAF0"> <span>Geplant (noch nicht gegessen)</span></label>
    <div id="prev"></div>
    <button class="btn full" data-a="saveAmount" style="margin-top:14px">${isEdit ? 'Speichern' : 'Hinzufügen'}</button>
    ${isEdit ? `<div class="grid2" style="margin-top:10px"><button class="btn sec" data-a="dupEntry">${I('copy')} Kopieren nach…</button><button class="btn danger" data-a="delEntry">${I('trash')} Löschen</button></div>` : ''}
  `);
  sh._food = food; sh._entry = entry; sh._date = date;
  const upd = () => {
    const grams = gramsOf(food, num($('#am', sh).value) || 0, $('#un', sh).value);
    const e = { per100: food.per100, grams };
    const t = totals([e]);
    $('#tmw', sh).style.visibility = $('#ml', sh).value === 'drink' ? 'visible' : 'hidden';
    $('#prev', sh).innerHTML = `<div class="card" style="margin:0"><div class="between"><div><div class="big" style="font-size:36px">${fmt(t.t.kcal)}</div><div class="small muted">kcal · ${fmt(grams, 'auto')} g</div></div>
      <div style="text-align:right;font-size:13.5px;line-height:1.7"><div><span class="muted">Protein</span> ${fmt(t.t.prot, 1)} g</div><div><span class="muted">KH</span> ${fmt(t.t.carb, 1)} g</div><div><span class="muted">Fett</span> ${fmt(t.t.fat, 1)} g</div></div></div>
      <details style="margin-top:10px"><summary class="small muted">Alle Nährwerte</summary>${nutrTable(t, { skipMain: true })}</details></div>`;
  };
  ['am', 'un', 'ml'].forEach(id => $('#' + id, sh).addEventListener('input', upd));
  upd();
}
function gramsOf(food, amount, unit) {
  if (unit === 'ml') return amount * (food.density || 1);
  if (unit === 'portion') return amount * (food.portion || 100);
  return amount;
}
function saveAmount() {
  const sh = topSheet(); const food = sh._food; let entry = sh._entry; const date = sh._date;
  const amount = num($('#am', sh).value); if (!amount || amount <= 0) return toast('Bitte eine Menge eingeben');
  const unit = $('#un', sh).value, meal = $('#ml', sh).value;
  const grams = gramsOf(food, amount, unit);
  const D = day(date);
  const data = {
    meal, amount, unit, grams, planned: $('#pl', sh).checked,
    time: meal === 'drink' ? $('#tm', sh).value : (entry?.time || null),
    ml: (meal === 'drink' || food.isDrink) ? (unit === 'ml' ? amount : grams / (food.density || 1)) : null,
    dtype: food.dtype || (meal === 'drink' ? drinkTypeGuess(food.name, food.cat || '') : null),
  };
  if (entry) Object.assign(entry, data);
  else { entry = { id: uid(), name: food.name, sub: food.sub || '', src: food.src, foodId: food.id, per100: food.per100, density: food.density || null, portion: food.portion || null, isDrink: !!food.isDrink, ...data }; D.entries.push(entry); pushRecent(food); }
  saveDay(date); closeSheet(true); render(); toast(sh._entry ? 'Gespeichert' : 'Hinzugefügt');
}
function findEntry(id) { const D = S.days[S.date]; return D?.entries.find(e => e.id === id); }
function editEntry(id) {
  const e = findEntry(id); if (!e) return;
  if (e.abs) return quickSheet(e);
  const food = { id: e.foodId, name: e.name, sub: e.sub, src: e.src, per100: e.per100, density: e.density, portion: e.portion, isDrink: e.isDrink || e.meal === 'drink', dtype: e.dtype };
  amountSheet(food, e);
}

/* Schnelleintrag (Notfall: Name + kcal) */
function quickSheet(entry) {
  const meal = entry ? entry.meal : ctx.meal; const a = entry?.abs || {};
  const date = entry ? S.date : ctx.date;
  const sh = openSheet(entry ? 'Schnelleintrag bearbeiten' : 'Schnelleintrag', `
    <p class="small muted" style="margin:0 4px 14px">Für Lebensmittel ohne Datenbankeintrag. Nur Name und Kalorien sind nötig; fehlende Nährwerte werden als «nicht erfasst» gewertet, nicht als 0.</p>
    <label class="field"><span>Bezeichnung</span><input class="inp" id="qn" value="${esc(entry?.name || ctx?.q || '')}" placeholder="z. B. Gipfeli vom Bäcker"></label>
    <label class="field"><span>Kalorien (kcal)</span><input class="inp" id="qk" inputmode="decimal" value="${a.kcal ?? ''}"></label>
    <div class="grid3" style="margin:0"><label class="field"><span>Protein g</span><input class="inp" id="qp" inputmode="decimal" value="${a.prot ?? ''}" placeholder="optional"></label><label class="field"><span>KH g</span><input class="inp" id="qc" inputmode="decimal" value="${a.carb ?? ''}" placeholder="optional"></label><label class="field"><span>Fett g</span><input class="inp" id="qf" inputmode="decimal" value="${a.fat ?? ''}" placeholder="optional"></label></div>
    <div class="grid2"><label class="field"><span>Mahlzeit</span><select class="inp" id="qm">${[...MEALS, DRINK].map(m => `<option value="${m.k}" ${m.k === meal ? 'selected' : ''}>${m.label}</option>`).join('')}</select></label>
    <label class="field"><span>Menge ml (bei Getränken)</span><input class="inp" id="qml" inputmode="decimal" value="${entry?.ml ?? ''}" placeholder="optional"></label></div>
    <div class="grid2"><label class="field"><span>Uhrzeit</span><input class="inp" type="time" id="qt" value="${entry?.time || nowHM()}"></label>
    <label class="field"><span>Getränkeart</span><select class="inp" id="qd">${DTYPES.map(t => `<option ${t === (entry?.dtype || 'Sonstiges') ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
    <label class="row" style="margin:2px 4px 14px;gap:10px"><input type="checkbox" id="qpl" ${(entry ? entry.planned : date > todayStr()) ? 'checked' : ''} style="width:20px;height:20px;accent-color:#BCAAF0"> <span>Geplant (noch nicht gegessen)</span></label>
    <button class="btn full" data-a="saveQuick">${entry ? 'Speichern' : 'Hinzufügen'}</button>
    ${entry ? `<button class="btn danger full" style="margin-top:10px" data-a="delEntry">${I('trash')} Löschen</button>` : ''}`);
  sh._entry = entry; sh._date = date;
}
function saveQuick() {
  const sh = topSheet(); const name = $('#qn', sh).value.trim(); const kcal = num($('#qk', sh).value);
  if (!name || kcal == null) return toast('Name und Kalorien angeben');
  const abs = {}; for (const k of KEYS) abs[k] = null;
  abs.kcal = kcal; abs.prot = num($('#qp', sh).value); abs.carb = num($('#qc', sh).value); abs.fat = num($('#qf', sh).value);
  const meal = $('#qm', sh).value; const ml = num($('#qml', sh).value);
  const data = { name, meal, abs, planned: $('#qpl', sh).checked, time: $('#qt', sh).value, ml: ml, amount: ml || null, unit: ml ? 'ml' : '', dtype: meal === 'drink' ? $('#qd', sh).value : null };
  const date = sh._date; const D = day(date);
  if (sh._entry) Object.assign(sh._entry, data); else D.entries.push({ id: uid(), src: 'quick', ...data });
  saveDay(date); closeSheet(true); render(); toast('Gespeichert');
}

/* Eigenes Lebensmittel */
function ownSheet(food) {
  const f = food || { per100: {}, isDrink: ctx?.meal === 'drink' };
  const p = f.per100 || {};
  const main = [['kcal', 'Kalorien', 'kcal'], ['prot', 'Protein', 'g'], ['carb', 'Kohlenhydrate', 'g'], ['fat', 'Fett', 'g'], ['sugar', 'Zucker', 'g'], ['fiber', 'Nahrungsfasern', 'g'], ['salt', 'Salz', 'g'], ['caf', 'Koffein', 'mg']];
  const rest = NUTR.filter(n => !main.some(m => m[0] === n[0]));
  const sh = openSheet(food ? 'Lebensmittel bearbeiten' : 'Eigenes Lebensmittel', `
    <label class="field"><span>Name</span><input class="inp" id="on" value="${esc(f.name || ctx?.q || '')}"></label>
    <div class="grid2"><label class="field"><span>Art</span><select class="inp" id="ok"><option value="f" ${!f.isDrink ? 'selected' : ''}>Lebensmittel (pro 100 g)</option><option value="d" ${f.isDrink ? 'selected' : ''}>Getränk (pro 100 ml)</option></select></label>
    <label class="field"><span>Portion in g (optional)</span><input class="inp" id="opo" inputmode="decimal" value="${f.portion ?? ''}"></label></div>
    <label class="field"><span>Getränkeart</span><select class="inp" id="odt">${DTYPES.map(t => `<option ${t === (f.dtype || 'Sonstiges') ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <div class="sec-t">Nährwerte pro 100 g / 100 ml</div>
    <div class="grid2">${main.map(([k, l, u]) => `<label class="field"><span>${l} (${u})</span><input class="inp" inputmode="decimal" data-nk="${k}" value="${p[k] ?? ''}"></label>`).join('')}</div>
    <details><summary class="small muted" style="margin:6px 4px 12px">Weitere Nährwerte (optional)</summary><div class="grid2">${rest.map(([k, l, u]) => `<label class="field"><span>${l} (${u})</span><input class="inp" inputmode="decimal" data-nk="${k}" value="${p[k] ?? ''}"></label>`).join('')}</div></details>
    <button class="btn full" data-a="saveOwn">Speichern</button>
    ${food ? `<button class="btn danger full" style="margin-top:10px" data-a="delOwn">${I('trash')} Löschen</button>` : ''}`);
  sh._food = food;
}
function saveOwn() {
  const sh = topSheet(); const name = $('#on', sh).value.trim(); if (!name) return toast('Name angeben');
  const per100 = {}; for (const k of KEYS) per100[k] = null;
  $$('[data-nk]', sh).forEach(i => { per100[i.dataset.nk] = num(i.value); });
  if (per100.kcal == null) return toast('Kalorien angeben');
  if (per100.na == null && per100.salt != null) per100.na = per100.salt / 2.5 * 1000;
  const isDrink = $('#ok', sh).value === 'd';
  const f = sh._food || { id: 'own:' + uid(), src: 'own' };
  Object.assign(f, { name, per100, isDrink, density: null, portion: num($('#opo', sh).value), dtype: isDrink ? $('#odt', sh).value : null, sub: isDrink ? 'eigenes Getränk' : 'eigenes Lebensmittel' });
  if (!sh._food) S.customFoods.unshift(f);
  saveFoods(); closeSheet();
  if (!sh._food && ctx && sheetStack.length) amountSheet(f); else { render(); toast('Gespeichert'); }
}

/* Nährwerte Tag / Mahlzeit */
function nutrSheet(title, entries) {
  const t = totals(entries);
  openSheet(title, entries.length ? `<div class="grid3" style="margin-bottom:4px">${['kcal', 'prot', 'carb'].map(k => `<div class="mini" style="box-shadow:none;background:#fff"><div class="v">${fmt(t.t[k])}</div><div class="l">${NUTR_BY[k].label} ${NUTR_BY[k].unit}</div></div>`).join('')}</div>${nutrTable(t)}` : '<div class="empty">Noch keine gegessenen Einträge.</div>');
}

/* Mahlzeit-Menü */
function mealMenu(m) {
  const lbl = MEAL_BY[m].label;
  openSheet(lbl, `
    <button class="res" data-a="copyFrom" data-m="${m}"><span class="badge" style="background:var(--fill)">${I('copy')}</span><div class="n"><div class="a">Vom Vortag übernehmen</div><div class="b">${lbl} vom ${shortDate(addDays(S.date, -1))}</div></div></button>
    <button class="res" data-a="copyToSheet" data-m="${m}"><span class="badge" style="background:var(--fill)">${I('cal')}</span><div class="n"><div class="a">Kopieren nach …</div><div class="b">für die Planung eines anderen Tages</div></div></button>
    <button class="res" data-a="mealNutr" data-m="${m}"><span class="badge" style="background:var(--fill)">${I('list')}</span><div class="n"><div class="a">Alle Nährwerte</div><div class="b">Makros, Vitamine, Mineralstoffe</div></div></button>`);
}
function cloneEntries(list, date) {
  const fut = date > todayStr();
  return list.map(e => ({ ...JSON.parse(JSON.stringify(e)), id: uid(), planned: fut ? true : e.planned }));
}
function copyToSheet(m, single) {
  openSheet('Kopieren nach', `
    <label class="field"><span>Datum</span><input class="inp" type="date" id="cd" value="${addDays(S.date, 1)}"></label>
    <label class="field"><span>Mahlzeit</span><select class="inp" id="cm">${[...MEALS, DRINK].map(x => `<option value="${x.k}" ${x.k === (single ? single.meal : m) ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label>
    <p class="small muted" style="margin:0 4px 14px">Einträge an zukünftigen Tagen werden als «geplant» angelegt.</p>
    <button class="btn full" data-a="doCopy">Kopieren</button>`);
  topSheet()._src = single ? [single] : (S.days[S.date]?.entries || []).filter(e => e.meal === m);
}

/* Bestätigung */
function confirmSheet(auto) {
  const d = S.date, D = day(d); const t = totals(eaten(d)).t; const pl = planned(d).length;
  const cnt = [...MEALS, DRINK].map(m => `<div class="between" style="padding:7px 0;border-bottom:1px solid var(--line)"><span>${m.label}</span><span class="num">${eaten(d).filter(e => e.meal === m.k).length} Einträge · ${fmt(totals(eaten(d).filter(e => e.meal === m.k)).t.kcal)} kcal</span></div>`).join('');
  openSheet(D.confirmed ? 'Bestätigt' : 'Tag bestätigen', `
    <div class="card" style="text-align:center"><div class="label">${longDate(d)}</div><div class="big" style="margin-top:10px">${fmt(t.kcal)}</div><div class="muted small" style="margin-top:6px">kcal · Ziel ${fmt(S.settings.kcal)} · P ${fmt(t.prot)} / KH ${fmt(t.carb)} / F ${fmt(t.fat)} g</div></div>
    <div class="card flat">${cnt}</div>
    ${pl ? `<div class="card flat" style="background:var(--butter-s);border:0"><b>${pl} geplante Einträge</b> sind noch nicht als gegessen markiert und werden nicht gezählt.</div>` : ''}
    ${D.confirmed ? `<button class="btn sec full" data-a="unconfirm">Bestätigung aufheben</button>` : `
      <label class="row" style="margin:6px 4px 16px;gap:10px;align-items:flex-start"><input type="checkbox" id="cc" style="width:20px;height:20px;accent-color:#BCAAF0;margin-top:1px"><span>Ich habe heute <b>korrekt und vollständig</b> getrackt.</span></label>
      <button class="btn full" data-a="doConfirm">${I('check', 2)} Tag bestätigen</button>${auto ? '<button class="btn sec full" style="margin-top:10px" data-a="closeSheet">Später</button>' : ''}`}`);
}
function maybeAutoConfirm() {
  const t = todayStr(), D = S.days[t];
  if (D?.confirmed || sheetStack.length) return;
  if (nowHM() < (S.settings.remind || '21:00')) return;
  if (sessionStorage.getItem('dismiss') === t) return;
  sessionStorage.setItem('dismiss', t);
  S.view = 'day'; S.date = t; render(); confirmSheet(true);
}

/* Notizen */
function noteSheet(id) {
  const D = day(S.date); const n = id ? D.notes.find(x => x.id === id) : null;
  const sh = openSheet(n ? 'Notiz' : 'Neue Notiz', `
    <label class="field"><span>Text</span><textarea class="inp" id="nt" placeholder="z. B. Rezeptidee: Ofengemüse mit Feta …">${esc(n?.text || '')}</textarea></label>
    <div class="thumbs" id="nph"></div>
    <label class="btn sec full" style="margin:12px 0">${I('camera')} Foto hinzufügen<input type="file" accept="image/*" multiple hidden data-in="notePhoto"></label>
    <button class="btn full" data-a="saveNote">Speichern</button>
    ${n ? `<button class="btn danger full" style="margin-top:10px" data-a="delNote">${I('trash')} Löschen</button>` : ''}`);
  sh._note = n; sh._photos = [...(n?.photos || [])]; sh._new = {};
  renderNotePhotos(sh);
}
function renderNotePhotos(sh) {
  $('#nph', sh).innerHTML = sh._photos.map(p => `<span style="position:relative"><img data-photo="${p}" ${sh._new[p] ? `src="${sh._new[p]}"` : ''} data-a="viewPhoto" data-p="${p}"><button data-a="rmPhoto" data-p="${p}" style="position:absolute;top:-6px;right:-6px;width:24px;height:24px;border-radius:50%;background:var(--ink);color:#fff;display:grid;place-items:center">${I('x', 2).replace('<svg', '<svg width="12" height="12"')}</button></span>`).join('');
  hydratePhotos(sh);
}
function resizeImage(file, max = 1400) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = rej; img.src = url;
  });
}
async function saveNote() {
  const sh = topSheet(); const text = $('#nt', sh).value.trim();
  if (!text && !sh._photos.length) return toast('Text oder Foto hinzufügen');
  for (const [id, data] of Object.entries(sh._new)) if (sh._photos.includes(id)) { await DB.set('photo:' + id, data); photoCache[id] = data; }
  const D = day(S.date);
  if (sh._note) { for (const p of sh._note.photos || []) if (!sh._photos.includes(p)) DB.del('photo:' + p); Object.assign(sh._note, { text, photos: sh._photos }); }
  else D.notes.push({ id: uid(), text, photos: sh._photos, ts: Date.now() });
  saveDay(S.date); closeSheet(); render();
}

/* Referenzwerte anpassen */
function refSheet() {
  const R = refs(); const o = S.settings.refOverride || {};
  const B = (() => { const ov = S.settings.refOverride; S.settings.refOverride = {}; const r = refs(); S.settings.refOverride = ov; return r; })();
  const keys = NUTR.filter(n => n[3] !== 'main' && R[n[0]]);
  openSheet('Zielwerte', `<p class="small muted" style="margin:0 4px 14px">Leer lassen = D-A-CH-Standardwert. Bei Salz, Zucker und Koffein gilt der Wert als Obergrenze.</p>
    ${keys.map(([k, l, u]) => `<label class="field"><span>${l} (${u})${R[k].max ? ' · max' : ''}</span><input class="inp" inputmode="decimal" data-ref="${k}" value="${o[k] ?? ''}" placeholder="${fmt(B[k]?.v, 'auto')}"></label>`).join('')}
    <button class="btn full" data-a="saveRef">Speichern</button><button class="btn sec full" style="margin-top:10px" data-a="resetRef">Alle zurücksetzen</button>`);
}

/* Export / Import */
async function exportData() {
  const all = await DB.all();
  const blob = new Blob([JSON.stringify({ app: 'nutri', version: VERSION, exported: new Date().toISOString(), data: all })], { type: 'application/json' });
  const name = `nutri-backup-${todayStr()}.json`;
  const file = new File([blob], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function importData(file) {
  try {
    const j = JSON.parse(await file.text()); if (j.app !== 'nutri' || !j.data) throw new Error();
    if (!confirm('Alle aktuellen Daten durch die Sicherung ersetzen?')) return;
    await DB.clear(); for (const [k, v] of Object.entries(j.data)) await DB.set(k, v);
    await loadState(); render(); toast('Sicherung importiert');
  } catch { toast('Datei ungültig'); }
}

/* ---------- Ereignisse ---------- */
const A = {
  tab: el => { S.view = el.dataset.v; if (S.view === 'cal') S.calMonth = S.date.slice(0, 7); render(); window.scrollTo(0, 0); },
  goDate: el => { S.date = el.dataset.d; S.view = 'day'; render(); window.scrollTo(0, 0); },
  shiftWeek: el => { S.date = addDays(S.date, +el.dataset.n); render(); },
  shiftMonth: el => { const d = parseYmd(S.calMonth + '-01'); d.setMonth(d.getMonth() + +el.dataset.n); S.calMonth = ymd(d).slice(0, 7); render(); },
  anaMonth: () => { const [y, m] = S.calMonth.split('-').map(Number); S.period = { from: `${y}-${pad(m)}-01`, to: ymd(new Date(y, m, 0)) }; S.view = 'ana'; render(); window.scrollTo(0, 0); },
  setPeriod: el => { S.period = { from: el.dataset.f, to: el.dataset.t }; render(); },
  closeSheet: () => closeSheet(),
  addFood: el => addFoodSheet(el.dataset.m),
  online: () => onlineSearch(),
  pick: el => { const l = el.dataset.l, i = +el.dataset.i; const f = { local: ctx.local, off: ctx.off, usda: ctx.usda, rec: ctx.rec, quick: ctx.quick }[l][i]; amountSheet(f); },
  saveAmount, saveQuick, saveOwn,
  quickEntry: () => quickSheet(),
  newOwn: () => ownSheet(),
  editOwn: el => ownSheet(S.customFoods.find(f => f.id === el.dataset.id)),
  delOwn: () => { const sh = topSheet(); if (!confirm('Lebensmittel löschen? Bereits erfasste Einträge bleiben erhalten.')) return; S.customFoods = S.customFoods.filter(f => f !== sh._food); saveFoods(); closeSheet(); render(); },
  editEntry: el => editEntry(el.dataset.id),
  delEntry: () => { const sh = topSheet(); const D = S.days[sh._date || S.date]; D.entries = D.entries.filter(e => e !== sh._entry); saveDay(D.date); closeSheet(true); render(); toast('Gelöscht'); },
  dupEntry: () => { const sh = topSheet(); copyToSheet(null, sh._entry); },
  toggleEaten: el => { const e = findEntry(el.dataset.id); if (!e) return; e.planned = !e.planned; saveDay(S.date); render(); },
  eatAll: () => { for (const e of planned(S.date)) e.planned = false; saveDay(S.date); render(); toast('Als gegessen markiert'); },
  dayNutr: () => nutrSheet('Nährwerte des Tages', eaten(S.date)),
  mealNutr: el => { const m = el.dataset.m; if (sheetStack.length) closeSheet(); nutrSheet(MEAL_BY[m].label, eaten(S.date).filter(e => e.meal === m)); },
  mealMenu: el => mealMenu(el.dataset.m),
  copyFrom: el => { const m = el.dataset.m; const src = (S.days[addDays(S.date, -1)]?.entries || []).filter(e => e.meal === m); if (!src.length) return toast('Am Vortag nichts erfasst'); day(S.date).entries.push(...cloneEntries(src, S.date)); saveDay(S.date); closeSheet(); render(); toast(`${src.length} Einträge übernommen`); },
  copyToSheet: el => { closeSheet(); copyToSheet(el.dataset.m); },
  doCopy: () => { const sh = topSheet(); const d = $('#cd', sh).value, m = $('#cm', sh).value; if (!d) return; const list = cloneEntries(sh._src, d).map(e => ({ ...e, meal: m })); if (!list.length) return toast('Nichts zu kopieren'); day(d).entries.push(...list); saveDay(d); closeSheet(true); render(); toast(`Kopiert nach ${shortDate(d)}`); },
  confirmSheet: () => confirmSheet(false),
  doConfirm: () => { const sh = topSheet(); if (!$('#cc', sh).checked) return toast('Bitte zuerst das Häkchen setzen'); const D = day(S.date); D.confirmed = true; D.confirmedAt = Date.now(); saveDay(S.date); closeSheet(); render(); toast('Tag bestätigt'); setTimeout(() => openSheet('Tagesanalyse', analysisHTML(S.date, true) + `<button class="btn full" data-a="openAsst">${I('spark')} Im Assistenten öffnen</button>`), 350); },
  unconfirm: () => { const D = day(S.date); D.confirmed = false; D.confirmedAt = null; saveDay(S.date); closeSheet(); render(); },
  editNote: el => noteSheet(el.dataset.id),
  saveNote,
  delNote: () => { const sh = topSheet(); const D = day(S.date); for (const p of sh._note.photos || []) DB.del('photo:' + p); D.notes = D.notes.filter(n => n !== sh._note); saveDay(S.date); closeSheet(); render(); },
  rmPhoto: el => { const sh = topSheet(); sh._photos = sh._photos.filter(p => p !== el.dataset.p); renderNotePhotos(sh); },
  viewPhoto: el => { const v = document.createElement('div'); v.className = 'viewer'; v.innerHTML = `<img src="${el.src}">`; v.onclick = () => v.remove(); document.body.append(v); },
  refSheet,
  saveRef: () => { const sh = topSheet(); const o = {}; $$('[data-ref]', sh).forEach(i => { const v = num(i.value); if (v != null) o[i.dataset.ref] = v; }); S.settings.refOverride = o; saveSettings(); closeSheet(); render(); toast('Gespeichert'); },
  resetRef: () => { S.settings.refOverride = {}; saveSettings(); closeSheet(); render(); },
  exportData,
  openAsst: () => { closeSheet(true); S.asstDate = S.date; S.view = 'asst'; render(); window.scrollTo(0, 0); },
  asstDay: el => { const d = addDays(S.asstDate || todayStr(), +el.dataset.n); if (d > todayStr()) return; S.asstDate = d; render(); },
  askPick: el => { const t = $('#askQ'); t.value = ASK[+el.dataset.i]; t.focus(); },
  askClaude: () => { const txt = buildPrompt($('#askQ').value); copyText(txt); toast('Kopiert – in Claude einfügen'); const url = txt.length < 6000 ? 'https://claude.ai/new?q=' + encodeURIComponent(txt) : 'https://claude.ai/new'; window.open(url, '_blank'); },
  askPreview: () => openSheet('Übergebene Daten', `<pre style="white-space:pre-wrap;font-size:12px;line-height:1.45;background:#fff;border-radius:14px;padding:14px;font-family:ui-monospace,Menlo,monospace">${esc(buildPrompt($('#askQ')?.value || ''))}</pre>`),
  addSymType: () => { const t = (prompt('Name des Symptoms:') || '').trim(); if (!t || symList().includes(t)) return; S.settings.symptoms = [...symList(), t]; saveSettings(); render(); },
  rmSymType: el => { if (!confirm(`«${el.dataset.t}» aus der Auswahl entfernen?`)) return; S.settings.symptoms = symList().filter(t => t !== el.dataset.t); saveSettings(); render(); },
  info: el => infoSheet(el.dataset.k, el.dataset.v === '' ? null : +el.dataset.v),
  infoAdd: el => { const x = infoSheet._list[+el.dataset.i]; ctx = { date: S.date, meal: x.f.isDrink ? 'drink' : 'snack', q: '' }; amountSheet(x.f, null, { amount: x.por, unit: x.f.isDrink ? 'ml' : 'g' }); },
  editSym: el => symSheet(el.dataset.id),
  symType: el => { const sh = topSheet(); sh._type = el.dataset.t; $$('#symT .chip', sh).forEach(c => c.classList.toggle('on', c.dataset.t === sh._type)); },
  symNew: () => { const t = (prompt('Name des Symptoms (z. B. Blähungen, Müdigkeit):') || '').trim(); if (!t) return; if (!symList().includes(t)) { S.settings.symptoms = [...symList(), t]; saveSettings(); } closeSheet(); symSheet(); const sh = topSheet(); sh._type = t; $$('#symT .chip', sh).forEach(c => c.classList.toggle('on', c.dataset.t === t)); },
  saveSym: () => { const sh = topSheet(); const D = day(S.date); D.symptoms = D.symptoms || []; const data = { type: sh._type, int: +$('#symI', sh).value, time: $('#symTm', sh).value, note: $('#symN', sh).value.trim() }; if (sh._sym) Object.assign(sh._sym, data); else D.symptoms.push({ id: uid(), ...data }); saveDay(S.date); closeSheet(); render(); toast('Gespeichert'); },
  delSym: () => { const sh = topSheet(); const D = day(S.date); D.symptoms = D.symptoms.filter(x => x !== sh._sym); saveDay(S.date); closeSheet(); render(); },
};
document.addEventListener('click', e => {
  const el = e.target.closest('[data-a]'); if (!el) return;
  const f = A[el.dataset.a]; if (f) { e.preventDefault(); f(el); }
  // Fotos in Notizen-Liste vergrössern
});
let qT = null;
document.addEventListener('input', async e => {
  const el = e.target;
  if (el.dataset.in === 'q' && ctx) { ctx.q = el.value; ctx.off = ctx.usda = null; ctx.offErr = ctx.usdaErr = null; clearTimeout(qT); qT = setTimeout(renderResults, 120); }
  if (el.dataset.in === 'tdee') { const v = num(el.value); if (v == null) delete S.tdee[el.dataset.k]; else { S.tdee[el.dataset.k] = v; S.settings.lastTdee = v; saveSettings(); } saveTdee(); }
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.set) { const k = el.dataset.set; S.settings[k] = el.dataset.num ? num(el.value) : el.value; saveSettings(); if (['sex', 'age', 'prot', 'carb', 'fat'].includes(k)) render(); }
  if (el.dataset.in === 'periodFrom' || el.dataset.in === 'periodTo') { const f = $('[data-in="periodFrom"]').value, t = $('[data-in="periodTo"]').value; if (f && t) { S.period = f <= t ? { from: f, to: t } : { from: t, to: f }; render(); } }
  if (el.dataset.in === 'tdee') render();
  if (el.dataset.in === 'anaNutr') { S.anaNutr = el.value; render(); }
  if (el.dataset.in === 'importData' && el.files[0]) importData(el.files[0]);
  if (el.dataset.in === 'notePhoto') {
    const sh = topSheet();
    for (const f of el.files) { try { const data = await resizeImage(f); const id = uid(); sh._new[id] = data; sh._photos.push(id); } catch { toast('Bild konnte nicht gelesen werden'); } }
    el.value = ''; renderNotePhotos(sh);
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset?.in === 'q') { e.preventDefault(); onlineSearch(); e.target.blur(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { if (S.date < todayStr() && S.view === 'day' && !sheetStack.length && S._lastToday !== todayStr()) { S.date = todayStr(); render(); } S._lastToday = todayStr(); maybeAutoConfirm(); } });

/* ---------- Start ---------- */
async function loadState() {
  const all = await DB.all();
  S.settings = { ...DEFAULT_SETTINGS, ...(all.settings || {}) };
  S.customFoods = all.customFoods || []; S.recents = all.recents || []; S.tdee = all.tdee || {};
  S.days = {}; for (const [k, v] of Object.entries(all)) if (k.startsWith('day:')) S.days[k.slice(4)] = v;
}
(async function init() {
  await DB.open(); await loadState();
  S._lastToday = todayStr();
  render();
  await loadSwiss(); if (S.view === 'set') render();
  if (location.hash === '#bestaetigen') { history.replaceState(null, '', location.pathname); S.date = todayStr(); render(); confirmSheet(false); }
  else maybeAutoConfirm();
  if (navigator.storage?.persist) navigator.storage.persist();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
