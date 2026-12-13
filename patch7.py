p = 'apps/web/app/admin/seo-urls/page.tsx'
s = open(p).read()

old = '''            <th className={th}>الكلمة</th>
            <th className={th}>الصفحة</th>
            <th className={th}>اللغة</th>
            <th className={th}>تحرير</th>
            <th className={th}> </th>'''
new = '''            <th className={th}>استعلام</th>
            <th className={th}>كلمات</th>
            <th className={th}>المتجر</th>
            <th className={th}>اللغة</th>
            <th className={th}>تحرير</th>'''
assert old in s, 'seo head'
s = s.replace(old, new, 1)

old = '''              <td className={`${td} font-medium text-ink`} dir="ltr" data-label="الكلمة">'''
new = '''              <td className={`${td} font-medium text-ink`} dir="ltr" data-label="استعلام">'''
assert old in s, 'seo first cell'
s = s.replace(old, new, 1)

old = '''              <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="الصفحة">'''
new = '''              <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="كلمات">'''
assert old in s, 'seo second cell'
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('seo head patched')
