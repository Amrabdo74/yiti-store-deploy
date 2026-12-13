p = 'apps/web/app/admin/customer-groups/page.tsx'
s = open(p).read()
old = '''            <th className={th}>المجموعة</th>
            <th className={th}>الوصف</th>
            <th className={th}>العملاء</th>
            <th className={th}>الموافقة</th>
            <th className={th}>تحرير</th>
            <th className={th}> </th>'''
new = '''            <th className={th}>اسم مجموعة العميل</th>
            <th className={th}>ترتيب الفرز</th>
            <th className={th}>تحرير</th>'''
assert old in s, 'cg head'
s = s.replace(old, new, 1)

old = '''              <td className={`${td} font-medium text-ink`} data-label="المجموعة">{group.name || "—"}</td>
              <td className={`${td} text-ink-soft`} data-label="الوصف">{group.description || "—"}</td>
              <td className={`${td} text-ink-soft`} data-label="العملاء">{group.customerCount}</td>
              <td className={td} data-label="الموافقة">
                <StatusPill tone={group.approval ? "warn" : "neutral"}>
                  {group.approval ? "تحتاج موافقة" : "بدون موافقة"}
                </StatusPill>'''
new = '''              <td className={`${td} font-medium text-ink`} data-label="اسم مجموعة العميل">{group.name || "—"}</td>
              <td className={`${td} text-ink-soft`} data-label="ترتيب الفرز">{group.sortOrder}</td>'''
assert old in s, 'cg rows'
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('customer groups trimmed')
