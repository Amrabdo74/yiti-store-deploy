p = 'apps/web/app/admin/api-users/page.tsx'
s = open(p).read()

start = s.index('              <td className={td} data-label="المستخدم">')
end = s.index('            </tr>\n          ))}', start)
new_cells = '''              <td className={td} data-label="اسم المستخدم API">
                <p className="font-medium text-ink" dir="ltr">
                  {row.username}
                </p>
                <p className="text-xs text-muted">#{row.id}</p>
              </td>
              <td className={td} data-label="الحالة">{row.status ? <StatusPill tone="ok">مفتوح</StatusPill> : <StatusPill tone="neutral">مقفول</StatusPill>}</td>
              <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="تاريخ الاضافة">{row.dateAdded.slice(0, 10)}</td>
              <td className={`${td} text-xs text-ink-soft`} dir="ltr" data-label="تاريخ التعديل">{row.dateModified.slice(0, 10)}</td>
              <td className={td} data-label="تحرير">
                <details>
                  <summary className="cursor-pointer text-xs text-brand-700">تحرير</summary>
                  <div className="mt-2 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-ink-soft" dir="ltr">
                        {row.key.slice(0, 6)}…{row.key.slice(-4)}
                      </span>
                      <form action={regenerate}>
                        <input type="hidden" name="id" value={row.id} />
                        <button type="submit" className="text-xs text-brand-700 hover:underline">
                          مفتاح جديد
                        </button>
                      </form>
                    </div>
                    <ul className="space-y-1">
                      {row.ips.map((entry) => (
                        <li key={entry.id} className="flex items-center gap-2 text-xs text-ink-soft">
                          <span dir="ltr" className="font-mono">
                            {entry.ip}
                          </span>
                          <form action={removeIp}>
                            <input type="hidden" name="ipId" value={entry.id} />
                            <button type="submit" className="text-xs text-danger-700 hover:underline">
                              حذف
                            </button>
                          </form>
                        </li>
                      ))}
                    </ul>
                    <form action={addIp} className="flex items-center gap-2">
                      <input type="hidden" name="id" value={row.id} />
                      <input name="ip" maxLength={40} placeholder="عنوان جديد" className={`${input} w-32`} dir="ltr" />
                      <button type="submit" className="text-xs text-brand-700 hover:underline">
                        إضافة
                      </button>
                    </form>
                    <div className="flex items-center gap-3">
                      <form action={toggle}>
                        <input type="hidden" name="id" value={row.id} />
                        <input type="hidden" name="status" value={row.status ? "0" : "1"} />
                        <button type="submit" className="text-xs text-brand-700 hover:underline">
                          {row.status ? "اقفله" : "افتحه"}
                        </button>
                      </form>
                      <form action={remove}>
                        <input type="hidden" name="id" value={row.id} />
                        <ConfirmButton label="حذف" message={`حذف المستخدم «${row.username}»؟`} />
                      </form>
                    </div>
                  </div>
                </details>
              </td>
'''
s = s[:start] + new_cells + s[end:]
open(p, 'w').write(s)
print('api users rows rebuilt')
