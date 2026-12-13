p = 'apps/api/src/queries/banners.ts'
s = open(p).read()

old = "export type AdminSeoUrl = { id: number; keyword: string; query: string; languageCode: string; storeId: number };"
new = "export type AdminSeoUrl = { id: number; keyword: string; query: string; languageCode: string; storeId: number; storeName: string };"
assert old in s, 'seo type'
s = s.replace(old, new, 1)

old = '''  const [rows, languages] = await Promise.all([
    db.seoUrl.findMany({ orderBy: { seo_url_id: "desc" }, take: limit }),
    getLanguages(),
  ]);
  const codeById = new Map(languages.map((language) => [language.id, language.code]));
  return rows.map((row) => ({
    id: row.seo_url_id,
    keyword: row.keyword,
    query: row.query,
    languageCode: codeById.get(row.language_id) ?? "",
    storeId: row.store_id,
  }));'''
new = '''  const [rows, languages, stores] = await Promise.all([
    db.seoUrl.findMany({ orderBy: { seo_url_id: "desc" }, take: limit }),
    getLanguages(),
    db.store.findMany({ select: { store_id: true, name: true } }),
  ]);
  const codeById = new Map(languages.map((language) => [language.id, language.code]));
  const storeName = new Map(stores.map((store) => [store.store_id, store.name]));
  return rows.map((row) => ({
    id: row.seo_url_id,
    keyword: row.keyword,
    query: row.query,
    languageCode: codeById.get(row.language_id) ?? "",
    storeId: row.store_id,
    storeName: storeName.get(row.store_id) ?? "",
  }));'''
assert old in s, 'seo query'
s = s.replace(old, new, 1)
open(p, 'w').write(s)

p = 'apps/web/lib/api/admin.ts'
s = open(p).read()
old = "export type AdminSeoUrl = { id: number; keyword: string; query: string; languageCode: string; storeId: number };"
new = "export type AdminSeoUrl = { id: number; keyword: string; query: string; languageCode: string; storeId: number; storeName: string };"
assert old in s, 'web seo type'
open(p, 'w').write(s.replace(old, new, 1))
print('seo api patched')
