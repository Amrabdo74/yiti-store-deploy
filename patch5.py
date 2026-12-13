p = 'apps/web/app/admin/manufacturers/page.tsx'
s = open(p).read()
old = '''              <td className={td} data-label="تحرير">
                <form action={rename} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={row.id} />
                  <input name="name" defaultValue={row.name} maxLength={64} className={`${input} w-48`} />
                  <input
                    name="image"
                    defaultValue={row.image}
                    maxLength={255}
                    placeholder="رابط الصورة"
                    className={`${input} w-56`}
                    dir="ltr"
                  />
                  <button type="submit" className="text-xs text-brand-700 hover:underline">
                    حفظ
                  </button>
                </form>
              </td>
              <td className={td}>
                <form action={remove}>
                  <input type="hidden" name="id" value={row.id} />
                  <ConfirmButton label="حذف" message={`حذف الماركة «${row.name}»؟`} />
                </form>
              </td>'''
new = '''              <td className={td} data-label="تحرير">
                <div className="flex flex-wrap items-center gap-2">
                  <form action={rename} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={row.id} />
                    <input name="name" defaultValue={row.name} maxLength={64} className={`${input} w-48`} />
                    <input
                      name="image"
                      defaultValue={row.image}
                      maxLength={255}
                      placeholder="رابط الصورة"
                      className={`${input} w-56`}
                      dir="ltr"
                    />
                    <button type="submit" className="text-xs text-brand-700 hover:underline">
                      حفظ
                    </button>
                  </form>
                  <form action={remove}>
                    <input type="hidden" name="id" value={row.id} />
                    <ConfirmButton label="حذف" message={`حذف الماركة «${row.name}»؟`} />
                  </form>
                </div>
              </td>'''
assert old in s, 'mf block'
open(p, 'w').write(s.replace(old, new, 1))
print('manufacturers fixed')
