p = 'apps/web/app/admin/seo-urls/page.tsx'
s = open(p).read()

old = '''              <td className={`${td} text-xs text-muted`} data-label="اللغة">{row.languageCode || row.id}</td>
              <td className={td} data-label="تحرير">
                <form action={update} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={row.id} />
                  <input name="keyword" defaultValue={row.keyword} maxLength={255} className={`${input} w-48`} dir="ltr" />
                  <input name="query" defaultValue={row.query} maxLength={255} className={`${input} w-48`} dir="ltr" />
                  <button type="submit" className="text-xs text-brand-700 hover:underline">
                    حفظ
                  </button>
                </form>
              </td>
              <td className={td}>
                <form action={remove}>
                  <input type="hidden" name="id" value={row.id} />
                  <ConfirmButton label="حذف" message={`حذف الرابط «${row.keyword}»؟`} />
                </form>
              </td>'''
new = '''              <td className={`${td} text-xs text-ink-soft`} data-label="المتجر">{row.storeName || "—"}</td>
              <td className={`${td} text-xs text-muted`} data-label="اللغة">{row.languageCode || row.id}</td>
              <td className={td} data-label="تحرير">
                <div className="flex flex-wrap items-center gap-2">
                  <form action={update} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input name="keyword" defaultValue={row.keyword} maxLength={255} className={`${input} w-48`} dir="ltr" />
                    <input name="query" defaultValue={row.query} maxLength={255} className={`${input} w-48`} dir="ltr" />
                    <button type="submit" className="text-xs text-brand-700 hover:underline">
                      حفظ
                    </button>
                  </form>
                  <form action={remove}>
                    <input type="hidden" name="id" value={row.id} />
                    <ConfirmButton label="حذف" message={`حذف الرابط «${row.keyword}»؟`} />
                  </form>
                </div>
              </td>'''
assert old in s, 'seo rows'
open(p, 'w').write(s.replace(old, new, 1))
print('seo rows patched')
