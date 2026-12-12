import { db } from "../common/db";
import { apiError } from "../common/errors";

/**
 * The layouts a page is built from.
 *
 * A layout is a name in oc_layout; oc_layout_route says which pages it covers
 * ("product/category", "common/home", ...) per store, and oc_layout_module
 * places a module in a position on it. A product can also point at its own
 * layout through oc_product_to_layout.
 *
 * The routes and the name are edited here. The module placements are shown as
 * they stand: a position is a theme's own word, and writing one that the theme
 * does not read would silently drop the module.
 */
export type AdminLayoutRoute = { id: number; route: string; storeId: number; storeName: string };
export type AdminLayoutModule = { id: number; code: string; name: string; position: string; sortOrder: number };
export type AdminLayout = {
  id: number;
  name: string;
  routes: AdminLayoutRoute[];
  modules: AdminLayoutModule[];
  productCount: number;
};

export async function listLayouts(): Promise<{ rows: AdminLayout[]; stores: { id: number; name: string }[] }> {
  const [layouts, routes, modules, moduleNames, stores, productCounts] = await Promise.all([
    db.layout.findMany({ orderBy: { layout_id: "asc" } }),
    db.layoutRoute.findMany({ orderBy: [{ layout_id: "asc" }, { layout_route_id: "asc" }] }),
    db.layoutModule.findMany({ orderBy: [{ layout_id: "asc" }, { sort_order: "asc" }, { layout_module_id: "asc" }] }),
    db.module.findMany({ select: { code: true, name: true } }),
    db.store.findMany({ select: { store_id: true, name: true }, orderBy: { store_id: "asc" } }),
    db.productToLayout.groupBy({ by: ["layout_id"], _count: { _all: true } }),
  ]);

  const storeName = new Map(stores.map((store) => [store.store_id, store.name]));
  const moduleName = new Map<string, string>();
  for (const row of moduleNames) {
    if (!moduleName.has(row.code)) moduleName.set(row.code, row.name);
  }
  const products = new Map(productCounts.map((row) => [row.layout_id, row._count._all]));

  const rows = layouts.map((layout) => ({
    id: layout.layout_id,
    name: layout.name,
    routes: routes
      .filter((route) => route.layout_id === layout.layout_id)
      .map((route) => ({
        id: route.layout_route_id,
        route: route.route,
        storeId: route.store_id,
        storeName: storeName.get(route.store_id) ?? String(route.store_id),
      })),
    modules: modules
      .filter((module) => module.layout_id === layout.layout_id)
      .map((module) => ({
        id: module.layout_module_id,
        code: module.code,
        name: moduleName.get(module.code) ?? module.code,
        position: module.position,
        sortOrder: module.sort_order,
      })),
    productCount: products.get(layout.layout_id) ?? 0,
  }));

  return { rows, stores: stores.map((store) => ({ id: store.store_id, name: store.name })) };
}

function cleanName(value: string): string {
  const name = value.trim();
  if (name === "") throw apiError(400, "name_required", "اسم الليّاوت مطلوب.");
  if (name.length > 64) throw apiError(400, "name_too_long", "اسم الليّاوت أطول من ٦٤ حرف.");
  return name;
}

export async function createLayout(name: string): Promise<number> {
  const created = await db.layout.create({ data: { name: cleanName(name) }, select: { layout_id: true } });
  return created.layout_id;
}

export async function renameLayout(id: number, name: string): Promise<void> {
  const existing = await db.layout.findUnique({ where: { layout_id: id }, select: { layout_id: true } });
  if (!existing) throw apiError(404, "not_found", "الليّاوت مش موجود.");
  await db.layout.update({ where: { layout_id: id }, data: { name: cleanName(name) } });
}

export async function deleteLayout(id: number): Promise<void> {
  const existing = await db.layout.findUnique({ where: { layout_id: id }, select: { layout_id: true } });
  if (!existing) throw apiError(404, "not_found", "الليّاوت مش موجود.");
  const used = await db.productToLayout.count({ where: { layout_id: id } });
  if (used > 0) throw apiError(409, "layout_in_use", "فيه منتجات بتستخدم الليّاوت ده، شيله منها الأول.");
  await db.layoutRoute.deleteMany({ where: { layout_id: id } });
  await db.layoutModule.deleteMany({ where: { layout_id: id } });
  await db.layout.delete({ where: { layout_id: id } });
}

export async function addLayoutRoute(layoutId: number, route: string, storeId: number): Promise<number> {
  const existing = await db.layout.findUnique({ where: { layout_id: layoutId }, select: { layout_id: true } });
  if (!existing) throw apiError(404, "not_found", "الليّاوت مش موجود.");
  const clean = route.trim().replace(/^\/+|\/+$/g, "");
  if (clean.length > 64) throw apiError(400, "route_too_long", "اسم الصفحة أطول من ٦٤ حرف.");
  const duplicate = await db.layoutRoute.findFirst({
    where: { layout_id: layoutId, store_id: storeId, route: clean },
    select: { layout_route_id: true },
  });
  if (duplicate) throw apiError(409, "route_exists", "الصفحة دي متسجلة على الليّاوت ده بالفعل.");
  const created = await db.layoutRoute.create({
    data: { layout_id: layoutId, store_id: storeId, route: clean },
    select: { layout_route_id: true },
  });
  return created.layout_route_id;
}

export async function deleteLayoutRoute(id: number): Promise<void> {
  const existing = await db.layoutRoute.findUnique({ where: { layout_route_id: id }, select: { layout_route_id: true } });
  if (!existing) throw apiError(404, "not_found", "الصفحة مش موجودة على الليّاوت.");
  await db.layoutRoute.delete({ where: { layout_route_id: id } });
}
