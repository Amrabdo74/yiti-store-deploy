import { db } from "../common/db";

/**
 * Tax rates and the tax classes that use them.
 *
 * The old store keeps a rate (a percentage, or a fixed amount) tied to a geo
 * zone, and a class that lists which rates apply to a product. A product then
 * carries a class, so a rate cannot be deleted while a class still uses it.
 */

export type AdminTaxRate = {
  id: number;
  name: string;
  rate: number;
  type: string;
  geoZone: string;
  usedByClasses: number;
};

export type AdminTaxClass = {
  id: number;
  title: string;
  description: string;
  productCount: number;
  rules: { id: number; rateId: number; rateName: string; rate: number; based: string; priority: number }[];
};

export async function listTaxRates(): Promise<AdminTaxRate[]> {
  const [rates, zones, rules] = await Promise.all([
    db.taxRate.findMany({ orderBy: { tax_rate_id: "asc" } }),
    db.geoZone.findMany({ select: { geo_zone_id: true, name: true } }),
    db.taxRule.findMany({ select: { tax_rate_id: true } }),
  ]);
  const zoneName = new Map(zones.map((zone) => [zone.geo_zone_id, zone.name]));
  const used = new Map<number, number>();
  for (const rule of rules) used.set(rule.tax_rate_id, (used.get(rule.tax_rate_id) ?? 0) + 1);

  return rates.map((rate) => ({
    id: rate.tax_rate_id,
    name: rate.name,
    rate: Number(rate.rate),
    type: rate.type,
    geoZone: zoneName.get(rate.geo_zone_id) ?? "",
    usedByClasses: used.get(rate.tax_rate_id) ?? 0,
  }));
}

export async function listTaxClasses(): Promise<AdminTaxClass[]> {
  const [classes, rules, rates, counts] = await Promise.all([
    db.taxClass.findMany({ orderBy: { tax_class_id: "asc" } }),
    db.taxRule.findMany({ orderBy: [{ priority: "asc" }, { tax_rule_id: "asc" }] }),
    db.taxRate.findMany({ select: { tax_rate_id: true, name: true, rate: true } }),
    db.product.groupBy({ by: ["tax_class_id"], _count: { product_id: true } }),
  ]);
  const rateById = new Map(rates.map((rate) => [rate.tax_rate_id, rate]));
  const countByClass = new Map(counts.map((row) => [row.tax_class_id, row._count.product_id]));

  return classes.map((taxClass) => ({
    id: taxClass.tax_class_id,
    title: taxClass.title,
    description: taxClass.description,
    productCount: countByClass.get(taxClass.tax_class_id) ?? 0,
    rules: rules
      .filter((rule) => rule.tax_class_id === taxClass.tax_class_id)
      .map((rule) => ({
        id: rule.tax_rule_id,
        rateId: rule.tax_rate_id,
        rateName: rateById.get(rule.tax_rate_id)?.name ?? "",
        rate: Number(rateById.get(rule.tax_rate_id)?.rate ?? 0),
        based: rule.based,
        priority: rule.priority,
      })),
  }));
}

export async function createTaxRate(input: {
  name: string;
  rate: number;
  type: string;
  geoZoneId: number;
}): Promise<number> {
  const now = new Date();
  const row = await db.taxRate.create({
    data: {
      name: input.name,
      rate: input.rate,
      type: input.type,
      geo_zone_id: input.geoZoneId,
      date_added: now,
      date_modified: now,
    },
    select: { tax_rate_id: true },
  });
  return row.tax_rate_id;
}

export async function updateTaxRate(
  id: number,
  input: { name?: string; rate?: number; type?: string; geoZoneId?: number },
): Promise<void> {
  await db.taxRate.update({
    where: { tax_rate_id: id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.rate !== undefined ? { rate: input.rate } : {}),
      ...(input.type !== undefined ? { type: input.type } : {}),
      ...(input.geoZoneId !== undefined ? { geo_zone_id: input.geoZoneId } : {}),
      date_modified: new Date(),
    },
  });
}

export async function deleteTaxRate(id: number): Promise<void> {
  const used = await db.taxRule.count({ where: { tax_rate_id: id } });
  if (used > 0) throw new Error("rate-in-use");
  await db.taxRateToCustomerGroup.deleteMany({ where: { tax_rate_id: id } });
  await db.taxRate.delete({ where: { tax_rate_id: id } });
}

export async function createTaxClass(input: { title: string; description: string }): Promise<number> {
  const now = new Date();
  const row = await db.taxClass.create({
    data: { title: input.title, description: input.description, date_added: now, date_modified: now },
    select: { tax_class_id: true },
  });
  return row.tax_class_id;
}

export async function updateTaxClass(id: number, input: { title?: string; description?: string }): Promise<void> {
  await db.taxClass.update({
    where: { tax_class_id: id },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      date_modified: new Date(),
    },
  });
}

export async function deleteTaxClass(id: number): Promise<void> {
  const used = await db.product.count({ where: { tax_class_id: id } });
  if (used > 0) throw new Error("class-in-use");
  await db.taxRule.deleteMany({ where: { tax_class_id: id } });
  await db.taxClass.delete({ where: { tax_class_id: id } });
}

export async function addTaxRule(classId: number, rateId: number, based: string): Promise<number> {
  const row = await db.taxRule.create({
    data: { tax_class_id: classId, tax_rate_id: rateId, based, priority: 1 },
    select: { tax_rule_id: true },
  });
  return row.tax_rule_id;
}

export async function deleteTaxRule(id: number): Promise<void> {
  await db.taxRule.delete({ where: { tax_rule_id: id } });
}

export async function listGeoZones(): Promise<{ id: number; name: string }[]> {
  const rows = await db.geoZone.findMany({ select: { geo_zone_id: true, name: true }, orderBy: { geo_zone_id: "asc" } });
  return rows.map((row) => ({ id: row.geo_zone_id, name: row.name }));
}
