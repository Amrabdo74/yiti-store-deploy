p = 'apps/api/src/queries/api-users.ts'
s = open(p).read()
old = '''      status: user.status,
      dateAdded: user.date_added.toISOString(),'''
new = '''      status: user.status,
      dateAdded: user.date_added.toISOString(),
      dateModified: user.date_modified.toISOString(),'''
assert old in s, 'api rows'
s = s.replace(old, new, 1)
open(p, 'w').write(s)

p = 'apps/web/lib/api/admin.ts'
s = open(p).read()
old = '''export type AdminApiUser = {
  id: number;
  username: string;
  key: string;
  status: boolean;
  dateAdded: string;'''
new = '''export type AdminApiUser = {
  id: number;
  username: string;
  key: string;
  status: boolean;
  dateAdded: string;
  dateModified: string;'''
assert old in s, 'api type'
s = s.replace(old, new, 1)
open(p, 'w').write(s)

p = 'apps/web/app/admin/api-users/page.tsx'
s = open(p).read()
old = '''            <th className={th}>المستخدم</th>
            <th className={th}>المفتاح</th>
            <th className={th}>العناوين المسموحة</th>
            <th className={th}>الحالة</th>
            <th className={th}>جلسات</th>
            <th className={th}> </th>'''
new = '''            <th className={th}>اسم المستخدم API</th>
            <th className={th}>الحالة</th>
            <th className={th}>تاريخ الاضافة</th>
            <th className={th}>تاريخ التعديل</th>
            <th className={th}>تحرير</th>'''
assert old in s, 'api head'
s = s.replace(old, new, 1)
open(p, 'w').write(s)
print('api users head patched')
