import { WHATSAPP, ORIGIN, CHECKOUT } from './catalogue.js';
import * as store from './store.js';
import { money, orderMessage, bespokeMessage, waLink } from './enquiry.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in n ? n[k] = v : n.setAttribute(k, v); n.append(...kids); return n; };

/* ---------- shared: toast, counters, menu, search, wishlist buttons ---------- */
/** How WhatsApp is opened. The hosted preview replaces this. */
export const hooks = { open: url => window.open(url, '_blank', 'noopener') };
let timer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('show'), 2600); }
export function refresh() {
  for (const [id, n, one, many] of [['wish', store.wishCount(), 'saved item', 'saved items'], ['bag', store.bagCount(), 'item', 'items']]) {
    $(`#${id}Count`).textContent = n; $(`#${id}Label`).textContent = `, ${n} ${n === 1 ? one : many}`;
  }
  $$('[data-wish]').forEach(b => { const on = store.wished(b.dataset.wish); b.setAttribute('aria-pressed', on); });
}
const menu = $('#menuButton'), nav = $('#siteNav');
export const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); } });
$('#searchButton').addEventListener('click', () => { $('#searchDialog').showModal(); $('#searchDialog input').focus(); });
document.addEventListener('click', e => {
  const close = e.target.closest('[data-close]'); if (close) close.closest('dialog').close();
  if (e.target.matches('dialog.sheet')) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); }
  const w = e.target.closest('[data-wish]'); if (w) { toast(store.toggleWish(w.dataset.wish) ? 'Added to your wishlist.' : 'Removed from your wishlist.'); }
});

