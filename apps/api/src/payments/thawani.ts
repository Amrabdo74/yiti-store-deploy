import { db } from "../common/db";

/**
 * Thawani (the Omani gateway the old store uses).
 *
 * The flow is the old one: the storefront creates a checkout session, the
 * shopper pays on Thawani's page, and Thawani sends them back to the callback,
 * which confirms the payment. Unlike the old code, the callback is not trusted
 * on its own: the session is read back from Thawani with the secret key and the
 * amount is compared before an order is marked paid.
 *
 * Everything is off unless THAWANI_ENABLED=true, and the keys come from the
 * store's settings (payment_thawani_*) — never from the code or a chat.
 */
export type ThawaniConfig = {
  enabled: boolean;
  /** The store's own switch: payment_thawani_status = 1 in oc_setting. */
  configured: boolean;
  /**
   * What the environment variable looks like, without its value: a host panel
   * that silently drops a variable, or a value typed as `TRUE` or `1`, is the
   * usual reason payment stays off while the settings look right.
   */
  envFlag: "unset" | "true" | "other";
  baseUrl: string;
  /** "uat" for the test gateway, "live" for the real one. */
  mode: "uat" | "live";
  secretKey: string;
  publishableKey: string;
  paidStatusId: number | null;
};

export async function getThawaniConfig(): Promise<ThawaniConfig> {
  const rows = await db.setting.findMany({
    where: { code: "payment_thawani" },
    select: { key: true, value: true },
  });
  const values = new Map(rows.map((row) => [row.key, row.value]));

  const test = values.get("payment_thawani_test");
  const mode: "uat" | "live" = test === "uat" ? "uat" : "live";
  const statusId = Number(values.get("payment_thawani_order_status_id") ?? "");
  const configured = values.get("payment_thawani_status") === "1";
  const raw = process.env.THAWANI_ENABLED;
  const envFlag = raw === undefined ? "unset" : raw === "true" ? "true" : "other";

  return {
    enabled: envFlag === "true" && configured,
    configured,
    envFlag,
    mode,
    baseUrl: mode === "uat" ? "https://uatcheckout.thawani.om" : "https://checkout.thawani.om",
    secretKey: values.get("payment_thawani_secret_key") ?? "",
    publishableKey: values.get("payment_thawani_publishable_key") ?? "",
    paidStatusId: Number.isInteger(statusId) && statusId > 0 ? statusId : null,
  };
}

export type CreatedSession = { sessionId: string; payUrl: string };

export type ThawaniLine = { name: string; quantity: number; unitAmountBaisa: number };

/**
 * What the gateway receipt shows. The shopper sees the real products, so the
 * lines are sent by default; THAWANI_LINES=total falls back to the single
 * total line the old store sends, for a gateway that rejects long payloads.
 */
function payloadLines(lines: ThawaniLine[], totalBaisa: number, orderId: number) {
  if (process.env.THAWANI_LINES === "total" || lines.length === 0) {
    return [{ name: `Order ${orderId}`, unit_amount: totalBaisa, quantity: 1 }];
  }
  return lines.map((line) => ({
    name: line.name.slice(0, 40),
    unit_amount: line.unitAmountBaisa,
    quantity: line.quantity,
  }));
}

/**
 * Creates the checkout session for an order. Thawani bills in baisa (1000 to
 * the rial), and the line sent is the order total, which is what the old store
 * sends as well.
 */
export async function createThawaniSession(
  config: ThawaniConfig,
  order: { id: number; total: number; customerName: string; lines: ThawaniLine[] },
  urls: { success: string; cancel: string },
): Promise<CreatedSession> {
  const body = {
    client_reference_id: `order_${order.id}`,
    products: payloadLines(order.lines, Math.round(order.total * 1000), order.id),
    success_url: urls.success,
    cancel_url: urls.cancel,
    metadata: { customer: order.customerName, order_id: order.id },
  };

  const response = await fetch(`${config.baseUrl}/api/v1/checkout/session`, {
    method: "POST",
    headers: { "content-type": "application/json", "thawani-api-key": config.secretKey },
    body: JSON.stringify(body),
  });

  const payload = (await response.json().catch(() => null)) as
    | { code?: number; data?: { session_id?: string } }
    | null;

  const sessionId = payload?.data?.session_id;
  if (!response.ok || payload?.code !== 2004 || !sessionId) {
    throw new Error(`thawani session failed: HTTP ${response.status} code ${payload?.code ?? "?"}`);
  }

  return {
    sessionId,
    payUrl: `${config.baseUrl}/pay/${sessionId}?key=${encodeURIComponent(config.publishableKey)}`,
  };
}

export type SessionState = {
  sessionId: string;
  paymentStatus: string;
  totalBaisa: number;
};

/** Reads a session back from Thawani: this is the only trusted payment record. */
export async function fetchThawaniSession(
  config: ThawaniConfig,
  sessionId: string,
): Promise<SessionState | null> {
  const response = await fetch(
    `${config.baseUrl}/api/v1/checkout/session/${encodeURIComponent(sessionId)}`,
    { headers: { "thawani-api-key": config.secretKey } },
  );
  if (!response.ok) return null;

  const payload = (await response.json().catch(() => null)) as
    | { data?: { session_id?: string; payment_status?: string; total_amount?: number } }
    | null;
  const data = payload?.data;
  if (!data?.session_id) return null;

  return {
    sessionId: data.session_id,
    paymentStatus: String(data.payment_status ?? ""),
    totalBaisa: Number(data.total_amount ?? 0),
  };
}
