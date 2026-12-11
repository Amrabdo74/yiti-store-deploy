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
 * The store's own settings are the only source of truth (oc_setting, group
 * payment_thawani): the switch, the keys and the status a paid order moves to,
 * the way the old store works.
 *
 * The host panel does not keep an environment variable, and it still carries an
 * old THAWANI_ENABLED=false from an earlier deploy that nobody can change, so
 * the kill switch is a separate variable, THAWANI_DISABLED: only an explicit
 * `true` turns payment off. Absent, which is how it ships, the database decides.
 */
export type ThawaniConfig = {
  enabled: boolean;
  /** The store's own switch: payment_thawani_status = 1 in oc_setting. */
  configured: boolean;
  /** The database on its own: switch on, and both keys stored. */
  enabledFromDb: boolean;
  hasSecretKey: boolean;
  hasPublishableKey: boolean;
  /** Why payment is off, in the order it was checked. Empty when it is on. */
  blockedBy: ("status_off" | "no_secret_key" | "no_publishable_key" | "env_switch_off")[];
  /** The optional kill switch (THAWANI_DISABLED), and what it currently says. */
  killSwitch: { name: string; state: "unset" | "true" | "false" | "other" };
  baseUrl: string;
  /** "uat" for the test gateway, "live" for the real one. */
  mode: "uat" | "live";
  secretKey: string;
  publishableKey: string;
  paidStatusId: number | null;
};

/**
 * Reads the optional kill switch. Host panels store what people type, so the
 * value is trimmed and unquoted first: `TRUE`, `1` and `yes` all mean on.
 */
function readEnvSwitch(raw: string | undefined): ThawaniConfig["killSwitch"]["state"] {
  if (raw === undefined) return "unset";
  const value = raw.trim().replace(/^["']|["']$/g, "").trim().toLowerCase();
  if (value === "") return "unset";
  if (["true", "1", "yes", "on"].includes(value)) return "true";
  if (["false", "0", "no", "off"].includes(value)) return "false";
  return "other";
}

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
  const secretKey = values.get("payment_thawani_secret_key") ?? "";
  const publishableKey = values.get("payment_thawani_publishable_key") ?? "";
  const hasSecretKey = secretKey !== "";
  const hasPublishableKey = publishableKey !== "";
  const killState = readEnvSwitch(process.env.THAWANI_DISABLED);

  const blockedBy: ThawaniConfig["blockedBy"] = [];
  if (!configured) blockedBy.push("status_off");
  if (!hasSecretKey) blockedBy.push("no_secret_key");
  if (!hasPublishableKey) blockedBy.push("no_publishable_key");
  if (killState === "true") blockedBy.push("env_switch_off");

  const enabledFromDb = configured && hasSecretKey && hasPublishableKey;

  return {
    enabled: enabledFromDb && killState !== "true",
    configured,
    enabledFromDb,
    hasSecretKey,
    hasPublishableKey,
    blockedBy,
    killSwitch: { name: "THAWANI_DISABLED", state: killState },
    mode,
    baseUrl: mode === "uat" ? "https://uatcheckout.thawani.om" : "https://checkout.thawani.om",
    secretKey,
    publishableKey,
    paidStatusId: Number.isInteger(statusId) && statusId > 0 ? statusId : null,
  };
}

export type CreatedSession = { sessionId: string; payUrl: string };

/**
 * A refused session, with everything the gateway said.
 *
 * The message alone ("HTTP 400") tells nobody why a payment cannot start, so
 * the status, the gateway's own code and description, the reference we sent and
 * the amount are kept together and written to the log as one line. Nothing
 * secret goes in: no key, no card, no customer contact.
 */
export class ThawaniSessionError extends Error {
  constructor(
    message: string,
    readonly detail: {
      status: number;
      code: number | null;
      description: string;
      reference: string;
      amountBaisa: number;
      body: string;
    },
  ) {
    super(message);
    this.name = "ThawaniSessionError";
  }
}

/**
 * The last failures, for the dashboard.
 *
 * The host's own log is not readable from here, so the last few refusals are
 * kept in memory as well and served to a signed-in admin. A restart clears
 * them, which is the point: they are a diagnostic, not a record.
 */
export type PaymentFailure = {
  at: string;
  status: number;
  code: number | null;
  description: string;
  reference: string;
  amountBaisa: number;
  baseUrl: string;
  body: string;
};

const recentFailures: PaymentFailure[] = [];

export function recordPaymentFailure(failure: PaymentFailure): void {
  recentFailures.unshift(failure);
  if (recentFailures.length > 20) recentFailures.length = 20;
  // One line, no secrets: what was sent and what came back.
  console.log(`[thawani:session:failed] ${JSON.stringify(failure)}`);
}

export function paymentFailures(): PaymentFailure[] {
  return recentFailures;
}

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

  const raw = await response.text().catch(() => "");
  const payload = ((): { code?: number; description?: string; data?: { session_id?: string } } | null => {
    try {
      return JSON.parse(raw) as { code?: number; description?: string; data?: { session_id?: string } };
    } catch {
      return null;
    }
  })();

  const sessionId = payload?.data?.session_id;
  if (!response.ok || payload?.code !== 2004 || !sessionId) {
    const detail = {
      status: response.status,
      code: typeof payload?.code === "number" ? payload.code : null,
      description: String(payload?.description ?? "").slice(0, 200),
      reference: body.client_reference_id,
      amountBaisa: Math.round(order.total * 1000),
      body: raw.slice(0, 600),
    };
    recordPaymentFailure({ at: new Date().toISOString(), ...detail, baseUrl: config.baseUrl });
    throw new ThawaniSessionError(
      `thawani session failed: HTTP ${detail.status} code ${detail.code ?? "?"} ${detail.description}`.trim(),
      detail,
    );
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
