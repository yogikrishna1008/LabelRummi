// Bag and wishlist, kept only in this browser. No personal details are stored.
import { PRODUCTS } from './catalogue.js';
import { variant, canBuy } from './products.js';
const KEYS = { bag: 'lr-bag-v1', wish: 'lr-wish-v1' };
export const MAX_QTY = 10;
export const find = id => PRODUCTS.find(p => p.id === id);
export const maxQty = (p, l) => p.availability === 'single_piece' ? 1 : p.stock && l ? Math.min(MAX_QTY, p.stock[variant(l.size, l.colour)] || 1) : MAX_QTY;
/** Pieces of this colour and size that can be ordered online now. */
export const online = l => canBuy(l.product || find(l.id), (l.product || find(l.id)).stock, variant(l.size, l.colour));
export function clearBag() { bag = []; saveBag(); }
const read = k => { try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked: still works for this page */ } };
const clamp = (n, l) => Math.min(maxQty(find(l.id), l), Math.max(1, Math.floor(Number(n)) || 1));
const validLine = l => { const p = l && find(l.id); return p && (p.sizes.length ? p.sizes.includes(l.size) : !l.size) && (p.colours.length ? p.colours.includes(l.colour) : !l.colour); };

const loadBag = () => read(KEYS.bag).filter(validLine).map(l => ({ id: l.id, size: l.size || '', colour: l.colour || '', qty: clamp(l.qty, l) }));
const loadWish = () => [...new Set(read(KEYS.wish).filter(id => find(id)))];
let bag = loadBag(), wish = loadWish();
/** Reads both again, for example after the products changed. */
export function reload() { bag = loadBag(); wish = loadWish(); changed(); }
const changed = () => document.dispatchEvent(new CustomEvent('lr:change'));
const saveBag = () => { write(KEYS.bag, bag); changed(); };

export const getBag = () => bag.map(l => ({ ...l, product: find(l.id) }));
export const bagCount = () => bag.reduce((n, l) => n + l.qty, 0);
export function addToBag(id, size, colour, qty) {
  const line = bag.find(l => l.id === id && l.size === size && l.colour === colour);
  if (line) line.qty = clamp(line.qty + qty, line); else bag.push({ id, size, colour, qty: clamp(qty, { id, size, colour }) });
  saveBag();
}
export function setQty(i, qty) { if (bag[i]) { bag[i].qty = clamp(qty, bag[i]); saveBag(); } }
export function removeLine(i) { bag.splice(i, 1); saveBag(); }
/** Subtotal of priced items, plus how many lines still need a price from the seller. */
export function totals(lines) {
  return lines.reduce((t, l) => l.product.price == null ? { ...t, unpriced: t.unpriced + 1 } : { ...t, sum: t.sum + l.product.price * l.qty }, { sum: 0, unpriced: 0 });
}
export const wished = id => wish.includes(id);
export const wishCount = () => wish.length;
export function toggleWish(id) { wish = wished(id) ? wish.filter(x => x !== id) : [...wish, id]; write(KEYS.wish, wish); changed(); return wished(id); }

// Keep other open tabs in step.
addEventListener('storage', e => {
  if (e.key === KEYS.bag || e.key === KEYS.wish) reload();
});
