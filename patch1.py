import io

# 1. manufacturers: return sortOrder
p = 'apps/api/src/queries/manufacturers.ts'
s = open(p).read()
old = '    image: row.image ?? "",\n    productCount: countsById.get(row.manufacturer_id) ?? 0,'
new = '    image: row.image ?? "",\n    sortOrder: row.sort_order,\n    productCount: countsById.get(row.manufacturer_id) ?? 0,'
assert old in s, 'manufacturers rows'
open(p, 'w').write(s.replace(old, new, 1))

# 2. customer groups: return sortOrder
p = 'apps/api/src/queries/customer-groups.ts'
s = open(p).read()
old = '    approval: group.approval === 1,\n    customerCount: countByGroup.get(group.customer_group_id) ?? 0,'
new = '    approval: group.approval === 1,\n    sortOrder: group.sort_order,\n    customerCount: countByGroup.get(group.customer_group_id) ?? 0,'
assert old in s, 'groups rows'
open(p, 'w').write(s.replace(old, new, 1))

# 3. web types
p = 'apps/web/lib/api/admin.ts'
s = open(p).read()
old = 'export type AdminManufacturerRow = { id: number; name: string; image: string; productCount: number };'
new = 'export type AdminManufacturerRow = { id: number; name: string; image: string; sortOrder: number; productCount: number };'
assert old in s, 'manufacturer type'
s = s.replace(old, new, 1)
old = 'export type AdminCustomerGroup = {\n  id: number;\n  name: string;\n  description: string;\n  approval: boolean;\n  customerCount: number;\n};'
new = 'export type AdminCustomerGroup = {\n  id: number;\n  name: string;\n  description: string;\n  approval: boolean;\n  sortOrder: number;\n  customerCount: number;\n};'
assert old in s, 'group type'
s = s.replace(old, new, 1)
open(p, 'w').write(s)

# 4. api-side type for customer groups
p = 'apps/api/src/queries/customer-groups.ts'
s = open(p).read()
if 'export type AdminCustomerGroup = {' in s:
    old = '  approval: boolean;\n  customerCount: number;\n};'
    new = '  approval: boolean;\n  sortOrder: number;\n  customerCount: number;\n};'
    if old in s:
        s = s.replace(old, new, 1)
        open(p, 'w').write(s)
print('patched')
