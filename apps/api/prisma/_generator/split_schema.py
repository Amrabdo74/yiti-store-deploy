"""Split the single-file Prisma schema into domain files under prisma/schema/.

usage: python3 split_schema.py <single-schema.prisma> <out-dir>
"""
import os
import re
import sys

src, out_dir = sys.argv[1], sys.argv[2]
text = open(src, encoding='utf-8').read()

# ---------------------------------------------------------------- model blocks
blocks = {}
order = []
for m in re.finditer(r'^/// (oc_[a-z0-9_]+)\n(model \w+ \{.*?^\})\n', text, re.S | re.M):
    blocks[m.group(1)] = m.group(2) + '\n'
    order.append(m.group(1))

# ---------------------------------------------------------------- domains
def domain(t):
    n = t[3:]
    if n.startswith(('purpletree_', 'ka_')):
        return 'vendors'
    if n.startswith('journal3_') or n in {
        'information', 'information_description', 'information_to_layout', 'information_to_store',
        'banner', 'banner_image', 'layout', 'layout_module', 'layout_route', 'module', 'theme',
        'translation', 'upload', 'browser_notification', 'seo_url', 'category_to_layout',
        'product_to_layout',
    }:
        return 'cms'
    if n.startswith(('order', 'return_', 'voucher')) or n in {'shipping_courier', 'cart'}:
        return 'orders'
    if n.startswith(('coupon', 'googleshopping_', 'google_base_')) or n in {
        'marketing', 'customer_affiliate', 'customer_reward', 'customer_transaction', 'statistics',
    }:
        return 'marketing'
    if n.startswith('customer') or n in {'address', 'review', 'custom_field', 'custom_field_description',
                                         'custom_field_value', 'custom_field_value_description',
                                         'custom_field_customer_group'}:
        return 'customers'
    if n.startswith(('product', 'category', 'attribute', 'option', 'filter', 'manufacturer', 'download',
                     'recurring', 'stock_status', 'weight_class', 'length_class', 'tax_')) or n == 'tax_class':
        return 'catalog'
    return 'system'

groups = {}
for t in order:
    groups.setdefault(domain(t), []).append(t)

TITLES = {
    'catalog': ('Catalog', 'Products, descriptions, images, categories, attributes, options, filters,\n'
                           'manufacturers, downloads, recurring profiles, stock status and tax classes.'),
    'orders': ('Orders', 'Orders, order lines, totals, statuses, history, vouchers, returns and shipping couriers.'),
    'customers': ('Customers', 'Customer accounts, groups, addresses, reviews and custom fields.'),
    'vendors': ('Vendors', 'Every purpletree multi-vendor table plus the ka_vendor add-on tables.\n'
                           'A seller is a customer record, so seller_id points at Customer.customer_id.'),
    'cms': ('CMS', 'Journal3 blog and theme tables, information pages, banners, layouts, modules,\n'
                   'translations, uploads and SEO urls.'),
    'marketing': ('Marketing', 'Coupons, affiliate data, reward points, store credit, statistics and the\n'
                               'Google Shopping / Google Base feeds.'),
    'system': ('System', 'Store, language, currency, settings, sessions, users, geo data, extensions,\n'
                         'API access and other platform tables.'),
}

BASE = '''// Prisma schema — base file
//
// The schema is split by domain (multi-file schema). Every file lives in
// prisma/schema/ and Prisma reads them as one schema.
//
// Derived from the structure-only dump of the old OpenCart 3 database
// (MariaDB 12.3.4, 219 tables, no data). Table names are kept exactly as they
// are in MySQL via @@map; field names are the column names.
//
// Conventions and caveats:
//   * Tables with no primary key and no unique key are marked @@ignore
//     (Prisma needs a unique criterion).
//   * MySQL ENUM columns are mapped to String because Prisma enum values
//     cannot contain spaces; the original values are listed in a /// comment.
//   * The old database has almost no foreign keys (9, all in the purpletree
//     tables), so relations are logical, derived from the *_id naming
//     convention. They are not enforced by the database.
//   * OpenCart uses 0 as "none" in several foreign-key columns (guest orders
//     carry customer_id = 0, root categories carry parent_id = 0, a product
//     with no manufacturer carries manufacturer_id = 0). Those rows have no
//     parent row, so filter before relying on a relation include.
//   * seller_id in the purpletree tables points at a customer id (the vendor)
//     but is not unique there, so it is kept as a plain column plus a relation
//     on Customer.

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "mysql"
  url      = env("DATABASE_URL")
}
'''

os.makedirs(out_dir, exist_ok=True)
with open(os.path.join(out_dir, 'base.prisma'), 'w', encoding='utf-8') as f:
    f.write(BASE)

for name in ['catalog', 'orders', 'customers', 'vendors', 'cms', 'marketing', 'system']:
    title, desc = TITLES[name]
    tables = groups.get(name, [])
    body = ['// Prisma schema — %s' % title, '//', '// ' + desc.replace('\n', '\n// '), '',
            '// Tables: %d' % len(tables), '']
    body += [blocks[t] for t in tables]
    with open(os.path.join(out_dir, name + '.prisma'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(body).rstrip() + '\n')

print('total models:', len(order))
for k in ['catalog', 'orders', 'customers', 'vendors', 'cms', 'marketing', 'system']:
    print(f'{k:10s}', len(groups.get(k, [])))
missing = [t for t in order if not blocks[t].strip()]
print('empty blocks:', missing)