/* ---------- editable WhatsApp message ---------- */
const ask = $('#enquiryDialog'), text = $('#enquiryText');
function openEnquiry(message) { text.value = message; $('#enquiryStatus').textContent = ''; ask.showModal(); text.focus(); text.setSelectionRange(0, 0); text.scrollTop = 0; }
$('#sendEnquiry').addEventListener('click', () => {
  if (!text.value.trim()) { $('#enquiryStatus').textContent = 'Please write a message first.'; return; }
  hooks.open(waLink(WHATSAPP, text.value));
  $('#enquiryStatus').textContent = 'WhatsApp is opening. Press send there, and we will contact you back to confirm.';
});
$('#copyEnquiry').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(text.value); $('#enquiryStatus').textContent = 'Message copied.'; }
  catch { text.select(); $('#enquiryStatus').textContent = 'Message selected. Use Copy on your device.'; }
});
// An order: a clear summary first. It reaches Label Rummi only when the customer presses send in WhatsApp.
const order = $('#orderDialog'); let orderText = '';
function openOrder(button, lines, note = '') {
  const message = orderMessage(lines, ORIGIN, note);
  if (!order || !button.hasAttribute('data-order')) return openEnquiry(message);
  orderText = message; const t = store.totals(lines);
  $('#orderLines').replaceChildren(...lines.map(l => el('li', {}, el('div', {}, el('strong', {}, l.product.name), el('span', {}, [l.product.sku, l.colour, l.size, `Quantity ${l.qty}`].filter(Boolean).join(' · '))), el('b', {}, l.product.price == null ? 'On enquiry' : money(l.product.price * l.qty)))));
  $('#orderTotal').textContent = t.sum ? money(t.sum) : 'On enquiry';
  $('#orderNote').hidden = !note.trim(); $('#orderNote').textContent = note.trim() ? `Your request: ${note.trim()}` : '';
  $('#orderReview').hidden = false; $('#orderSent').hidden = true; $('#orderStatus').textContent = '';
  order.showModal(); $('#orderTitle').focus();
}
if (order) {
  const send = () => hooks.open(waLink(WHATSAPP, orderText));
  $('#placeOrder').addEventListener('click', () => { send(); $('#orderReview').hidden = true; $('#orderSent').hidden = false; $('#sentTitle').focus(); });
  $('#orderAgain').addEventListener('click', send);
  $('#orderCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(orderText); $('#orderStatus').textContent = 'Order copied. You can paste it in WhatsApp.'; } catch { $('#orderStatus').textContent = 'Copying did not work. Please use Open WhatsApp again.'; } });
}
document.addEventListener('click', e => { if (e.target.closest('[data-bespoke]')) openEnquiry(bespokeMessage()); });

/** Starts the page now on screen: a product list, a product or the bag. */
export function mount({ signal, address = true, query = location.search, link: productLink = id => `/products/${id}/` } = {}) {
/* ---------- product listing: search, filters, sort, wishlist page ---------- */
const grid = $('#grid');
if (grid) {
  const cards = $$('.card', grid), order = new Map(cards.map((c, i) => [c, i])), form = $('#filters'), page = grid.dataset.page;
  const params = new URLSearchParams(query);
  if (form) for (const f of form.elements) if (f.name && params.has(f.name)) { f.value = params.get(f.name); if (f.selectedIndex === -1) f.selectedIndex = 0; }
  const apply = () => {
    const v = form ? Object.fromEntries(new FormData(form)) : {}, words = (v.q || '').toLowerCase().split(/\s+/).filter(Boolean);
    const [lo, hi] = v.price ? v.price.split('-').map(Number) : [0, Infinity];
    let shown = 0;
    for (const c of cards) {
      const d = c.dataset, price = d.price === '' ? null : +d.price;
      const ok = words.every(w => d.search.includes(w)) && (!v.category || d.category === v.category) && (!v.colour || d.colour.split('|').includes(v.colour))
        && (!v.price || (price != null && price >= lo && price < (hi || Infinity))) && (page !== 'wishlist' || store.wished(d.id));
      c.hidden = !ok; shown += ok;
    }
    const p = c => c.dataset.price === '' ? null : +c.dataset.price;
    const by = { low: (a, b) => (p(a) ?? Infinity) - (p(b) ?? Infinity), high: (a, b) => (p(b) ?? -1) - (p(a) ?? -1), name: (a, b) => a.dataset.name.localeCompare(b.dataset.name, 'en', { numeric: true }) }[v.sort] || ((a, b) => order.get(a) - order.get(b));
    grid.append(...[...cards].sort(by));
    $('#resultCount').textContent = `${shown} ${shown === 1 ? 'product' : 'products'}`; $('#empty').hidden = shown > 0;
    const picks = $$('#sortMenu button'), pick = picks.find(b => b.dataset.sort === v.sort) || picks[0];
    if (pick) { $('#sortText').textContent = pick.textContent; picks.forEach(b => b.setAttribute('aria-checked', b === pick)); }
    const note = $('#searchNote'); if (note) { note.hidden = !words.length; $('span', note).textContent = `Results for “${v.q.trim()}”`; }
    if (form && address) { const q = new URLSearchParams(Object.entries(v).filter(([, x]) => x)); history.replaceState(null, '', location.pathname + (q.size ? '?' + q : '')); }
  };
  if (form) { form.addEventListener('input', apply); form.addEventListener('submit', e => e.preventDefault()); $('#resetFilters').addEventListener('click', () => { for (const f of form.elements) if (f.name) f.tagName === 'SELECT' ? f.selectedIndex = 0 : f.value = ''; apply(); }); }
  const sortButton = $('#sortButton'), menu = $('#sortMenu');
  if (menu) {
    const items = $$('button', menu), open = on => { menu.hidden = !on; sortButton.setAttribute('aria-expanded', on); if (on) items.find(b => b.getAttribute('aria-checked') === 'true').focus(); };
    sortButton.addEventListener('click', () => open(menu.hidden));
    items.forEach(b => b.addEventListener('click', () => { form.elements.sort.value = b.dataset.sort; apply(); open(false); sortButton.focus(); }));
    menu.addEventListener('keydown', e => {
      const i = items.indexOf(document.activeElement), to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: -1 }[e.key];
      if (to !== undefined) { e.preventDefault(); items.at(to % items.length).focus(); }
      if (e.key === 'Escape') { open(false); sortButton.focus(); }
      if (e.key === 'Tab') open(false);
    });
    document.addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('.sortbox')) open(false); }, { signal });
  }
  if (page === 'wishlist') document.addEventListener('lr:change', apply, { signal });
  apply();
}

