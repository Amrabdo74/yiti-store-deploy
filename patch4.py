p = 'apps/web/app/admin/manufacturers/page.tsx'
s = open(p).read()

old = '''            <th className={th}>الماركة</th>
            <th className={th}>المنتجات</th>
            <th className={th}>تحرير</th>
            <th className={th}> </th>'''
new = '''            <th className={th}>اسم الشركة</th>
            <th className={th}>ترتيب الفرز</th>
            <th className={th}>تحرير</th>'''
assert old in s, 'head'
s = s.replace(old, new, 1)

old = '''              <td className={td} data-label="الماركة">
                <p className="font-medium text-ink">{row.name || "—"}</p>
                <p className="text-xs text-muted">#{row.id}</p>
              </td>
              <td className={`${td} text-ink-soft`} data-label="المنتجات">{row.productCount}</td>'''
new = '''              <td className={td} data-label="اسم الشركة">
                <p className="font-medium text-ink">{row.name || "—"}</p>
                <p className="text-xs text-muted">#{row.id}</p>
              </td>
              <td className={`${td} text-ink-soft`} data-label="ترتيب الفرز">{row.sortOrder}</td>'''
assert old in s, 'rows'
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('manufacturers trimmed')
