import { db } from "../common/db";

/**
 * إعدادات WA Client: the module's own settings, kept in oc_setting the way the
 * old admin keeps them. Nothing here sends anything on its own; the send screen
 * reads these to know whether a gateway is configured.
 */
export type WaclientSettings = {
  status: boolean;
  token: string;
  instance: string;
  countryCode: string;
  delay: string;
  delayMessages: string;
};

const KEYS = {
  status: "module_waclient_status",
  token: "module_waclient_username",
  instance: "module_waclient_password",
  countryCode: "module_waclient_countrycode_phone",
  delay: "module_waclient_delay",
  delayMessages: "module_waclient_delay_messages",
} as const;

export async function getWaclientSettings(): Promise<WaclientSettings> {
  const rows = await db.setting.findMany({
    where: { key: { in: Object.values(KEYS) } },
    select: { key: true, value: true },
  });
  const values = new Map(rows.map((row) => [row.key, row.value ?? ""]));
  return {
    status: (values.get(KEYS.status) ?? "0") === "1",
    token: values.get(KEYS.token) ?? "",
    instance: values.get(KEYS.instance) ?? "",
    countryCode: values.get(KEYS.countryCode) ?? "",
    delay: values.get(KEYS.delay) ?? "",
    delayMessages: values.get(KEYS.delayMessages) ?? "",
  };
}

async function writeKey(code: string, key: string, value: string): Promise<void> {
  const existing = await db.setting.findFirst({ where: { store_id: 0, key }, select: { setting_id: true } });
  if (existing) {
    await db.setting.update({ where: { setting_id: existing.setting_id }, data: { value } });
    return;
  }
  await db.setting.create({ data: { store_id: 0, code, key, value, serialized: false } });
}

export async function saveWaclientSettings(input: WaclientSettings): Promise<void> {
  await writeKey("module_waclient", KEYS.status, input.status ? "1" : "0");
  await writeKey("module_waclient", KEYS.token, input.token);
  await writeKey("module_waclient", KEYS.instance, input.instance);
  await writeKey("module_waclient", KEYS.countryCode, input.countryCode);
  await writeKey("module_waclient", KEYS.delay, input.delay);
  await writeKey("module_waclient", KEYS.delayMessages, input.delayMessages);
}
