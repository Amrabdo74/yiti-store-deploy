#!/usr/bin/env node
/**
 * End-to-end order flow against a running API, with evidence at every step.
 *
 * Signs up a clearly-marked test customer, signs in, prices a cart, places the
 * order, then reads the order back as that customer and compares the stock
 * before and after. Every id it prints is test data that has to be removed
 * afterwards; it deletes nothing.
 *
 * Usage: API_BASE=https://api.example node scripts/e2e-flow.mjs [productId]
 */

const API = (process.env.API_BASE ?? "http://localhost:4000").replace(/\/$/, "");
const productId = Number(process.argv[2] ?? 5539);
const stamp = Date.now();
// Re-runs reuse the same test account so the cleanup list stays short.
const email = process.env.E2E_EMAIL ?? `e2e.test.${stamp}@example.com`;
const phone = process.env.E2E_PHONE ?? "+201000000001";
const password = process.env.E2E_PASSWORD ?? `E2eTest!${stamp}`;

const steps = [];
function note(step, value) {
  steps.push({ step, value });
  console.log(`\n## ${step}`);
  console.log(typeof value === "string" ? value : JSON.stringify(value, null, 2));
}

async function call(method, path, body, token) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  if (!response.ok) {
    const error = new Error(`${method} ${path} -> HTTP ${response.status}`);
    error.body = json;
    throw error;
  }
  return json;
}

async function main() {
  note("api", API);

  const before = await call("GET", `/api/products/${productId}?lang=ar`);
  note("product before", {
    id: before.id,
    name: before.name,
    model: before.model,
    price: before.price,
    quantity: before.quantity,
  });

  const health = await call("GET", "/api/health");
  note("health", health);

  let customerId = null;
  if (process.env.E2E_SKIP_SIGNUP === "true") {
    note("sign-up", "skipped (E2E_SKIP_SIGNUP)");
  } else {
    const signUp = await call("POST", "/api/auth/sign-up", {
      firstname: "اختبار",
      lastname: "ييتي",
      email,
      telephone: phone,
      password,
    });
    customerId = signUp.customer?.id ?? signUp.id;
    note("sign-up", { customerId, email, response: signUp.customer ?? signUp });
  }

  const signIn = await call("POST", "/api/auth/sign-in", { email, password });
  const token = signIn.token;
  note("sign-in", { customerId: signIn.customer?.id, email: signIn.customer?.email });

  const me = await call("GET", "/api/auth/me", undefined, token);
  note("me", me);

  const items = [{ productId, quantity: 1 }];
  const priced = await call("POST", "/api/cart/price", { items });
  note("cart price", priced);

  const order = await call(
    "POST",
    "/api/orders",
    {
      items,
      fields: {
        name: "اختبار ييتي",
        phone,
        email,
        address: "عنوان اختبار — سيُحذف",
        city: "مسقط",
        notes: "طلب اختبار E2E — سيُحذف بعد المراجعة",
      },
    },
    token,
  );
  const orderId = order.orderId ?? order.id;
  note("order placed", order);

  const list = await call("GET", "/api/account/orders", undefined, token);
  note("account orders", list);

  const detail = await call("GET", `/api/account/orders/${orderId}`, undefined, token);
  note("order detail", detail);

  const after = await call("GET", `/api/products/${productId}?lang=ar`);
  note("product after", { id: after.id, quantity: after.quantity });

  const payment = await fetch(`${API}/api/payments/thawani/session`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ orderId }),
  });
  note("payment step", { status: payment.status, body: await payment.text() });

  const cleanup = {
    customer: customerId,
    order: orderId,
    orderProducts: (detail.lines ?? []).map((line) => ({
      orderProductId: line.id,
      productId: line.productId,
      quantity: line.quantity,
    })),
    orderTotals: detail.totals ?? [],
    stock: { productId, before: before.quantity, after: after.quantity },
    email,
    phone,
  };
  note("cleanup list", cleanup);
  console.log("\n## json");
  console.log(JSON.stringify({ steps, cleanup }, null, 2));
}

main().catch((error) => {
  console.error(`FAILED: ${error.message}`);
  if (error.body) console.error(JSON.stringify(error.body, null, 2));
  console.error(JSON.stringify(steps, null, 2));
  process.exit(1);
});
