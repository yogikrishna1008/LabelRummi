// Builds the WhatsApp text. Nothing is sent until the customer presses send in WhatsApp.
import { totals } from './store.js';
export const money = n => n == null ? 'Price on enquiry' : '₹' + n.toLocaleString('en-IN');
export function orderMessage(lines, origin, note = '') {
  const many = lines.length > 1, out = ['Hello Label Rummi,', '', `I would like to order the following product${many ? 's' : ''}.`, ''];
  lines.forEach((l, i) => {
    out.push(`${many ? `${i + 1}. ` : ''}Product: ${l.product.name}`, `Product Code: ${l.product.sku}`);
    if (l.product.colours.length) out.push(`Colour: ${l.colour || 'Please advise'}`);
    if (l.product.sizes.length) out.push(`Size: ${l.size || 'Please advise'}`);
    out.push(`Quantity: ${l.qty}`, `Listed Price: ${l.product.price == null ? 'Please confirm' : money(l.product.price) + (l.qty > 1 ? ' each' : '')}`, `Link: ${origin}/products/${l.product.id}/`, '');
  });
  const t = totals(lines);
  if (t.sum) out.push(`Subtotal: ${money(t.sum)}${t.unpriced ? ' (excluding items without a listed price)' : ''}`, '');
  if (note.trim()) out.push(`Fit or stitching request: ${note.trim()}`, '');
  out.push('Please confirm availability, delivery charges and payment details.', '', 'Thank you.');
  return out.join('\n');
}
export const bespokeMessage = () => ['Hello Label Rummi,', '', 'I would like to discuss a bespoke outfit.', '', 'Occasion: ', 'Date needed: ', 'Outfit or style: ', 'Fabric and colour preferences: ', '', 'Please let me know the next steps, estimated price and time needed.', '', 'Thank you.'].join('\n');
export const waLink = (number, text) => `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
