import re, json, sys, collections

# usage: python3 gen_prisma.py <opencart-structure.sql> <out-schema.prisma>
SQL = sys.argv[1] if len(sys.argv) > 1 else 'opencart-structure.sql'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'schema.prisma'
sql = open(SQL, encoding='utf-8', errors='replace').read()

# ---------------------------------------------------------------- parse
tables = {}
order = []
for name, body in re.findall(r'CREATE TABLE `([^`]+)` \((.*?)\n\) ENGINE', sql, re.S):
    cols = []
    for line in body.split('\n'):
        line = line.strip().rstrip(',')
        if not line.startswith('`'):
            continue
        m = re.match(r'`([^`]+)`\s+(.*)$', line)
        if not m:
            continue
        col, rest = m.group(1), m.group(2)
        t = re.match(r'([a-zA-Z]+)(\(([^)]*)\))?', rest)
        cols.append(dict(name=col, base=t.group(1).lower(), args=t.group(3),
                         unsigned='unsigned' in rest.lower(),
                         notnull='NOT NULL' in rest.upper(),
                         auto='AUTO_INCREMENT' in rest.upper(),
                         default=(re.search(r'DEFAULT\s+(\'[^\']*\'|"[^"]*"|NULL|[^\s,]+)', rest, re.I).group(1)
                                  if re.search(r'DEFAULT\s+(\'[^\']*\'|"[^"]*"|NULL|[^\s,]+)', rest, re.I) else None),
                         raw=rest))
    tables[name] = dict(columns=cols, pk=None, uniques=[], indexes=[], colmap={c['name']: c for c in cols})
    order.append(name)

def first_paren_cols(s):
    i = s.find('(')
    if i < 0:
        return []
    depth, j = 0, i
    while j < len(s):
        if s[j] == '(':
            depth += 1
        elif s[j] == ')':
            depth -= 1
            if depth == 0:
                break
        j += 1
    inner = s[i + 1:j]
    return re.findall(r'`([^`]+)`', inner)

for name, body in re.findall(r'ALTER TABLE `([^`]+)`\n(.*?);\n', sql, re.S):
    t = tables.get(name)
    if not t:
        continue
    for item in re.split(r',\n\s*', body.strip()):
        item = item.strip().rstrip(',')
        if item.startswith('ADD PRIMARY KEY'):
            t['pk'] = first_paren_cols(item)
        elif item.startswith('ADD UNIQUE KEY'):
            nm = re.match(r'ADD UNIQUE KEY `([^`]+)`', item)
            t['uniques'].append(dict(name=nm.group(1) if nm else None, cols=first_paren_cols(item)))
        elif item.startswith('ADD KEY'):
            nm = re.match(r'ADD KEY `([^`]+)`', item)
            t['indexes'].append(dict(name=nm.group(1) if nm else None, cols=first_paren_cols(item)))
        elif item.startswith('MODIFY'):
            m = re.match(r'MODIFY `([^`]+)`\s+(.*)$', item, re.S)
            if m and m.group(1) in t['colmap']:
                c = t['colmap'][m.group(1)]
                c['auto'] = 'AUTO_INCREMENT' in m.group(2).upper()
                c['unsigned'] = 'unsigned' in m.group(2).lower()
                c['notnull'] = 'NOT NULL' in m.group(2).upper()

# ---------------------------------------------------------------- names
def model_name(table):
    base = table[3:] if table.startswith('oc_') else table
    parts = [p for p in re.split(r'_+', base) if p]
    return ''.join(p[:1].upper() + p[1:] for p in parts)

models = {}
used = set()
for tname in order:
    mn = model_name(tname)
    while mn in used:
        mn += 'Model'
    used.add(mn)
    models[tname] = mn

# ---------------------------------------------------------------- types
NATIVE = {
    'tinyint': 'TinyInt', 'smallint': 'SmallInt', 'mediumint': 'MediumInt',
    'int': 'Int', 'integer': 'Int', 'bigint': 'BigInt',
    'float': 'Float', 'double': 'Double', 'real': 'Double',
    'decimal': 'Decimal', 'numeric': 'Decimal',
    'varchar': 'VarChar', 'char': 'Char',
    'text': 'Text', 'tinytext': 'TinyText', 'mediumtext': 'MediumText', 'longtext': 'LongText',
    'date': 'Date', 'datetime': 'DateTime', 'timestamp': 'Timestamp', 'time': 'Time',
    'year': 'Year', 'json': 'Json',
    'blob': 'Blob', 'tinyblob': 'TinyBlob', 'mediumblob': 'MediumBlob', 'longblob': 'LongBlob',
    'binary': 'Binary', 'varbinary': 'VarBinary', 'bit': 'Bit',
}