/* ---------- product page: gallery, lightbox, size, quantity ---------- */
const product = $('#product');
if (product) {
  const p = store.find(product.dataset.id), track = $('#track'), slides = $$('.slide', track), thumbs = $$('[data-thumb]'), box = $('#lightbox'), stage = $('#stage'), big = $('#bigPhoto');
  const smooth = matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth';
  let at = 0;
  const mark = i => { at = i; thumbs.forEach((t, j) => t.setAttribute('aria-current', j === i)); const c = $('#slideCount'); if (c) c.textContent = `${i + 1} / ${slides.length}`; };
  const go = i => { const n = (i + slides.length) % slides.length; track.scrollTo({ left: n * track.clientWidth, behavior: smooth }); mark(n); };
  let settle; track.addEventListener('scroll', () => { clearTimeout(settle); settle = setTimeout(() => mark(Math.round(track.scrollLeft / track.clientWidth)), 90); });
  addEventListener('resize', () => track.scrollTo({ left: at * track.clientWidth, behavior: 'auto' }), { signal });
  thumbs.forEach((t, i) => t.addEventListener('click', () => go(i)));
  $$('[data-step]', product).forEach(b => b.addEventListener('click', () => go(at + +b.dataset.step)));

  const zoom = on => { stage.classList.toggle('zoomed', on); $('#zoomButton').setAttribute('aria-pressed', on); $('#zoomButton').textContent = on ? 'Zoom out' : 'Zoom in'; if (on) stage.scrollTo((stage.scrollWidth - stage.clientWidth) / 2, (stage.scrollHeight - stage.clientHeight) / 2); };
  const show = i => { at = (i + slides.length) % slides.length; const img = $('img', slides[at]); big.src = img.dataset.large; big.alt = img.alt; $('#bigCount').textContent = `${at + 1} / ${slides.length}`; zoom(false); };
  slides.forEach((s, i) => s.addEventListener('click', () => { show(i); box.showModal(); }));
  $$('[data-big]').forEach(b => b.addEventListener('click', () => show(at + +b.dataset.big)));
  $('#zoomButton').addEventListener('click', () => zoom(!stage.classList.contains('zoomed')));
  box.addEventListener('keydown', e => { if (e.key === 'ArrowRight') show(at + 1); if (e.key === 'ArrowLeft') show(at - 1); });
  box.addEventListener('close', () => { track.scrollTo({ left: at * track.clientWidth, behavior: 'auto' }); mark(at); });
  // Drag to move around when zoomed; swipe or tap when not.
  let start = null;
  stage.addEventListener('pointerdown', e => { start = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop, moved: false }; });
  stage.addEventListener('pointermove', e => { if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y; if (Math.hypot(dx, dy) > 6) start.moved = true; if (e.pointerType === 'mouse' && stage.classList.contains('zoomed')) stage.scrollTo(start.l - dx, start.t - dy); });
  stage.addEventListener('pointerup', e => { if (!start) return; const dx = e.clientX - start.x, dy = e.clientY - start.y, z = stage.classList.contains('zoomed'); if (!z && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(at + (dx < 0 ? 1 : -1)); else if (!start.moved) zoom(!z); start = null; });
  stage.addEventListener('pointercancel', () => { start = null; });

  const size = () => $('input[name=size]:checked')?.value || '', colour = () => $('input[name=colour]:checked')?.value || '', qty = $('#qty');
  // Colours and sizes with nothing left cannot be chosen.
  const limits = () => { if (!p.stock) return; const left = (s, c) => p.stock[`${c}|${s}`] ?? 1;
    for (const r of $$('input[name=colour]')) r.disabled = !(p.sizes.length ? p.sizes : ['']).some(s => left(s, r.value) > 0);
    for (const r of $$('input[name=size]')) { r.disabled = !(colour() ? [colour()] : p.colours.length ? p.colours : ['']).some(c => left(r.value, c) > 0); if (r.disabled) r.checked = false; }
    if (qty) { qty.max = store.maxQty(p, { size: size(), colour: colour() }); if (+qty.value > +qty.max) qty.value = qty.max; } };
  const ready = () => { const need = p.colours.length && !colour() ? 'colour' : p.sizes.length && !size() ? 'size' : ''; $('#sizeError').textContent = need ? `Please choose a ${need} first.` : ''; if (need) $(`input[name=${need}]`).focus(); return !need; };
  $$('input[name=size],input[name=colour]').forEach(r => r.addEventListener('change', () => { $('#sizeError').textContent = ''; limits(); if (r.name === 'colour') { const i = slides.findIndex(s => s.dataset.colour === r.value); if (i >= 0) go(i); } }));
  limits();
  const count = () => !qty ? 1 : Math.min(+qty.max || store.MAX_QTY, Math.max(1, Math.floor(+qty.value) || 1));
  qty?.addEventListener('change', () => { qty.value = count(); });
  $('#addToBag')?.addEventListener('click', () => { if (ready()) { store.addToBag(p.id, size(), colour(), count()); toast('Added to your bag.'); } });
  $('#enquireNow').addEventListener('click', e => { if (p.availability === 'sold_out' || ready()) openOrder(e.currentTarget, [{ product: p, size: size(), colour: colour(), qty: qty ? count() : 1 }]); });
}

