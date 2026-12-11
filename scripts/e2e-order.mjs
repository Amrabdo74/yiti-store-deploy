#!/usr/bin/env node
/**
 * End-to-end order test for the new stack.
 *
 * Runs against any API that has ENABLE_DB_WRITES=true and writes one real order
 * row, so it is meant for a staging database or a pre-cutover run the owner
 * approves. It never touches the old store.
 *
 *   API_URL=https://api.example LANG=ar node scripts/e2e-order.mjs
 *
 * What it checks:
 *   1. the catalogue price of the chosen product,
 *   2. that /api/cart/price prices the cart from the catalogue, not the client,
 *   3. that /api/orders writes an order and returns its id,
 *   4. that the stock fell by exactly the quantity ordered,
 *   5. that the cart prices the same afterwards.
 *
 * Exit codes: 0 pass, 1 assertion failed, 2 request failed, 3 writes disabled.
 */

const API = (process.env.API_URL ?? "http://localhost:4000").replace(/\/$/, "");
const LANG = process.env.LANG_CODE ?? "ar";
const QTY = Number(process.env.QTY ?? 1);
const PRODUCT_ID = Number(process.env.PRODUCT_ID ?? 5539);

const failures = [];
function check(label, condition, detail) {
  if (condition) {
    console.log(`  ok   ${label}`);
  } else {
    console.log(`  FAIL ${label}${detail ? ` — ${detail}` : ""}`);
    failures.push(label);
  }
}

async function call(method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  return { status: response.status, data };
}

const items = [{ productId: PRODUCT_ID, quantity: QTY }];

console.log(`e2e order test against ${API} (product ${PRODUCT_ID}, qty ${QTY})`);

const before = await call("GET", `/api/products/${PRODUCT_ID}?lang=${LANG}`);
if (before.status !== 200) {
  console.error(`cannot read product ${PRODUCT_ID}: HTTP ${before.status}`);
  process.exit(2);
}
const price = before.data.price;
const stockBefore = before.data.quantity;
console.log(`  product: ${before.data.name} | price ${price} | stock ${stockBefore}`);
check("product is in stock", stockBefore >= QTY, `stock ${stockBefore} < ${QTY}`);
if (failures.length > 0) process.exit(1);

const priced = await call("POST", "/api/cart/price", { items });
if (priced.status !== 200) {
  console.error(`pricing failed: HTTP ${priced.status} ${JSON.stringify(priced.data)}`);
  process.exit(2);
}
const line = priced.data.lines?.[0] ?? {};
const round = (value) => Math.round(value * 1000) / 1000;
check("line price comes from the catalogue", round(line.price) === round(price), `${line.price} vs ${price}`);
check("line total is price x quantity", round(line.total) === round(price * QTY), `${line.total}`);
check("subtotal equals the line total", round(priced.data.subtotal) === round(price * QTY), `${priced.data.subtotal}`);
check("no cart problems", (priced.data.problems ?? []).length === 0, JSON.stringify(priced.data.problems));

// Shipping comes from the store's settings, so the test reports what it found
// and checks the total adds up; a store with shipping off simply quotes none.
const shippingCost = priced.data.shipping?.cost ?? 0;
console.log(`  shipping: ${priced.data.shipping ? `${priced.data.shipping.title} ${shippingCost}` : "none quoted"}`);
check(
  "total equals subtotal plus shipping",
  round(priced.data.total) === round(priced.data.subtotal + shippingCost),
  `${priced.data.total} vs ${priced.data.subtotal} + ${shippingCost}`,
);

const placed = await call("POST", "/api/orders", {
  items,
  fields: {
    name: "E2E Test Order",
    phone: "96870000000",
    email: "e2e@example.invalid",
    address: "Mabela Industrial, Street No. 3",
    city: "مسقط",
    notes: "automated end-to-end test, safe to delete",
  },
});

if (placed.status === 403) {
  console.error("writes are disabled on this API (ENABLE_DB_WRITES=false); nothing was written.");
  process.exit(3);
}
if (placed.status >= 300) {
  console.error(`order failed: HTTP ${placed.status} ${JSON.stringify(placed.data)}`);
  process.exit(2);
}
const orderId = placed.data?.orderId;
check("order id returned", Number.isInteger(orderId), JSON.stringify(placed.data));
console.log(`  order id: ${orderId}`);

const after = await call("GET", `/api/products/${PRODUCT_ID}?lang=${LANG}`);
check("stock fell by the quantity ordered", after.data?.quantity === stockBefore - QTY, `${stockBefore} -> ${after.data?.quantity}`);

const repriced = await call("POST", "/api/cart/price", { items });
check("cart prices the same afterwards", round(repriced.data?.subtotal) === round(price * QTY), `${repriced.data?.subtotal}`);

if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed: ${failures.join(", ")}`);
  process.exit(1);
}
console.log(`\nall checks passed. order ${orderId} is a test row (notes say so) and can be deleted.`);