def ptype(c):
    b, a = c['base'], c['args']
    if b == 'tinyint' and a == '1' and not c['unsigned']:
        return 'Boolean'
    return {'tinyint': 'Int', 'smallint': 'Int', 'mediumint': 'Int', 'int': 'Int', 'integer': 'Int',
            'bigint': 'BigInt', 'float': 'Float', 'double': 'Float', 'real': 'Float',
            'decimal': 'Decimal', 'numeric': 'Decimal', 'varchar': 'String', 'char': 'String',
            'text': 'String', 'tinytext': 'String', 'mediumtext': 'String', 'longtext': 'String',
            'date': 'DateTime', 'datetime': 'DateTime', 'timestamp': 'DateTime', 'time': 'DateTime',
            'year': 'Int', 'json': 'Json', 'blob': 'Bytes', 'tinyblob': 'Bytes', 'mediumblob': 'Bytes',
            'longblob': 'Bytes', 'binary': 'Bytes', 'varbinary': 'Bytes', 'bit': 'Bytes',
            'enum': 'String', 'set': 'String'}.get(b, 'String')

def native_attr(c):
    b, a = c['base'], c['args']
    if ptype(c) == 'Boolean':
        return ''
    n = NATIVE.get(b)
    if b in ('enum', 'set') or n is None:
        return ''
    if n in ('Decimal', 'VarChar', 'Char', 'Binary', 'VarBinary', 'Bit', 'DateTime', 'Timestamp', 'Time', 'Year'):
        if a:
            vals = ', '.join(x.strip() for x in a.split(','))
            return f'@db.{n}({vals})'
        if n in ('DateTime', 'Timestamp', 'Time'):
            return f'@db.{n}(0)'
        return f'@db.{n}'
    if c['unsigned'] and n in ('TinyInt', 'SmallInt', 'MediumInt', 'Int', 'BigInt', 'Float', 'Double', 'Decimal'):
        return f'@db.Unsigned{n}'
    if n in ('TinyInt', 'SmallInt', 'MediumInt'):
        return f'@db.{n}'
    return ''

def pr_str(s):
    return '"' + s.replace('\\', '\\\\').replace('"', '\\"') + '"'

def default_attr(c, pt):
    if c['auto']:
        return '@default(autoincrement())'
    d = c['default']
    if d is None or d.upper() == 'NULL':
        return ''
    s = d[1:-1] if (d.startswith("'") and d.endswith("'")) else d
    if pt == 'Boolean' and s in ('0', '1'):
        return '@default(true)' if s == '1' else '@default(false)'
    if pt in ('Int', 'BigInt', 'Float') and re.fullmatch(r'-?\d+(\.\d+)?', s):
        return f'@default({s})'
    if pt == 'Decimal' and re.fullmatch(r'-?\d+(\.\d+)?', s):
        return f'@default({s})'
    if pt == 'String' and d.startswith("'"):
        if re.match(r'^0000-00-00', s):
            return f'@default(dbgenerated({pr_str(d)}))'
        return f'@default({pr_str(s)})'
    if re.fullmatch(r'(current_timestamp|now)\(\)', s, re.I):
        return '@default(now())'
    if pt == 'Json':
        return ''
    return f'@default(dbgenerated({pr_str(d)}))'

# ---------------------------------------------------------------- relations
CORE = {
    'oc_product', 'oc_product_description', 'oc_product_to_category', 'oc_product_image',
    'oc_product_to_store', 'oc_product_attribute', 'oc_product_option', 'oc_product_option_value',
    'oc_product_special', 'oc_product_discount', 'oc_product_related', 'oc_product_reward',
    'oc_product_to_download', 'oc_product_to_layout', 'oc_product_filter',
    'oc_category', 'oc_category_description', 'oc_category_path', 'oc_category_to_store',
    'oc_manufacturer', 'oc_customer', 'oc_customer_group', 'oc_address',
    'oc_order', 'oc_order_product', 'oc_order_total', 'oc_order_option', 'oc_order_history',
    'oc_order_status', 'oc_store', 'oc_language', 'oc_review', 'oc_return', 'oc_return_history',
    'oc_stock_status', 'oc_tax_class', 'oc_weight_class', 'oc_length_class',
    'oc_currency', 'oc_country', 'oc_zone', 'oc_geo_zone',
    'oc_attribute', 'oc_attribute_description', 'oc_attribute_group', 'oc_attribute_group_description',
    'oc_option', 'oc_option_description', 'oc_option_value', 'oc_option_value_description',
    'oc_filter', 'oc_filter_description', 'oc_filter_group', 'oc_filter_group_description',
    'oc_download', 'oc_download_description', 'oc_recurring', 'oc_recurring_description',
    'oc_weight_class', 'oc_weight_class_description', 'oc_length_class', 'oc_length_class_description',
    'oc_tax_class', 'oc_tax_rate', 'oc_tax_rule', 'oc_tax_rate_to_customer_group',
    'oc_manufacturer_to_store', 'oc_category_to_store',
}
VENDOR = {t for t in order if t.startswith('oc_purpletree_') or t.startswith('oc_ka_')}
REL_TABLES = CORE | VENDOR