/* ---------- bag page ---------- */
const bagList = $('#bagList');
if (bagList) {
  const gone = l => l.product.availability === 'sold_out' || !!l.product.stock && l.product.stock[`${l.colour}|${l.size}`] === 0;
  const draw = () => {
    const lines = store.getBag(), t = store.totals(lines);
    $('#bagEmpty').hidden = lines.length > 0; $('#bagFilled').hidden = !lines.length;
    bagList.replaceChildren(...lines.map((l, i) => {
      const p = l.product, link = productLink(p.id), label = p.name + (l.colour ? `, ${l.colour}` : '') + (l.size ? `, size ${l.size}` : '');
      const q = el('input', { type: 'number', min: 1, max: store.maxQty(p, l), value: l.qty, inputMode: 'numeric', 'aria-label': `Quantity of ${label}` });
      q.addEventListener('change', () => store.setQty(i, q.value));
      const rm = el('button', { type: 'button', className: 'link', 'aria-label': `Remove ${label}` }, 'Remove');
      rm.addEventListener('click', () => { store.removeLine(i); toast('Removed from your bag.'); $('#bagTitle').focus(); });
      return el('li', {}, el('a', { href: link, tabIndex: -1, 'aria-hidden': 'true' }, el('img', { src: p.thumbs[l.colour] || p.thumb, alt: '', width: 96, height: 120 })),
        el('div', { className: 'item' }, el('a', { href: link, className: 'item-name' }, p.name), el('p', {}, `Code ${p.sku}${l.colour ? ` · ${l.colour}` : ''}${l.size ? ` · Size ${l.size}` : ''}`), el('p', {}, money(p.price)), ...(CHECKOUT && !store.online(l) ? [el('p', { className: 'tbc' }, gone(l) ? 'Sold out' : 'Ask on WhatsApp')] : !CHECKOUT && gone(l) ? [el('p', { className: 'tbc' }, 'Sold out')] : []), el('div', { className: 'line-act' }, el('label', {}, 'Qty ', q), rm)),
        el('strong', { className: 'line-total' }, p.price == null ? 'On enquiry' : money(p.price * l.qty)));
    }));
    $('#subtotal').textContent = money(t.sum); $('#unpriced').hidden = !t.unpriced;
    if ($('#goCheckout')) { const no = lines.filter(l => !store.online(l)); $('#goCheckout').hidden = no.length > 0; $('#bagProblem').textContent = no.length ? `To check out online, first remove: ${no.map(l => l.product.name).join('; ')}. You can ask about these on WhatsApp.` : ''; }
  };
  document.addEventListener('lr:change', draw, { signal }); draw();
  $('#goCheckout')?.addEventListener('click', () => { try { sessionStorage.setItem('lr-note', $('#bagNote').value); } catch { /* the note can be typed again */ } });
  $('#enquireBag').addEventListener('click', e => openOrder(e.currentTarget, store.getBag(), $('#bagNote').value));
}
/* ---------- development-only UPI prototype ---------- */
const upi = $('#upiPrototype');
if (upi) {
  $('#copyUpi').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('#upiId').textContent); toast('Test ID copied. It is not a real UPI ID.'); } catch { toast('Copy is not available here.'); } });
  $('#upiRef').addEventListener('submit', e => { e.preventDefault(); openEnquiry(`Hello Label Rummi,\n\nMy UPI transaction reference is: ${new FormData(e.target).get('ref')}\nOrder: \n\nPlease check your account and confirm whether the payment has been received.`); });
}
}
