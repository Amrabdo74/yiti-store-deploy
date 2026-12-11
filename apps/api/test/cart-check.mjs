import { addItem, updateQuantity, removeItem, calculateTotals, clampQuantity, parseStoredCart, toFils } from '@yiti/shared';

const assert = (name, cond) => { if (!cond) { console.error('FAIL', name); process.exitCode = 1; } else console.log('ok  ', name); };
const item = (id, price, quantity = 1) => ({ productId: id, name: 'p' + id, image: null, model: '', price, quantity });

let cart = [];
cart = addItem(cart, item(1, 12.5, 2));
assert('adds a line', cart.length === 1 && cart[0].quantity === 2);
cart = addItem(cart, item(1, 12.5, 1));
assert('merges quantity', cart.length === 1 && cart[0].quantity === 3);
cart = addItem(cart, item(2, 8.25));
assert('adds second line', cart.length === 2);
assert('rejects negative price', addItem(cart, item(3, -1)).length === 2);
assert('rejects NaN price', addItem(cart, item(4, Number.NaN)).length === 2);
cart = updateQuantity(cart, 1, 0);
assert('clamps to 1', cart[0].quantity === 1);
cart = updateQuantity(cart, 1, 500);
assert('clamps to max', cart[0].quantity === 99);
cart = updateQuantity(cart, 1, 2);
assert('sets quantity', cart[0].quantity === 2);

const totals = calculateTotals(cart);
assert('subtotal in fils', totals.subtotalFils === toFils(12.5) * 2 + toFils(8.25));
assert('item count', totals.itemCount === 3 && totals.lineCount === 2);
assert('no float drift', calculateTotals([item(9, 0.1), item(10, 0.2)]).subtotalFils === 300);
assert('removes a line', removeItem(cart, 2).length === 1);
assert('empty totals', calculateTotals([]).subtotalFils === 0);
assert('clamp rejects NaN', clampQuantity(Number.NaN) === 1);

assert('parses stored items', parseStoredCart([{ productId: 5, name: 'x', price: 3.5, quantity: 2 }]).length === 1);
assert('drops junk entries', parseStoredCart([{ nope: true }, null, 'x']).length === 0);
assert('drops negative stored price', parseStoredCart([{ productId: 1, name: 'x', price: -2 }]).length === 0);
assert('handles non-array', parseStoredCart({ a: 1 }).length === 0);

import { validateCheckout, normalisePhone, isValid, emptyCheckout } from '@yiti/shared';

const good = { ...emptyCheckout, name: 'سالم الهنائي', phone: '96878048002', email: 'a@b.co', address: 'Mabela Industrial, Street 3', city: 'مسقط' };
assert('valid checkout passes', isValid(validateCheckout(good)));
assert('empty checkout fails', !isValid(validateCheckout(emptyCheckout)));
assert('short name fails', validateCheckout({ ...good, name: 'سا' }).name !== undefined);
assert('bad phone fails', validateCheckout({ ...good, phone: '12ab' }).phone !== undefined);
assert('short phone fails', validateCheckout({ ...good, phone: '1234567' }).phone !== undefined);
assert('phone with spaces ok', isValid(validateCheckout({ ...good, phone: '9687 8048 002' })));
assert('bad email fails', validateCheckout({ ...good, email: 'nope' }).email !== undefined);
assert('empty email ok', isValid(validateCheckout({ ...good, email: '' })));
assert('short address fails', validateCheckout({ ...good, address: 'x' }).address !== undefined);
assert('long notes fail', validateCheckout({ ...good, notes: 'x'.repeat(501) }).notes !== undefined);
assert('normalises phone', normalisePhone(' +968 (7804)-8002 ') === '+96878048002');

import { parseCartRequest, priceCart, totalRows } from '../src/orders/pricing.ts';

const catalog = [
  { id: 1, name: 'عسل', model: 'HNY', price: 12.5, inStock: true },
  { id: 2, name: 'زعفران', model: 'ZFR', price: 8.25, inStock: false },
  { id: 3, name: 'بخور', model: '', price: 24, inStock: true },
];

assert('parses request', parseCartRequest([{ productId: 1, quantity: 2 }]).length === 1);
assert('dedupes ids', parseCartRequest([{ productId: 1, quantity: 1 }, { productId: 1, quantity: 2 }])[0].quantity === 3);
assert('drops junk', parseCartRequest([{ productId: 'x' }, null, { productId: -1 }]).length === 0);
assert('clamps quantity', parseCartRequest([{ productId: 1, quantity: 1e6 }])[0].quantity === 99);

const priced = priceCart(parseCartRequest([{ productId: 1, quantity: 2 }, { productId: 3, quantity: 1 }]), catalog);
assert('prices from catalogue', priced.subtotalFils === 25000 + 24000);
assert('no problems', priced.problems.length === 0);
assert('line totals', priced.lines[0].totalFils === 25000);

const withOutOfStock = priceCart([{ productId: 2, quantity: 1 }, { productId: 1, quantity: 1 }], catalog);
assert('out of stock blocks the order', withOutOfStock.problems.length === 1 && withOutOfStock.lines.length === 1);

const missing = priceCart([{ productId: 99, quantity: 1 }], catalog);
assert('missing product blocks the order', missing.problems.length === 1 && missing.lines.length === 0);

assert('empty cart is a problem', priceCart([], catalog).problems.length === 1);

const rows = totalRows(49000);
assert('total rows', rows.length === 2 && rows[1].value === 49);