# single-column primary keys -> candidate targets
pk_targets = collections.defaultdict(list)
for t in order:
    pk = tables[t]['pk']
    if pk and len(pk) == 1:
        pk_targets[pk[0]].append(t)

edges = []
for t in order:
    if t not in REL_TABLES:
        continue
    if not tables[t]['pk'] and not tables[t]['uniques']:
        continue
    for c in tables[t]['columns']:
        if not c['name'].endswith('_id'):
            continue
        cands = [x for x in pk_targets.get(c['name'], [])
                 if x in REL_TABLES and ptype(tables[x]['colmap'][c['name']]) == ptype(c)]
        if len(cands) > 1:
            base = c['name'][:-3]
            narrowed = [x for x in cands if x[3:] == base or models[x].lower() == base.replace('_', '')]
            cands = narrowed
        if len(cands) == 1:
            if cands[0] == t and c['name'] in (tables[t]['pk'] or []):
                continue  # the column is this table's own primary key, not a reference
            edges.append(dict(child=t, fk=c['name'], parent=cands[0], ref=c['name'], name=None))

# hand-written edges the naming convention cannot infer
HAND = [
    ('oc_category', 'parent_id', 'oc_category', 'category_id', 'CategoryParent'),
    ('oc_product_related', 'related_id', 'oc_product', 'product_id', 'ProductRelatedRelated'),
    ('oc_purpletree_vendor_commissions', 'vendor_order_table_id', 'oc_purpletree_vendor_orders', 'id', None),
    ('oc_ka_vendor_description', 'customer_id', 'oc_ka_vendor', 'customer_id', 'KaVendorDescriptionVendor'),
    ('oc_ka_vendor_order', 'vendor_id', 'oc_ka_vendor', 'customer_id', 'KaVendorOrderVendor'),
    ('oc_ka_vendor_order', 'main_order_id', 'oc_order', 'order_id', 'KaVendorOrderMainOrder'),
]
have = {(e['child'], e['fk'], e['parent']) for e in edges}
for child, fk, parent, ref, nm in HAND:
    if (child, fk, parent) in have:
        continue
    if child in tables and parent in tables and fk in tables[child]['colmap']:
        edges = [x for x in edges if not (x['child'] == child and x['fk'] == fk)]
        edges.append(dict(child=child, fk=fk, parent=parent, ref=ref, name=nm))

# purpletree: a seller is a customer record, so seller_id points at oc_customer
for t in sorted(VENDOR):
    c = tables[t]['colmap'].get('seller_id')
    if c and ptype(c) == 'Int':
        edges.append(dict(child=t, fk='seller_id', parent='oc_customer', ref='customer_id', name=None))

pair_count = collections.Counter(tuple(sorted((e['child'], e['parent']))) for e in edges)
for e in edges:
    if (pair_count[tuple(sorted((e['child'], e['parent'])))] > 1 or e['child'] == e['parent']) and not e['name']:
        e['name'] = models[e['child']] + e['fk'][:-3].title().replace('_', '') + models[e['parent']]

def camel(s):
    return s[:1].lower() + s[1:]

def plural(name):
    c = camel(name)
    if c.endswith('y') and not c.endswith(('ay', 'ey', 'oy')):
        return c[:-1] + 'ies'
    if c.endswith('ss'):
        return c + 'es'
    if c.endswith('s'):
        return c
    if c.endswith(('x', 'ch', 'sh')):
        return c + 'es'
    return c + 's'

LIST_OVERRIDES = {
    ('oc_product_related', 'product_id'): 'productRelatedLinks',
    ('oc_product_related', 'related_id'): 'relatedProductLinks',
}

# assign field names
child_fields = collections.defaultdict(set)   # table -> used names
for t in order:
    child_fields[t] = {c['name'] for c in tables[t]['columns']}

parent_lists = collections.defaultdict(list)  # parent table -> list of (fieldname, child model, edge)

