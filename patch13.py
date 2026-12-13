import io,sys
def rw(path,pairs):
    s=io.open(path,encoding='utf-8').read()
    for old,new in pairs:
        if old not in s:
            print("MISS",path,old[:70].replace("\n","\\n")); sys.exit(1)
        s=s.replace(old,new,1)
    io.open(path,'w',encoding='utf-8').write(s)
    print("patched",path)

# ---- downloads: vendor store name in the row
rw('apps/api/src/admin/downloads.ts',[
("""  dateAdded: string;
  /** Whether the file itself is on this server; rows carried over from the old store may not be. */
  available: boolean;""",
"""  dateAdded: string;
  /** The seller's store that owns the file, as the old admin shows it; empty for the store's own files. */
  vendorStore: string;
  /** Whether the file itself is on this server; rows carried over from the old store may not be. */
  available: boolean;"""),
("""export async function downloadRows(): Promise<{ rows: DownloadRow[]; total: number }> {
  const [downloads, descriptions, languages] = await Promise.all([
    db.download.findMany({ orderBy: { download_id: "asc" } }),
    db.downloadDescription.findMany(),
    languageIds(),
  ]);
""",
"""export async function downloadRows(): Promise<{ rows: DownloadRow[]; total: number }> {
  const [downloads, descriptions, languages, vendorLinks] = await Promise.all([
    db.download.findMany({ orderBy: { download_id: "asc" } }),
    db.downloadDescription.findMany(),
    languageIds(),
    db.purpletreeVendorDownloads.findMany({ select: { download_id: true, seller_id: true } }),
  ]);

  // A seller is a customer; the store's own name lives in the vendor description.
  const sellerIds = [...new Set(vendorLinks.map((link) => link.seller_id))];
  const storeNames = sellerIds.length
    ? await db.kaVendorDescription.findMany({
        where: { customer_id: { in: sellerIds } },
        select: { customer_id: true, name: true, language_id: true },
      })
    : [];
  const storeName = new Map<number, string>();
  for (const row of storeNames) {
    if (!storeName.has(row.customer_id) || row.language_id === languages.ar) storeName.set(row.customer_id, row.name);
  }
  const storeByDownload = new Map<number, string>();
  for (const link of vendorLinks) {
    const name = storeName.get(link.seller_id);
    if (name && !storeByDownload.has(link.download_id)) storeByDownload.set(link.download_id, name);
  }
"""),
("""      dateAdded: download.date_added.toISOString(),
      available: present,""",
"""      dateAdded: download.date_added.toISOString(),
      vendorStore: storeByDownload.get(download.download_id) ?? "",
      available: present,"""),
])

# ---- admin users: date added
rw('apps/api/src/queries/admin.ts',[
("""  group: string;
  groupId: number;
};

/** Every admin account, the full administrator group first. */""",
"""  group: string;
  groupId: number;
  /** As MySQL writes it, so a zero date prints as empty instead of failing the whole list. */
  dateAdded: string;
};

/** Every admin account, the full administrator group first. */"""),
("""  const groups = await db.userGroup.findMany({ select: { user_group_id: true, name: true } });
  const names = new Map(groups.map((group) => [group.user_group_id, group.name]));
  return rows.map((row) => ({
    id: row.user_id,
    username: row.username,
    name: `${row.firstname} ${row.lastname}`.trim(),
    email: row.email,
    status: row.status,
    group: names.get(row.user_group_id) ?? "",
    groupId: row.user_group_id,
  }));""",
"""  const groups = await db.userGroup.findMany({ select: { user_group_id: true, name: true } });
  const names = new Map(groups.map((group) => [group.user_group_id, group.name]));
  // Read through CAST so a zero date comes back as text: Prisma rejects one, and
  // that would take the whole account list down with it.
  const dates = await db.$queryRaw<{ user_id: number; date_added: string | null }[]>`
    SELECT user_id, CAST(date_added AS CHAR) AS date_added FROM oc_user
  `;
  const dateById = new Map(dates.map((row) => [row.user_id, row.date_added ?? ""]));
  return rows.map((row) => ({
    id: row.user_id,
    username: row.username,
    name: `${row.firstname} ${row.lastname}`.trim(),
    email: row.email,
    status: row.status,
    group: names.get(row.user_group_id) ?? "",
    groupId: row.user_group_id,
    dateAdded: (dateById.get(row.user_id) ?? "").startsWith("0000") ? "" : (dateById.get(row.user_id) ?? ""),
  }));"""),
])

rw('apps/web/lib/api/admin.ts',[
("""export type AdminUserRow = {
  id: number;
  username: string;
  name: string;
  email: string;
  status: boolean;
  group: string;
  groupId: number;
};""",
"""export type AdminUserRow = {
  id: number;
  username: string;
  name: string;
  email: string;
  status: boolean;
  group: string;
  groupId: number;
  dateAdded: string;
};"""),
])
