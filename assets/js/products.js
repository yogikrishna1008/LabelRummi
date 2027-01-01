// Product rules, used by the build, the local editor and the hosted editor.
export const SIZES = [480, 960, 1600];
export const STOCK = { in_stock: 'Available', made_to_order: 'Made to order', single_piece: 'Exclusive single piece', sold_out: 'Sold out', on_enquiry: 'Availability confirmed on WhatsApp' };
export const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const byOrder = (a, b) => (a.order ?? 999) - (b.order ?? 999) || a.sku.localeCompare(b.sku);
/** Every problem found, as plain sentences. "missing" may add file checks for one photo. */
export function checkProducts(products, cats, max, missing = () => []) {
  const bad = [], ids = new Set(), skus = new Set();
  for (const p of products) {
    const at = `Product "${p.id || p.name || '?'}"`;
    if (!/^[a-z0-9-]+$/.test(p.id || '')) bad.push(`${at}: id must use small letters, numbers and hyphens`);
    if (ids.has(p.id)) bad.push(`${at}: id is used twice`); ids.add(p.id);
    if (!p.sku || skus.has(p.sku)) bad.push(`${at}: sku is missing or used twice`); skus.add(p.sku);
    if (!p.name || !p.description) bad.push(`${at}: name and description are required`);
    if (!cats.some(c => c.id === p.category)) bad.push(`${at}: unknown category "${p.category}"`);
    if (!(p.price === null || (Number.isInteger(p.price) && p.price > 0))) bad.push(`${at}: price must be a whole number, or null for price on enquiry`);
    if (!STOCK[p.availability]) bad.push(`${at}: unknown availability "${p.availability}"`);
    p.sizes ??= []; p.colours ??= []; p.photos ??= [];
    for (const f of p.photos) if (f.colour && !p.colours.includes(f.colour)) bad.push(`${at}: photo colour "${f.colour}" is not in colours`);
    if (p.photos.length > 4) bad.push(`${at}: no more than four photos`);
    if (!p.sample) { if (!p.photos.length) bad.push(`${at}: at least one photo is required`); for (const f of p.photos) for (const m of missing(f)) bad.push(`${at}: missing ${m}`); }
  }
  if (products.length > max) bad.push(`The limit is ${max} products (maxProducts in config/site.json); found ${products.length}`);
  return bad;
}
/* ---------- stock and online ordering ---------- */
export const variant = (size, colour) => `${colour || ''}|${size || ''}`;
export const variants = p => (p.colours.length ? p.colours : ['']).flatMap(c => (p.sizes.length ? p.sizes : ['']).map(s => variant(s, c)));
/** Products whose pieces are counted. The others are made to order or sold after an enquiry. */
export const tracked = p => p.availability === 'in_stock' || p.availability === 'single_piece';
/** How many of one colour and size can be ordered online now. */
export const canBuy = (p, stock, v) => p.price == null ? 0 : p.availability === 'made_to_order' ? 10 : tracked(p) ? Math.min(p.availability === 'single_piece' ? 1 : 10, stock?.[v] || 0) : 0;
export const shippingFor = (rules, subtotal) => rules.freeOver && subtotal >= rules.freeOver ? 0 : rules.shipping || 0;
const text = v => String(v ?? '').trim(), list = v => [...new Set((Array.isArray(v) ? v : []).map(text).filter(Boolean))];
/** Turns what was typed in an editor into a clean, checked product. Throws a readable message. */
export function makeProduct(d, was, all, cats, max) {
  const fail = m => { throw Object.assign(new Error(m), { user: true }); }, old = was && all.find(p => p.sku === was), sku = text(d.sku), rest = all.filter(x => x !== old);
  if (!slug(sku)) fail('Item code is required.');
  if (rest.some(x => slug(x.sku) === slug(sku))) fail(`Item code ${sku} is already used.`);
  const photo = f => ({ ...(f.ids ? { ids: Object.fromEntries(SIZES.map(w => [w, text(f.ids[w])])) } : { file: slug(f.file) }), ...(f.colour ? { colour: text(f.colour) } : {}), alt: text(f.alt) || text(d.name) });
  const p = { order: old?.order ?? Math.max(0, ...all.map(x => x.order ?? 0)) + 10, id: old?.id || slug(`${d.name}-${sku}`), sku, name: text(d.name), category: d.category, description: text(d.description), price: d.price === null || d.price === '' ? null : Number(d.price), fabric: text(d.fabric), colour: text(d.colour), colours: list(d.colours), sizes: list(d.sizes), stitching: text(d.stitching), care: text(d.care), details: (d.details || []).map(r => [text(r[0]), text(r[1])]).filter(r => r[0] && r[1]), availability: d.availability, newArrival: !!d.newArrival, photos: (d.photos || []).map(photo) };
  const bad = checkProducts([...rest, p], cats, max); if (bad.length) fail(bad.map(b => b.replace(/^Product "[^"]*": /, '')).join('\n'));
  return { p, old };
}
/** Digits only, with country code, or empty. */
export function cleanNumber(v) { const n = text(v).replace(/\D/g, ''); if (n && !/^\d{11,15}$/.test(n)) throw Object.assign(new Error('WhatsApp number needs the country code, for example 91 followed by 10 digits.'), { user: true }); return n; }
/** Labelled samples fill the empty places in a preview until all real products are in. */
export function withSamples(products, samples) {
  const left = [...samples];
  for (const p of products) { const i = left.findIndex(s => s.category === p.category), last = left.findLastIndex(s => s.category === 'clothing'); left.splice(i < 0 ? (last < 0 ? left.length - 1 : last) : i, 1); }
  return [...products, ...left.map(p => ({ ...p, photos: [1, 2, 3, 4].map(n => ({ url: `/assets/samples/${p.id}-${n}.svg`, alt: `Sample picture ${n} for ${p.name}. Not a real product.` })) }))];
}