for e in edges:
    ct, pt_ = e['child'], e['parent']
    if ct == pt_:
        base = 'parent' if e['fk'] == 'parent_id' else e['fk'][:-3]
    else:
        base = e['fk'][:-3]
    fname = base
    while fname in child_fields[ct]:
        fname += 'Rel'
    child_fields[ct].add(fname)
    e['child_field'] = fname

    if ct == pt_:
        lname = 'children' if e['fk'] == 'parent_id' else plural(models[ct])
        while lname in child_fields[pt_]:
            lname += 'List'
        child_fields[pt_].add(lname)
    else:
        lname = plural(models[ct])
        while lname in child_fields[pt_]:
            lname += 'List'
        child_fields[pt_].add(lname)
    override = LIST_OVERRIDES.get((ct, e['fk']))
    if override:
        if override in child_fields[pt_]:
            override += 'List'
        child_fields[pt_].add(override)
        lname = override
    e['parent_field'] = lname
    parent_lists[pt_].append(e)

child_edges = collections.defaultdict(list)
for e in edges:
    child_edges[e['child']].append(e)

# ---------------------------------------------------------------- emit
lines = []
w = lines.append
w('// Prisma schema for the new yiti-store database.')
w('//')
w('// Derived from the structure-only dump of the old OpenCart 3 database')
w('// (MariaDB 12.3.4, 219 tables, no data). Table names are kept exactly as they')
w('// are in MySQL via @@map; field names are the column names.')
w('//')
w('// Conventions and caveats:')
w('//   * Every table from the dump is here. Tables with no primary key and no')
w('//     unique key are marked @@ignore (Prisma needs a unique criterion).')
w('//   * MySQL ENUM columns are mapped to String because Prisma enum values')
w('//     cannot contain spaces; the original values are listed in a /// comment.')
w('//   * The old database has almost no foreign keys (9, all in the purpletree')
w('//     tables), so relations below are logical, derived from the *_id naming')
w('//     convention. They are not enforced by the database.')
w('//   * OpenCart uses 0 as "none" in several foreign-key columns (guest orders')
w('//     carry customer_id = 0, root categories carry parent_id = 0, a product')
w('//     with no manufacturer carries manufacturer_id = 0). Those rows have no')
w('//     parent row, so filter before relying on a relation include.')
w('//   * seller_id in the purpletree tables points at a customer id (the vendor)')
w('//     but is not unique there, so it is kept as a plain column.')
w('')
w('generator client {')
w('  provider = "prisma-client-js"')
w('}')
w('')
w('datasource db {')
w('  provider = "mysql"')
w('  url      = env("DATABASE_URL")')
w('}')
w('')

for t in order:
    T = tables[t]
    mn = models[t]
    body = []
    if not T['pk'] and not T['uniques']:
        body.append('  @@ignore')
    # id field
    pk = T['pk']
    for c in T['columns']:
        attrs = []
        if pk and len(pk) == 1 and c['name'] == pk[0]:
            attrs.append('@id')
        d = default_attr(c, ptype(c))
        if d:
            attrs.append(d)
        na = native_attr(c)
        if na:
            attrs.append(na)
        typ = ptype(c) + ('' if c['notnull'] else '?')
        if c['base'] == 'enum' and c['args']:
            body.append(f"  /// enum values: {c['args']}")
        body.append(f"  {c['name']} {typ}" + (' ' + ' '.join(attrs) if attrs else ''))
    # relation fields
    for e in child_edges.get(t, []):
        pm = models[e['parent']]
        ref = e['ref']
        rname = f'"{e["name"]}", ' if e['name'] else ''
        body.append(f"  {e['child_field']} {pm}{'' if tables[t]['colmap'][e['fk']]['notnull'] else '?'} "
                    f"@relation({rname}fields: [{e['fk']}], references: [{ref}])")
    for e in parent_lists.get(t, []):
        rname = f'("{e["name"]}")' if e['name'] else ''
        body.append(f"  {e['parent_field']} {models[e['child']]}[] @relation{rname}")
    # block attributes
    if pk and len(pk) > 1:
        body.append('  @@id([' + ', '.join(pk) + '])')
    seen = set()
    for u in T['uniques']:
        if u['cols'] == pk or tuple(u['cols']) in seen:
            continue
        seen.add(tuple(u['cols']))
        nm = f', map: "{u["name"]}"' if u['name'] else ''
        body.append('  @@unique([' + ', '.join(u['cols']) + ']' + nm + ')')
    for i in T['indexes']:
        if i['cols'] == pk:
            continue
        nm = f', map: "{i["name"]}"' if i['name'] else ''
        body.append('  @@index([' + ', '.join(i['cols']) + ']' + nm + ')')
    body.append(f'  @@map("{t}")')
    w(f'/// {t}')
    w(f'model {mn} {{')
    for b in body:
        w(b)
    w('}')
    w('')

open(OUT, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print('models:', len(order))
print('relations:', len(edges))
print('lines:', len(lines))
