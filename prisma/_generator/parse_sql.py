import re, json, sys

path = sys.argv[1]
sql = open(path, encoding='utf-8', errors='replace').read()

# --- CREATE TABLE blocks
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
        typ = re.match(r'([a-zA-Z]+)(\(([^)]*)\))?', rest)
        base = typ.group(1).lower()
        args = typ.group(3)
        unsigned = 'unsigned' in rest.lower()
        notnull = 'NOT NULL' in rest.upper()
        auto = 'AUTO_INCREMENT' in rest.upper()
        dm = re.search(r'DEFAULT\s+(\'[^\']*\'|"[^"]*"|NULL|[^\s,]+)', rest, re.I)
        default = dm.group(1) if dm else None
        cols.append(dict(name=col, base=base, args=args, unsigned=unsigned,
                         notnull=notnull, auto=auto, default=default, raw=rest))
    tables[name] = dict(columns=cols, pk=None, uniques=[], indexes=[], fks=[])
    order.append(name)

# --- ALTER TABLE blocks
for name, body in re.findall(r'ALTER TABLE `([^`]+)`\n(.*?);\n', sql, re.S):
    t = tables.get(name)
    if not t:
        continue
    for m in re.finditer(r'ADD (PRIMARY KEY|UNIQUE KEY|KEY|CONSTRAINT [^\n]*?FOREIGN KEY)\s*(`([^`]+)`)?\s*\(([^)]*)\)', body):
        kind, _, keyname, cols = m.group(1), m.group(2), m.group(3), m.group(4)
        collist = [c.strip().strip('`') for c in cols.split(',') if c.strip()]
        if kind == 'PRIMARY KEY':
            t['pk'] = collist
        elif kind == 'UNIQUE KEY':
            t['uniques'].append(dict(name=keyname, cols=collist))
        elif kind == 'KEY':
            t['indexes'].append(dict(name=keyname, cols=collist))
        else:
            t['fks'].append(dict(name=keyname, cols=collist, raw=m.group(0)))

json.dump(dict(order=order, tables=tables), open(sys.argv[2], 'w'), ensure_ascii=False, indent=1)
print('tables:', len(tables))
print('with pk:', sum(1 for t in tables.values() if t['pk']))
print('no pk:', [n for n in order if not tables[n]['pk']])
print('fk constraints:', sum(len(t['fks']) for t in tables.values()))
print('indexes:', sum(len(t['indexes']) for t in tables.values()))
