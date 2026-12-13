/**
 * Which old admin route each dashboard endpoint belongs to.
 *
 * The old store does not grant screens, it grants routes: every route carries an
 * independent "open" and "change" flag, and an admin's group is the pair of
 * lists. Our dashboard is one API with its own paths, so each path is mapped
 * here to the old route that governs it - one row per endpoint, and a change
 * (POST, DELETE) needs the route's "change" flag while a read needs its "open"
 * flag.
 *
 * A key is `METHOD controllerPath/handlerPath`, exactly as the decorators spell
 * them. `null` means the endpoint is always allowed: signing in, the setup
 * screen, and the dashboard itself, which the old admin shows to every group.
 * An endpoint that is not in this table is refused for anyone who is not an
 * administrator: a missing row is a gap in this file, not a grant.
 */
export const ENDPOINT_ROUTE: Record<string, string | null> = {
  // Signing in and the dashboard: the old admin asks for no permission for these.
  "GET admin/state": null,
  "POST admin/setup": null,
  "POST admin/login": null,
  "GET admin/dashboard": null,

  // The store's own settings, and the mail setup that lives in them.
  "GET admin/settings": "setting/setting",
  "POST admin/settings": "setting/setting",
  "GET admin/mail/state": "setting/setting",
  "GET admin/mail/settings": "setting/setting",
  "POST admin/mail/settings": "setting/setting",
  "POST admin/mail/test": "setting/setting",

  // Reports, one route per old report screen.
  "GET admin/reports/sales": "extension/report/sale_order",
  "GET admin/reports/products": "extension/report/product_purchased",
  "GET admin/reports/customers": "extension/report/customer_order",

  // The admin's own groups and their route lists.
  "GET admin/user-groups": "user/user_permission",
  "GET admin/user-groups/:id": "user/user_permission",
  "POST admin/user-groups/:id": "user/user_permission",

  // Orders, and the status list the orders screen reads.
  "GET admin/orders": "sale/order",
  "GET admin/orders/:id": "sale/order",
  "POST admin/orders/:id/edit": "sale/order",
  "POST admin/orders/:id/delete": "sale/order",
  "POST admin/orders/:id/status": "sale/order",
  "GET admin/statuses": "sale/order",

  // Returns.
  "GET admin/returns": "sale/return",
  "GET admin/return-statuses": "sale/return",
  "POST admin/returns/:id/status": "sale/return",

  // The multi-vendor stores and their commission invoices.
  "GET admin/vendors": "extension/purpletree_multivendor/vendor",
  "GET admin/vendors/:id": "extension/purpletree_multivendor/vendor",
  "POST admin/vendors/:id/commission-invoices": "extension/purpletree_multivendor/commissioninvoice",

  // Catalog.
  "GET admin/products": "catalog/product",
  "GET admin/products/:id": "catalog/product",
  "POST admin/products": "catalog/product",
  "POST admin/products/:id": "catalog/product",
  "POST admin/products/:id/images": "catalog/product",
  "POST admin/products/:id/images/:imageId/primary": "catalog/product",
  "POST admin/products/:id/images/order": "catalog/product",
  "DELETE admin/products/:id/images/:imageId": "catalog/product",
  "GET admin/categories": "catalog/category",
  "GET admin/categories/tree": "catalog/category",
  "POST admin/categories": "catalog/category",
  "POST admin/categories/:id": "catalog/category",
  "POST admin/categories/:id/delete": "catalog/category",
  "POST admin/categories/:id/image": "catalog/category",
  "GET admin/manufacturers": "catalog/manufacturer",
  "POST admin/manufacturers": "catalog/manufacturer",
  "POST admin/manufacturers/:id": "catalog/manufacturer",
  "POST admin/manufacturers/:id/delete": "catalog/manufacturer",
  "GET admin/options": "catalog/option",
  "POST admin/options": "catalog/option",
  "POST admin/options/:id": "catalog/option",
  "POST admin/options/:id/delete": "catalog/option",
  "POST admin/options/:id/values": "catalog/option",
  "POST admin/option-values/:id": "catalog/option",
  "POST admin/option-values/:id/delete": "catalog/option",
  "GET admin/attributes": "catalog/attribute",
  "POST admin/attributes": "catalog/attribute",
  "POST admin/attributes/:id": "catalog/attribute",
  "POST admin/attributes/:id/delete": "catalog/attribute",
  "POST admin/attributes/:id/values": "catalog/attribute",
  "POST admin/attribute-values/:id": "catalog/attribute",
  "POST admin/attribute-values/:id/delete": "catalog/attribute",
  "GET admin/filters": "catalog/filter",
  "POST admin/filters": "catalog/filter",
  "POST admin/filters/:id": "catalog/filter",
  "POST admin/filters/:id/delete": "catalog/filter",
  "POST admin/filters/:id/values": "catalog/filter",
  "POST admin/filter-values/:id": "catalog/filter",
  "POST admin/filter-values/:id/delete": "catalog/filter",
  "GET admin/reviews": "catalog/review",
  "GET admin/reviews/:id": "catalog/review",
  "POST admin/reviews/:id/update": "catalog/review",
  "POST admin/reviews/:id/approve": "catalog/review",
  "POST admin/reviews/:id/delete": "catalog/review",
  "GET admin/information": "catalog/information",
  "POST admin/information": "catalog/information",
  "GET admin/downloads": "catalog/download",
  "GET admin/downloads/:id/file": "catalog/download",
  "POST admin/downloads": "catalog/download",
  "POST admin/downloads/:id": "catalog/download",
  "DELETE admin/downloads/:id": "catalog/download",
  "GET admin/stock-units": "localisation/stock_status",
  "POST admin/stock-statuses": "localisation/stock_status",
  "POST admin/stock-statuses/:id": "localisation/stock_status",
  "POST admin/stock-statuses/:id/delete": "localisation/stock_status",
  "POST admin/unit-classes": "localisation/length_class",
  "POST admin/unit-classes/:kind/:id": "localisation/length_class",
  "POST admin/unit-classes/:kind/:id/delete": "localisation/length_class",

  // Design.
  "GET admin/banners": "design/banner",
  "POST admin/banners": "design/banner",
  "POST admin/banners/:id": "design/banner",
  "POST admin/banners/:id/delete": "design/banner",
  "POST admin/banners/:id/images": "design/banner",
  "POST admin/banner-images/:id": "design/banner",
  "POST admin/banner-images/:id/delete": "design/banner",
  "GET admin/seo-urls": "design/seo_url",
  "POST admin/seo-urls": "design/seo_url",
  "POST admin/seo-urls/:id": "design/seo_url",
  "POST admin/seo-urls/:id/delete": "design/seo_url",
  "GET admin/layouts": "design/layout",
  "POST admin/layouts": "design/layout",
  "POST admin/layouts/:id": "design/layout",
  "POST admin/layouts/:id/delete": "design/layout",
  "POST admin/layouts/:id/routes": "design/layout",
  "POST admin/layout-routes/:id/delete": "design/layout",

  // Which customer group may use which payment or shipping method. The old
  // admin edits this on each method's own settings page, under this menu.
  "GET admin/group-permissions": "extension/extension/payment",
  "POST admin/group-permissions": "extension/extension/payment",

  // Sales.
  "GET admin/vouchers": "sale/voucher",
  "POST admin/vouchers": "sale/voucher",
  "POST admin/vouchers/:id": "sale/voucher",
  "POST admin/vouchers/:id/delete": "sale/voucher",
  "GET admin/coupons": "marketing/coupon",
  "POST admin/coupons": "marketing/coupon",
  "POST admin/coupons/:id": "marketing/coupon",
  "POST admin/coupons/:id/delete": "marketing/coupon",

  // Customers.
  "GET admin/customers": "customer/customer",
  "GET admin/customers/:id": "customer/customer",
  "GET admin/customer-groups": "customer/customer_group",
  "POST admin/customer-groups": "customer/customer_group",
  "POST admin/customer-groups/:id": "customer/customer_group",
  "POST admin/customer-groups/:id/delete": "customer/customer_group",
  "GET admin/approvals": "customer/customer_approval",
  "POST admin/approvals/:customerId": "customer/customer_approval",
  "GET admin/rewards": "customer/customer",
  "GET admin/rewards/:customerId": "customer/customer",
  "POST admin/rewards/:customerId": "customer/customer",

  // Marketing.
  "GET admin/newsletter": "marketing/marketing",
  "POST admin/newsletter/:id/delete": "marketing/marketing",
  "GET admin/messages": "marketing/contact",
  "POST admin/messages/:id/delete": "marketing/contact",

  // Localisation.
  "GET admin/store-settings": "localisation/language",
  "POST admin/store-settings/language/:id": "localisation/language",
  "POST admin/store-settings/currency/:id": "localisation/currency",
  "POST admin/store-settings/country/:id": "localisation/country",
  "GET admin/order-statuses": "localisation/order_status",
  "POST admin/order-statuses": "localisation/order_status",
  "POST admin/order-statuses/:id": "localisation/order_status",
  "POST admin/order-statuses/:id/delete": "localisation/order_status",
  "GET admin/taxes": "localisation/tax_class",
  "POST admin/tax-classes": "localisation/tax_class",
  "POST admin/tax-classes/:id": "localisation/tax_class",
  "POST admin/tax-classes/:id/delete": "localisation/tax_class",
  "POST admin/tax-classes/:id/rules": "localisation/tax_class",
  "POST admin/tax-rules/:id/delete": "localisation/tax_class",
  "POST admin/tax-rates": "localisation/tax_rate",
  "POST admin/tax-rates/:id": "localisation/tax_rate",
  "POST admin/tax-rates/:id/delete": "localisation/tax_rate",

  // Users and API users.
  "GET admin/users": "user/user",
  "POST admin/users": "user/user",
  "POST admin/users/:id": "user/user",
  "POST admin/users/:id/delete": "user/user",
  "GET admin/api-users": "user/api",
  "POST admin/api-users": "user/api",
  "POST admin/api-users/:id": "user/api",
  "POST admin/api-users/:id/key": "user/api",
  "POST admin/api-users/:id/ips": "user/api",
  "POST admin/api-users/:id/delete": "user/api",
  "POST admin/api-ips/:id/delete": "user/api",
};

/**
 * The route that governs one endpoint.
 *
 * `{ route: null }` is always allowed, `{ route: "sale/order" }` needs that
 * route's flag, and `undefined` means the endpoint has no row above and must be
 * refused for anyone who is not an administrator.
 */
export function routeFor(method: string, path: string): { route: string | null } | undefined {
  const key = `${method.toUpperCase()} ${path.replace(/^\/+|\/+$/g, "")}`;
  if (!Object.prototype.hasOwnProperty.call(ENDPOINT_ROUTE, key)) return undefined;
  return { route: ENDPOINT_ROUTE[key] };
}
