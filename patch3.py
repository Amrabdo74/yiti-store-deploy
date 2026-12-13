p = 'apps/web/app/admin/customer-groups/page.tsx'
s = open(p).read()
old = '''              <td className={`${td} text-ink-soft`} data-label="ترتيب الفرز">{group.sortOrder}</td>
              </td>
              <td className={td} data-label="تحرير">
                <form action={update} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={group.id} />
                  <input name="name" defaultValue={group.name} maxLength={32} className={`${input} w-36`} />
                  <input name="description" defaultValue={group.description} maxLength={255} className={`${input} w-56`} />
                  <select name="approval" defaultValue={group.approval ? "1" : "0"} className={`${input} w-32`}>
                    <option value="0">بدون موافقة</option>
                    <option value="1">تحتاج موافقة</option>
                  </select>
                  <button type="submit" className="text-xs text-brand-700 hover:underline">
                    حفظ
                  </button>
                </form>
              </td>
              <td className={td}>
                <form action={remove}>
                  <input type="hidden" name="id" value={group.id} />
                  <ConfirmButton label="حذف" message={`حذف مجموعة «${group.name}»؟`} />
                </form>
              </td>'''
new = '''              <td className={`${td} text-ink-soft`} data-label="ترتيب الفرز">{group.sortOrder}</td>
              <td className={td} data-label="تحرير">
                <div className="flex flex-wrap items-center gap-2">
                  <form action={update} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="id" value={group.id} />
                    <input name="name" defaultValue={group.name} maxLength={32} className={`${input} w-36`} />
                    <input name="description" defaultValue={group.description} maxLength={255} className={`${input} w-56`} />
                    <select name="approval" defaultValue={group.approval ? "1" : "0"} className={`${input} w-32`}>
                      <option value="0">بدون موافقة</option>
                      <option value="1">تحتاج موافقة</option>
                    </select>
                    <button type="submit" className="text-xs text-brand-700 hover:underline">
                      حفظ
                    </button>
                  </form>
                  <form action={remove}>
                    <input type="hidden" name="id" value={group.id} />
                    <ConfirmButton label="حذف" message={`حذف مجموعة «${group.name}»؟`} />
                  </form>
                </div>
              </td>'''
assert old in s, 'cg block'
open(p, 'w').write(s.replace(old, new, 1))
print('cg fixed')
