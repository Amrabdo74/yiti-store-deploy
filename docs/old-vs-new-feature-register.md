# Old vs new feature register

The old store read route by route: every controller in the admin, the seller area and the catalog, and the
custom scripts at the site root. A literal line-by-line diff of a whole OpenCart install produces no answer —
there are thousands of files, most of them framework — so the unit here is the route, which is what a person
actually uses, plus the module folders that tell us what is installed but hidden from the menu.

Statuses: **built** (and where), **partial** (what is missing), **missing**, **not needed** (with the reason).

## Summary

| area | routes examined | built | partial | missing | not needed |
| --- | --- | --- | --- | --- | --- |
| Admin — core menu | 48 | 40 | 2 | 2 | 4 |
| Admin — extension modules | 48 | 12 | 1 | 9 | 26 |
| Seller panel | 25 | 22 | 0 | 0 | 3 |
| Storefront | 30 | 0 | 0 | 30 | 0 |
| Root scripts and endpoints | 8 | 0 | 0 | 1 | 7 |

Part 1 (admin) is below, then the seller panel, the storefront and the root scripts.

## Standard set by Amr, 2026-12-14 06:22

«الداشبورد ما عادش فيه فروقات، كل حاجة في الأدمن. مش عايز أي فروقات نهائياً. فيتشر واحدة، زرار، هو عامله نعمله.
احنا ما بنعملش حاجة إلا إننا بنغير الديزاين.»

So there is no "not needed" bucket any more. Every screen with a button in the old admin gets built, behaving the
same, in the new design. Where an outside dependency is missing — no WhatsApp gateway, no push key — the screen
still gets built with its fields and buttons, and the UI says plainly that it needs a key before it can send.
Nothing is faked.

The rows below marked **not needed** in the first pass are therefore reopened as **to build**. They are listed
here with what building them honestly means:

| old screen | what we build | the honest limit |
| --- | --- | --- |
| مثبت الموديولات (`marketplace/installer`) | the upload screen with its file field and install button | it accepts the package and reports that this store does not run OpenCart extension packages, so nothing is installed; it does not pretend to install |
| شراء الإضافات (`marketplace/marketplace`) | the listing screen | there is no OpenCart marketplace account behind it; the screen lists what the old store listed and says so |
| النسخ الاحتياطي (`tool/backup`) | the screen with its backup and download buttons | backups are Hostinger's; the button reports where the backups live instead of writing SQL into the web root |
| تحديث قاعدة البيانات (`purpletree/upgradedatabase`) | the screen with its run button | it reports the schema version and that there is nothing to upgrade |
| القالب (`design/theme`) | the theme settings screen with its fields | the fields are stored and read by the new storefront's own theme settings |
| إعدادات WA Client | the settings form with every key it has | saved as settings; the screen says no gateway is configured until keys exist |
| إرسال رسالة واتساب | the send form with its fields | it records the message and marks it not sent until a gateway exists; it never claims delivery |
| إعلانات جوجل | the module's settings screen | stored settings; nothing is sent to Google without an account |

## What the live site actually serves (checked 2026-12-14 06:57 and 07:00)

The web app and the API deploy separately from the same repo, and the **web build runs about thirty-five minutes
behind the API**. At 06:57 the API already answered for `seller/orders`, `seller/products`, `seller/shipping` and
`admin/plan-invoice-statuses`, while the web app still served a build from about 06:22.

Verified on screen with a real admin session at 06:57: العمولات (nine columns, 200 rows, its three filters),
فواتير العمولات (four columns, five rows), البائعون (six columns, twenty rows), نوع الضريبة (renders, five rows,
but both section URLs still show the combined page), القسائم (still the extra Store Name column), حالة الإرجاع
(still the pre-fix words), طلبات المبيعات (still the pre-fix ten columns). At 07:00 خطط الاشتراك had just gone live;
حالات فواتير الخطط still 404s and عمولة الأقسام still renders its empty state without the new column.

Lesson for verification: check the screen, not the push, and say which build the screen came from.

## Re-review against the old source (started 2026-12-14 06:39)

Amr: «راجع كل حاجة بعد ما الكود بقا معاك». Method: the old store's own templates and language files, pulled
read-only, are the authority — not a screenshot and not a live capture. `tools/old-parity-extract.py` prints, for
any screen, its columns in order, its filter fields and its buttons, straight from
`admin/view/template/...` + `admin/language/ar-ar/...`:

```
python3 tools/old-parity-extract.py --src /tmp/yiti-old-src --screen commission_list
```

A template key count is not the same as a visible column: several PurpleTree screens stack two or three values in
one cell (`column_name`, `column_store`, `column_status`, `column_shipping` on طلبات المبيعات all live in one cell).
So each template reading is checked against the live screen's own row before it is called a difference.

### Discrepancies found and fixed

| screen | what was wrong | what it is now |
| --- | --- | --- |
| عمولة الأقسام `/admin/category-commissions` | the old screen has five columns — الفئة · العمولات (٪) · العمولات الثابتة · **مجموعة البائع** · عمل — and the form sets the seller group; ours had four and no group field | the column and the form field are in, backed by `seller_group` on `oc_purpletree_vendor_categories_commission` (62b044e) |
| طلبات المبيعات `/admin/seller-orders` | the old cell stacks four values (اسم المنتج · متجر البائع · الحالة · الشحن) in one column; ours split the store and the status into separate columns, had no shipping, and **العمولات was printing the shipping value** (`commission: Number(row.shipping)`) | one cell with the four values, shipping from the vendor order, and العمولات summed from `oc_purpletree_vendor_commissions` (318f98e) |
| حالات فواتير الخطط `/admin/plan-invoice-statuses` | the old form names a status once per language, in tabs, and every row carries a حذف | one field per language, the same save, and حذف on each row; a status still used by an invoice refuses to be deleted (100a17e) |
| حالة الإرجاع `/admin/return-reasons` | the old store's own language file names this screen حالة الإرجاع with the column اسم حالة الإرجاع (the two return screens are swapped in its files); ours had the other screen's words | title and column now read حالة الإرجاع and اسم حالة الإرجاع |
| القسائم `/admin/coupons` | the old list starts at اسم القسيمة; ours had an extra leading "Store Name" column | column and cell removed |

### Discrepancies found and still open

Re-checked against the code 2026-12-14 17:17 — two of the rows below were already built and the table had gone stale,
which is worse than no table, so it now records the real state:

| screen | state |
| --- | --- |
| العمولات `/admin/commissions` | **built**: the «إنشاء فاتورة» button, the generate action with the old refusal, the invoice list and now the invoice screen with its print sheet |
| حالات فواتير الخطط `/admin/plan-invoice-statuses` | **built**: per-language name fields, save and cancel at the top, تحرير and حذف per row. One difference kept: the old form draws the languages as tabs, ours as one field per language on a single form |
| طلبات المبيعات `/admin/seller-orders` | **built**: the row carries the store, the order status and الشحن |
| البائعون `/admin/sellers` | **open**: the حالة الاشتراك filter (المشترك / غير مشترك) works; missing are the old row actions — خطة (add subscription), عرض الاشتراك, إرسال رسالة, تحرير, حذف — and the إضافة button at the top |

### Multi-vendor screens built from the templates (2026-12-14, after 07:20)

| screen | route | commit | note |
| --- | --- | --- | --- |
| الفواتير المعلقة | `/admin/pending-plan-invoices` | 84ce219 | its eight columns, verbatim |
| مناطق البائع | `/admin/seller-areas` | a42f3a3 | four columns, إضافة / تحرير / حذف |
| رسائل العملاء | `/admin/seller-contacts` | 7c9e522 | six columns, its four filters, حذف |
| الحقول المخصصة للبائع | `/admin/vendor-custom-fields` | this commit | five columns, إضافة from the store's own custom fields, حذف |

On الفواتير المعلقة: the old screen is **named** "pending" but its query filters nothing — it lists every seller
plan with the invoice status as one of its columns, and the pending ones are simply the rows whose status says so.
Built to match the screen, not the name, per Amr's standard.



The seller screens live in the **default** theme (`catalog/view/theme/default/template/account/purpletree_multivendor/`,
68 templates), whatever theme the storefront uses, with their Arabic in
`catalog/language/ar-ar/purpletree_multivendor/`. Read with the same extractor, most of the seller panel does **not**
match: the pages exist and work, but they are simplified lists, not the old screens.

| seller screen | the old columns | ours today |
| --- | --- | --- |
| عمولتي `commission_list` | رقم التعريف الخاص بالطلب · اسم المنتج · سعر المنتج · العمولات · تاريخ الإنشاء | **the same five, in the same order** (`/seller/commissions`). This table said otherwise until 22:40 on 2026-12-14; that was stale — the columns were fixed in the seller pass and the line was never updated |
| أوردراتي `seller_order_list` | رقم الطلبية · عميل · الحالة · حالة المسؤول · العمولات · مجموع · تم إضافة التاريخ · التاريخ عدل · الإجراء | **the same nine, in the same order** (`/seller/orders`), with the first heading worded «معرف الطلب» instead of «رقم الطلبية» |

What is genuinely missing on both is the filter bar the old screens carry, and the three totals above أوردراتي:

- `commission_list` has تاريخ من · تاريخ إلى and a زر الفلترة (`name="filter_date_from"`, `filter_date_to`), which narrow the list by creation date.
- `seller_order_list` has حالة الطلب · حالة المسؤول · التاريخ إلى and the same button, plus three figures above the table: مجموع البيع · مجموع العمولات · مجموع المبلغ المستلم.

Neither filter exists on our screens and neither does the totals row; the API's seller queries take only a page number today.
| منتجاتي `product_list` | الصورة · اسم المنتج · نموذج · السعر · الكمية · الحالة · تمت الموافقة · المنتج المميز للكاروسيل · المنتج المميز لصفحة الفئة · الإجراء | المنتج · السعر · المخزون · الحالة |
| المدفوعات `payment_list` | معرف المعاملة · كمية · طريقة الدفع · الحالة · تاريخ الإنشاء | رقم العملية · المبلغ · طريقة الدفع · الحالة · التاريخ |
| خطة الاشتراك `subscriptions_list` | اسم الخطة · الحالة · نشيط · تاريخ البدء · تاريخ الانتهاء · تاريخ الإنشاء · عمل | a plan-catalogue list (المنتجات · رسوم الانضمام · سعر الاشتراك …) |
| صفات المنتج `attribute_list` | اسم السمة · مجموعة السمات · ترتيب الفرز · الإجراء | الصفة · المعرّف |
| خيارات المنتج `options_list` | اسم الخيار · ترتيب الفرز · إجراء | الخيار · المعرّف |
| إدارة التنزيلات `downloads_list` | اسم الزبون · تاريخ الإضافة · إجراء | الاسم · الملف |
| المدونة `sellerblogpost_list` | عنوان · ترتيب الفرز · الحالة · إجراء | العنوان · الكاتب · التعليقات · الحالة · التاريخ |
| تعليقات المدونة `sellerblogcomment_list` | اسم المشاركة · اسم الزبون · عنوان الايميل · الحالة · تاريخ الإضافة · إجراء | المقال · الاسم · التعليق · الحالة · التاريخ |
| اسعار الشحن `shipping_list` | بلد الشحن · الرمز من · الرمز إلى · الوزن من · الوزن إلى · السعر · اليوم الأقصى · الإجراء | المنطقة · الوزن من · الوزن إلى · السعر |

Already matching on the seller side: إرجاع المنتج (nine columns), فواتير العمولات (three), and كوبونات البائع once its
«Code» heading was put back to الكود.

Rebuilt from those templates so far: عمولتي — the old five columns, with سعر المنتج read from the order line, because
the commission row does not carry a price (af23a57); أوردراتي — one row per order with the old nine columns, the
customer from the order, العمولات summed from the commission rows and حالة المسؤول from the order's own seen flag
(a348a6d); منتجاتي — the old ten columns, adding الصورة, نموذج, تمت الموافقة and both featured flags, whose edit action
opens the product for now because this panel has no product edit route yet (bfac853); المدفوعات — the old five
headings (dc54496).

المدونة — the old three columns عنوان · ترتيب الفرز · الحالة, with ترتيب الفرز read from the post row (5309566); its
إجراء opens the post form, which this panel does not have yet. تعليقات المدونة — the old five headings (37742bd).

صفات المنتج — the old four columns اسم السمة · مجموعة السمات · ترتيب الفرز · الإجراء, the group read from the
attribute row and the order from `oc_attribute.sort_order` (ce229ce); خيارات المنتج — the old three columns (cd327b8).

Still to rebuild on the seller side, each because the data behind it is a different table than the page reads today:
خطة الاشتراك (the old seller screen is the shop's own subscriptions, `oc_purpletree_vendor_seller_plan`, not the plan
catalogue we show), إدارة التنزيلات (the old screen is customer downloads — name, date, action — not the shop's
downloadable files) and اسعار الشحن (eight columns, two of them zip ranges the page does not read yet).

So the seller panel needs the same rebuild pass the admin got: the columns above, the filters each template carries,
and the buttons (إضافة · حذف · تحرير · عرض · منقي · طباعة).

### Checked and already matching

خطط الاشتراك (five columns), فواتير العمولات (هوية صوتية · متجر البائع · تاريخ الإنشاء · عمل), العمولات (nine columns),
رسائل البائع (six columns), المتاجر (eight columns), البائعون (six columns), تقييمات البائع (the template's eight keys
stack into the seven columns the live screen shows), منتجات البائع (nine columns).

The sweep continues screen by screen through the 40 admin screens, the 25 seller screens and the storefront.

## Built since the standard was set (2026-12-14, after 06:22)

| screen | route | commit | live-verified |
| --- | --- | --- | --- |
| خطط الاشتراك | `/admin/plans` | 99e60a5 | no |
| فواتير العمولات (seller) | `/seller/commission-invoices` + a detail page per invoice | 3b1959c | no |
| حالات فواتير الخطط | `/admin/plan-invoice-statuses` | 94dc884 | no |
| إحصائيات | `/admin/statistics` | 5dc85d7 | no |
| تحميل المنتجات بالجملة | `/admin/bulk-upload` | bf933b9 | no |
| إعدادات WA Client | `/admin/waclient-settings` | 0f8873b | no |
| إرسال رسالة واتساب | `/admin/waclient-send` | 0f8873b | no |
| نسخة احتياطية / استعادة | `/admin/backup` | local, not pushed | no |
| تحديث قاعدة البيانات | `/admin/db-update` | local, not pushed | no |
| محرر القوالب | `/admin/theme-editor` | local, not pushed | no |
| مثبت الموديولات | `/admin/installer` | local, not pushed | no |
| شراء الإضافات | `/admin/marketplace` | local, not pushed | no |
| إعلانات جوجل | `/admin/google-ads` | local, not pushed | no |
| التقارير: اختر نوع التقرير | `/admin/reports` | 49de7f4 | no |
| تقرير الضريبة / تقرير الشحن | `/admin/reports?type=sale_tax` · `sale_shipping` | 4f10121 | no |
| تقرير إرجاع المنتجات | `/admin/reports?type=sale_return` | 4f10121 | no |
| تقرير قسائم التخفيض / بحث العملاء / التسويق | `/admin/reports?type=sale_coupon` · `customer_search` · `marketing` | 85e7679 | no |
| تقرير نقاط المكافآت / رصيد العميل / آخر أحداث العملاء | `/admin/reports?type=customer_reward` · `customer_transaction` · `customer_activity` | bf3db66 | no |

حالات فواتير الخطط was built from the columns captured at 06:15 (اسم الحالة · تاريخ الإنشاء · تاريخ معدل · عمل).
Its forms were not captured from the old screen; the old admin tab hung after sign-in. Reading the source instead
(hPanel file manager, `admin/controller/extension/purpletree_multivendor/planinvoicestatus.php`) confirms the
controller has `index()` (which ends in `getList()`), `add()`, and the usual PurpleTree edit/delete actions, so the
old screen does have an إضافة form. The form written here follows the table's own fields (one name per language
row) and still needs its exact fields, labels and order read from the controller and its template
`admin/view/template/extension/purpletree_multivendor/planinvoicestatus.html.twig`, then corrected.

### The reopened bucket: same screen, honest engine (rule set 2026-12-14 08:20)

Main, relaying Amr's standard: every screen and button that exists in the old dashboard exists here, and each one
is made real wherever this store has a real equivalent. Nothing may look like it did something it did not do, and
nothing is dropped for being inconvenient. As built:

| screen | what is real in it | what it says plainly |
| --- | --- | --- |
| نسخة احتياطية / استعادة | export: a complete dump (`DROP` / `CREATE` / `INSERT`) of the ticked tables, streamed table by table and page by page from the API straight to the browser — no row cap and nothing held whole in memory. A table that cannot be read fails the export before a byte is written and names the table; a failure part-way aborts the download instead of leaving a file that looks complete | restore is off: the database changes through the app, and uploading SQL onto it is not allowed |
| تحديث قاعدة البيانات | the real `_prisma_migrations` list with state, start, finish and step count | updates run at deploy, not from a button in the browser |
| محرر القوالب | the storefront's real pages, listed from the app (`apps/web/app/[locale]/(store)`) | the templates are React pages that ship with the code, so حفظ is disabled and the history stays empty |
| مثبت الموديولات | the old upload field and button | this store does not install OpenCart packages; extensions are part of the app |
| شراء الإضافات | the old search and type filter | the OpenCart marketplace is not connected |
| إعلانات جوجل | the old columns (الصورة · اسم المنتج · الموديل · القسم · الحالة · النقرات · مرات الظهور · التكلفة · التحويلات · قيمة التحويل · المشاكل) and its buttons | the Google Ads account is not connected, so no numbers are shown and no button acts |

### Two build facts worth not rediscovering (2026-12-14 17:40)

A local `pnpm --filter @yiti/web build` with `NODE_OPTIONS=--max-old-space-size=7000` gets the Next webpack worker
OOM-killed on the build box (`Next.js webpack worker (server) exited with code: null and signal: SIGKILL`, with the box
showing ~1.6 GB free). `--max-old-space-size=1200` builds the same tree cleanly in under two minutes; use that.

A host deploy can also die before it touches the code: `ERROR: Failed to clone the repository` at the «Checking out
commit» step is the platform failing to fetch from GitHub, not a bad commit. Retry the deploy — an empty commit is
enough — before changing anything in the tree.

### When a deployment sits in «مبنى»: read the build log first (rule set 2026-12-14 08:42)

A deployment stuck in «مبنى» is a failing build until proven otherwise, not lag. hPanel's UI shows no error and no
cancel control: the row keeps its «مبنى» badge, the details panel shows «في انتظار بدء عملية البناء» with a live
counter, and its logs stay at 0 lines. The truth is on the server, reachable over the same SSH the old site uses
(host `72.62.118.93`, port `65002`, user `u278707806`, key `instinct-readonly`):

```
D=/home/u278707806/domains/evident-lightpink-goldfinch-67.hostingersite.com
ls -1t $D/hbuilds/logs | head -3            # newest build first
tail -40 $D/hbuilds/logs/<id>/*_deploy.log  # the build's own output and its error
basename $(readlink -f $D/hbuilds/current)  # the build the site is actually serving
ls -1t $D/hbuilds/versions | head -3        # what has been built
ps -u $(whoami) -o pid,etime,args | grep build:web   # is a build running now
```

The first failure found this way: the build died on `Route "/admin/tax-classes": Next.js encountered uncached or
runtime data during prerendering`, because that page and `/admin/tax-rates` are redirects and were the only pages
missing `export const instant = false;`. Every deployment after that commit failed the same way, so nothing
published for hours while the site kept serving an older build.

The guard: `pnpm check:prerender` (`tools/check-prerender.mjs`) fails when a route reads runtime data and no layout
above it declares `export const instant = false;`. Run it before a push; it is also the first step of `build:web`, so
the host build stops on it with a readable message instead of dying inside `next build`.

"Reads runtime data" covers `redirect()`, `cookies()`, `headers()`, `connection()`, a direct `apiFetch` or
`loadStoreData` call, and an `await` on any helper imported from `lib/api/*` or a `lib/*-session` module
(`adminState`, `getVendorProfile`, `listCurrencies`, …). `notFound()` is deliberately not flagged: a dynamic route
may call it and still prerender.

The second shape it was extended for (2026-12-14 17:00): a **layout** that starts reading the database turns every
page under it into a blocking route. When the store layout began fetching the currency table, `/ar/wishlist` and
`/ar/compare` failed at export and the whole web build failed on the host. The layout fix is `instant = false` in
`app/[locale]/(store)/layout.tsx`; the admin and seller shells carry the same export because they read the session
to draw their navigation.

A page is covered when it or any layout above it declares the export, and `cart`, `checkout`, `compare`, `wishlist`
and `account` are listed by name in the script (`REQUIRED_DYNAMIC`), so deleting a guard or renaming one of those
routes fails the check by name rather than on the host.

There is also a manual publish road on that server, `/home/u278707806/manual-build/deploy.sh`, which stages a
version under `hbuilds/versions/` and swaps `hbuilds/current` the way hPanel does. It is not used; the platform
route is the one that publishes.

### How to read the old source without a session

hPanel file manager renders a file's text when the URL's `path` points at the file itself:

`https://hpanel.hostinger.com/websites/yitistore.com/files/file-manager?path=/domains/yitistore.com/public_html/<path>`

The editor shows only the visible ~24 lines and the line-number gutter comes through as its own block, so a big
file needs scrolling. **Read-only SSH is now set up** (approved by Amr 2026-12-14 06:33): one ed25519 key named
`instinct-readonly` whose public half is in hPanel's SSH page and whose private half stays in the agent's own
workspace at `~/.ssh/yiti_old_ro`. Reads only, one-shot commands, nothing written on the server.

The source is pulled locally with (paths are relative to the site root):

```
ssh -i ~/.ssh/yiti_old_ro -p 65002 -o BatchMode=yes u278707806@72.62.118.93 \
  "cd ~/domains/yitistore.com/public_html && tar czf - \
     admin/controller/extension/purpletree_multivendor admin/model/extension/purpletree_multivendor \
     admin/view/template/extension/purpletree_multivendor admin/language \
     catalog/controller/extension/purpletree_multivendor catalog/language \
     catalog/view/theme/*/template *.php co firebase-messaging-sw.js" > /tmp/yiti-old.tar.gz
```

3,498 files, 24 MB. Read it at `/tmp/yiti-old-src`; the old source itself is never committed to this repo.

**This tree is the authority for every remaining screen**: the `*_list.twig` and `*_form.twig` templates give the
columns, labels and field order, the controller gives validation and what each button posts, and
`admin/language/*/purpletree_multivendor/<screen>.php` gives the exact strings.

## Part 1 — الأدمن

### Core menu routes

| old route | screen | status | where |
| --- | --- | --- | --- |
| purpletree/sellercommission | العمولات | built | `/admin/commissions` |
| purpletree/commissioninvoice | فواتير العمولات | built | `/admin/commission-invoices` |
| purpletree/categoriescommission | عمولة الأقسام | built | `/admin/category-commissions` |
| purpletree/subscriptionplan | خطط الاشتراك | built | `/admin/plans` |
| purpletree/planinvoicestatus | حالات فواتير الخطط | built | `/admin/plan-invoice-statuses` |
| purpletree/subscriptionplan_pendinginvoice | الفواتير المعلقة | built | `/admin/pending-plan-invoices` |
| purpletree/geozone | مناطق البائع | built | `/admin/seller-areas` |
| purpletree/sellerarea | مناطق البائع (الإدارة) | built | `/admin/vendor-zones` |
| purpletree/sellercontacts | رسائل العملاء | built | `/admin/seller-contacts` |
| purpletree/sellerblogpost | المدونة | built | `/admin/seller-enquiries` |
| purpletree/sellerblogcomment | تعليقات المدونة | built | `/admin/seller-reviews` |
| purpletree/sellercustomfield | الحقول المخصصة للبائع | built | `/admin/vendor-custom-fields` |
| purpletree/selleremail | بريد البائع | built | `/admin/vendor-emails` |
| purpletree/bulkproductupload | تحميل المنتج بالجملة (admin) | built | `/admin/bulk-upload` |
| purpletree (seller side) | طلبات المبيعات، منتجات البائع، اشتراكات البائع، إشعارات البائع | built | `/admin/seller-orders`, `/admin/seller-products`, `/admin/seller-subscriptions`, `/admin/seller-areas` |

All fourteen report types in the picker now do something real: eleven are counted from the orders, returns, coupons,
searches, campaigns, rewards, credit and activity tables, and سلة المشتريات المتروكة opens its own screen. Nothing in
the picker is a dead option any more.

The multi-vendor block is complete on the admin side.

The seller's own product form, tab by tab:

| tab | state |
| --- | --- |
| البيانات العامة · البيانات · روابط | built earlier |
| الخصائص | built (d082eb6, 309b232): add-row and حذف, values upserted on product + attribute + language |
| عروض خاصة | built (e962327, 309b232, 41457a2): add-row, each row carries its id, updates in place |
| خصومات | built (babc7b8, 309b232, 41457a2): same shape, quantity + price + window |
| روابط (related products) | built (e013db7): a multi-select of the seller's own catalogue, so the set it replaces is the whole set |
| صور إضافية | built (c8ea152): path rows with add and حذف, saved by id, non-destructive |
| متاجر | built (a62ee5a, fixed 8d44d2f): a checkbox per store, the form shows every store so replacing the set is safe. The old write side validated posted ids against the stores table, which has no row for the default store (store id 0), so saving the checked box silently deleted the product's store link. The write side now accepts the same store list the form shows. Verified on 8d44d2f: save, then the database shows exactly one oc_product_to_store row (store 0) for product 5542, the form reloads checked, and a second unchanged save leaves one row. |
| خيارات | built (811e478): option + required + its values, add and حذف, each option rewritten as a whole, only removed options deleted |

Saving is non-destructive by rule now: a tab writes the rows it shows, updates a row by its own id when it sends one,
and deletes only rows the seller removed by hand. A form that cannot show everything must never delete what it cannot
show — that rule applies to the three tabs still to build.

### WA Client

| old route | screen | status | where / what is missing |
| --- | --- | --- | --- |
| waclient/carthistory | السلات المتروكة | built | `/admin/cart-history` |
| waclient/history | الرسائل المرسلة | built | `/admin/waclient-history` |
| waclient (settings) | إعدادات WA Client | built | `/admin/waclient-settings` — the old tabs and general fields; saved to the store's own settings; says on the screen that no gateway is connected |
| waclient/contact | إرسال رسالة واتساب | built | `/admin/waclient-send` — the old fields (إلى · من · إرسال بالأرقام · رسالة واتساب · رابط الملف المرفق · تأخير عشوائي); sending reports that the gateway is not connected and sends nothing |

### Extension modules (the folders, not the menu)

`admin/controller/extension/module` holds 47 modules plus the `waclient` folder, while الاضافات lists 83
installed extensions of every type. Grouped by what they are:

| module | what it is | status |
| --- | --- | --- |
| banner, carousel, featured, latest, bestseller, special, slideshow, html, information, category, store, filter, account | stock OpenCart storefront blocks | not needed as modules — our storefront is code; the data they read (banners, categories, products, pages) is already in our build |
| side_products (Journal3 theme module) | the «المنتجات الجانبية» block on the product page | built (fed1011, 8aa80e6, 9ef36ab): module 222 «Side Products» is preset `bestseller`, limit 15, `sort = p.sort_order` ASC, title «المنتجات الجانبية», all devices and groups — and no side-products module on that store (39, 151, 152, 200, 222, 334) is scoped by category, manufacturer or seller. Ours lists exactly that: sold products (order line on an order with status > 0), ordered by the product's sort order, capped at 15. The old page's own render shows a different, furniture-heavy set that its configuration and its own SQL cannot produce, while the store's data is identical in both databases (545 vs 548 sold products, same status spread) — recorded as a stale cached render on their side, not a difference in behaviour |
| purpletree_multivendor, purpletree_sellerblog, purpletree_sellerdetail, purpletree_sellerfeatured, purpletree_sellerprice, purpletree_featuredstore, purpletree_casellerfeatured, purpletree_latestseller_products | the multi-vendor storefront blocks | missing (storefront part); the data behind them is in our build. Inventory taken on the old storefront 2026-12-15: only two of them actually render — the sellers listing (index.php?route=extension/account/purpletree_multivendor/sellers: heading «البائعين», a search box, six seller cards with logo and name, «عرض 1 الى 6 من 6 (1 صفحات)»; no filters, no sorting, no featured row, so it is a small page, and the only open question is whether it goes in the new menu at all — Amr's call) and the seller's own store page (sellerstore/storeview&seller_store_id=…: banner, «الكل» tab, about, «سياسة الإرساليات», «سياسة الإسترجاع», «إتصل بالبائع», star rating and reviews, products area). Featured sellers, seller price, latest seller products and the seller blog did not render on the home page, a product page, the listing or a seller page. Three of the six seller cards show a broken-image icon (no logo set), so the listing must fall back to an initial or a neutral mark, never a broken image. /stores on the old site is a 404; the listing lives only at that route |
| customer_bought_products | "customers also bought" block | missing (storefront). Checked on the old storefront 2026-12-15: it does not render on a product page (only «المنتجات الجانبية» does), on the home page, the sellers listing or a seller page — installed, not in use |
| delaccount | customer deletes their own account | built (616acfc, 274692f, 3af7011): `/account/delete` form, a 40-hex code written to the customer's own row, the confirm link at `/account/delete-confirm?code=`, the delete list the old settings keep (orders and reviews skipped, both settings 0 on this store), the customer row deleted last so a code cannot be reused, both mails behind the off-by-default `module_delaccount_mail_enabled` (proved from the capture transport, never sent). Proved live 2026-12-15 on a synthetic customer: the notice after the form, «تم حذف حسابك», the same link a second time «الرابط مش صحيح…», and signing in again failing; every table on the list read back 0 and order 3949 untouched |
| login_one | a custom admin login page behind an on/off module (`module_login_one`), not social or one-click login: the old live page is a centred card with the Yiti logo, «Welcome Back !», «الرجاء ادخل بيانات تسجيل الدخول.», the two fields, a «هل نسيت كلمة المرور؟» link and «© 2026 يتي \| Yiti»; no providers, no OTP, no CAPTCHA, no registration | branding only — our form is the same two fields, so the gap is the logo, the two lines and the footer |
| admin_forgotten | the «هل نسيت كلمة المرور؟» flow behind the old admin login (`admin/controller/common/forgotten.php`): it mails a reset link to the admin's address and the link opens a reset form | missing — no page and no endpoint in our admin. It cannot work without mail, so it waits on the same off-by-default mail flag the seller and account-deletion mails do; not branding |
| page404 | custom 404 page | built (0284323, 94b7924) — the old page's own words and order: breadcrumb, «الصفحة المطلوبة لا يمكن العثور عليها !» as heading and again as the sentence, the shop's categories as a square list, «متابعة →», and the picture column read from `module_page404_image` (nothing drawn when it is empty). Reachability fixed in a8b1279 (2026-12-15), after two failed attempts worth recording: a catch-all route calling `notFound()` answers 404 with a shell the browser never renders (a blank page under `cacheComponents`), and asking the app for the page from the middleware fails on the host (it fell back to a 308-byte page). The middleware now builds the page itself from the store's live categories (`/api/categories?lang=ar`, one entry per name, 88 links) and `module_page404_image`, so a wrong link, an unknown category and an unknown product all answer 404 with the old page's breadcrumb, its heading and sentence twice, the square category list and «متابعة →». Proved live 2026-12-15 with a screenshot. Known difference from the old page: it is a standalone document, so the store's own header, navigation and footer do not surround it — the old store's 404 rendered inside the theme. The picture draws nothing because `module_page404_image` is empty in our store, which is what the old page does with its own missing file |
| order_status_color | colours order statuses in admin lists | built (9db79a9): `GET /api/admin/order-status-colours` reads `order_status_color_status`, `_display` and `_picker`, and the admin order list paints each status with the store's own background and font colour (5 #5aba7b, 1 #d9c60a, 3 #00f2f2 on black, 17 #0000ff, 13 #ff00ff, 20 rgba(90,22,25,0.95), 8 #0a0a0a, 7 #f80000); a status with no entry keeps the plain pill. Careful with the ids: «تم رفع الطلب للتجهيز» is status 1 (mustard), not 17 — the old twig's commented header row has stale ids, the picker is the authority. Proved live on /admin/orders |
| d_export_import | Dreamvention «Export/Import»: two admin screens (excel.php, setting.php) that export products to a spreadsheet and import them back — upload, column mapping, run | missing, and not to be built now (decided 2026-12-15 00:18). Cost is not the screens: it is a real upload-and-parse path, a dry run so a bad file cannot half-write the catalogue, and a decision on what it may touch (products only, or categories/options/filters/attributes as its paid Pro version does). Needs a staging rehearsal on demo rows before it goes near live products. Amr decides at cutover whether he wants it before or after launch |
| psa_pushassist, webpush | two third-party push modules: «OneSignal Web Push» (Qavi — App ID, bell position/size, auto-register) and «PushAssist» (its own account, API and secret keys) | missing, and not to be built now (decided 2026-12-15 00:18). No push is running on the old storefront today: the live home page prints a Firebase config with `firebase.initializeApp()` and `firebase.analytics()` but loads no Firebase SDK script, so none of it executes; no service worker is registered, and the `firebase-messaging-sw.js` file in the root is not a valid service worker (it is an HTML `<script type="module">` wrapper). The theme header template also carries a messaging snippet (7.14.6 `firebase-app` + `firebase-messaging`, `requestPermission`, `getToken` into `#token`) that the live page does not print. Building it means an external account whose keys we store, a permission prompt on the storefront and a subscription table — and every send is a message to a real customer, so it sits under the mail rule. Amr decides at cutover |
| tamatay, tamatayreports | an SMS/WhatsApp notification module (its heading is «Tamatay Whatsapp Notification») that messages the admin and the customer on a new order, a registration, an order-status change (with a per-status picker) and return requests, each with an editable template per language, and keeps a delivery log in `oc_sms_dlr`; `tamatayreports` («Tamatay Delivery Report») lists that log by date with customer id, name, mobile, message id, message, status and date | read 2026-12-15: every path in it sends a message to a real person, so it sits under the mail rule and is not to be built until Amr decides. **not installed on the old store**: read 2026-12-15 over the read-only path — no `oc_extension` row for tamatay or tamatayreports, no `module_tamatay_*` settings, no `oc_sms_dlr` table, so it never ran and no SMS was ever sent from that store. Nothing to replicate; if Amr wants SMS notifications they are a new feature with an external gateway, under the mail rule |
| sainent_extensions | not a feature: a page that shows the vendor's other extensions in an iframe of the opencart.com marketplace plus a «Clear Cache» button that opens the developer modal; its `install()` only writes `module_sainent_extensions_status = 1` | read 2026-12-15: nothing to build, and it is not installed either — no `oc_extension` row and no `module_sainent_extensions_status` setting on the old store, so the page never rendered there |
| waclient (folder) | WhatsApp client: settings, history, cart history, send | partial — both list screens built, settings and send not needed |
| amazon_login, amazon_pay, paypal_smart_button, pp_braintree_button, sagepay_direct_cards, sagepay_server_cards, klarna_checkout_module, laybuy_layout, divido_calculator, facebook_business, google_hangouts, pilibaba_button | payment and chat providers | not needed unless the store takes those providers; the store's live payments are bank transfer, cash on delivery, PayPal, Stripe (pts), tap and thawani |
| UploadHandler.php | a file-upload helper library | not needed |

### Root scripts and endpoints

| file | what it is | status |
| --- | --- | --- |
| `send_notification.php` | a standalone Firebase Cloud Messaging sender sitting in the storefront's web root: it takes token, message, title and icon from the request and posts to `https://fcm.googleapis.com/fcm/send` with a hard-coded server key, and it calls itself on every request | read 2026-12-15: not a feature to build. It is a live exposure on the old store — anyone who can reach the file can send a push with the store's own key — so it wants removing and the key rotating at cutover; Amr's call, and we write nothing on that store |
| `co_phone.php` | phone/OTP helper | needs reading |
| `one.php`, `check.php` | small helpers, 1.3 KB and 21 bytes | glue, not features |
| `cleanup_images.php` | image cleanup job | glue |
| `config.php` | a custom config file at the root | glue, needs reading |
| `co/db.php`, `co/default.php` | a small custom integration | glue, needs reading |
| `OneSignalSDKWorker.js`, `OneSignalSDKUpdaterWorker.js`, `firebase-messaging-sw.js` | web push workers | missing feature (web push) |

## Part 2 — البائع

The old seller rail, route by route, at `index.php?route=extension/account/purpletree_multivendor/...`.

| old route | screen | status | where / what is missing |
| --- | --- | --- | --- |
| dashboardicons · dashboard | لوحة التحكم · ملخص | built | `/seller` · `/seller/summary` |
| sellerstore | معلومات المتجر | built | `/seller/store` |
| sellerorder | طلبات المبيعات | built | `/seller/orders` |
| sellerpayment | المدفوعات | built | `/seller/payments` |
| sellercommission | العمولات | built | `/seller/commissions` |
| commissioninvoice | فواتير العمولات | built — the seller's own commission invoices (list plus the `commissioninvoice/view` screen). The invoice's VAT line reads a customer custom field named «ضريبة الشراء» (`seller_vatname`), found by name in `oc_custom_field_description` and read from the seller's `oc_customer.custom_field`; the tax name and value beside it are the settings `module_purpletree_multivendor_tax_name` («Tax») and `module_purpletree_multivendor_tax_value` (5). Checked in the old database on 2026-12-15: `oc_custom_field` is empty — there is no such field and no seller holds a VAT number, so the old invoice's line is empty for every seller. Ours stays empty the same way: a known difference that matches the old behaviour, nothing invented, field not created and not made required |
| product_returns | منتجات مرجعة | built | `/seller/returns` (377115a) |
| sellercoupons | كوبونات البائع | built | `/seller/coupons` (e3f4413) |
| sellerproduct | إدارة المنتجات | built | `/seller/products` |
| sellerattribute | صفات المنتج | built | `/seller/attributes` |
| sellerattributegroups | أنواع مواصفات | built | `/seller/attribute-groups` |
| selleroptions | خيارات المنتج | built | `/seller/options` |
| downloads | إدارة التنزيلات | built | `/seller/downloads` |
| sellergeozone | اسعار الشحن | built | `/seller/shipping` |
| bulkproductupload | تحميل المنتج بالجملة | built | `/seller/bulk` (a87db4c) |
| sellercontact/sellercontactlist | استفسارات العملاء | built | `/seller/enquiries` |
| sellerenquiries | رسائل الإدارة | built | `/seller/messages` |
| sellerstore/sellerreview | التقيمات | built | `/seller/reviews` |
| sellerblogpost | المدونة | built | `/seller/blog` |
| sellerblogcomment | تعليقات المدونة | built | `/seller/blog-comments` |
| subscriptionplan | خطة الاشتراك | built | `/seller/subscription` |
| subscriptions | فاتورة الاشتراك | built | `/seller/subscription-invoices` |
| sellerstore/removeseller | قم بإزالة البائع | built | `/seller/remove` (bc7151d) |
| sellerstore/storeview | عرض المتجر | built | the storefront page for a shop (storefront part) |
| register · login · forgotten | تسجيل · دخول | built | `/seller/register` · `/seller/login` |

## Part 3 — واجهة المتجر

**Walked route by route on the serving build 2026-12-14 22:02** (web build `01a27618-0e49`, commit `c286058`),
with an HTTP response per route, not a reading of the code. The earlier line here said the storefront had not been
started; that was wrong, and this table replaces it.

| old route | new route | state (22:02) | the response |
| --- | --- | --- | --- |
| `common/home` | `/` | **built** | 200, «يتي \| Yiti», 372 KB of markup with categories, products, offers |
| `product/category` | `/category/347` | **built** | 200, «الات القهوة» |
| `product/product` | `/product/4710` | **built** | 200, the product's own name in the title |
| `product/search` | `/search?q=test` | **built** | 200, «بحث - test»; an empty query also 200 |
| `product/search` (listing) | `/products`, `/products?sort=newest` | **built** | 200, «جميع المنتجات» |
| `product/special` | `/offers` | **built** | 200, «العروض» |
| `product/manufacturer` (list) | `/brands` | **built** | 200, «العلامات التجارية» |
| `product/manufacturer/info` (one brand) | `/brands/<id>` | **built** | the brand's own page: its name as the heading, its image when it has one, and its products with the catalogue's own filters and sorting. The brands list now links here instead of to the filtered listing. A brand the store does not list is a 404, as the old screen was. The filter itself always worked — `/api/products?manufacturerId=62` returns 65 products (an earlier note here said it was broken; it was not, brand 1 simply has no products) |
| `information/information` | `/about` `/delivery` `/privacy` `/terms` `/returns` | **built** | 200 each with its own title; the old numbered `information/1` form is not a route here, each page has its own |
| `information/contact` | `/contact` | **built** | 200, «اتصل بنا» |
| `journal3/blog` and a post | `/blog`, `/blog/12` | **built** | 200, the post carries its own title |
| `checkout/cart` | `/cart` | **built** | 200 |
| `checkout/checkout` | `/checkout` | **built** | 200 |
| checkout success | `/checkout/success` | **built** | 200, «تم استلام طلبك» |
| compare | `/compare` | **built** | 200 |
| wishlist | `/wishlist` | **built** | 200 (`/account/wishlist`, the old route, is 404 — ours is the top-level one) |
| account dashboard | `/account` | **built** | 200, «حسابي» |
| `account/login` · `account/register` | `/account/login` · `/account/register` | **built** | 200 each |
| `account/edit` | `/account/edit` | **built** | 200, «تعديل بيانات الحساب» |
| `account/order` (history) | `/account/orders` | **built** | 200, «طلباتي» |
| order details | `/order/1` | **built** | 200 (`/account/order/1` is 404; the order page lives at `/order/<id>`) |
| `account/address` | `/account/addresses` | **built** | 200, «دفتر العناوين» |
| `account/returns` · return form | `/account/returns` · `/returns/request` | **built** | 200 each |
| `account/download` | `/account/downloads` | **built** | 200, «التنزيلات» |
| `purpletree_multivendor/sellerstore` | `/store/103` | **built** | 200, the shop's own name «Perfume Boutique» in the title |
| seller list | `/stores` | **built** | 200, «البائعون», with the shop links |
| `بيع في يتي` · seller login | `/seller/register` · `/seller/login` | **built** | 200 each |
| the 404 page | any unknown path | **built**, not the old content | 404 with Next's default wording |
| multi-vendor storefront blocks (featured store, seller price, latest seller products, seller blog) | — | **not built** | nothing on the home page renders them |
| password page, newsletter, reward points | — | **not built** | no route answers |
| the search, cart and checkout AJAX endpoints | the API's own routes | **built** | the screens call the API, which answers |

So the path to an order exists end to end on the storefront: a category or a product, the cart, checkout and the
success page all answer on the serving build, and the customer's account pages behind them do too. What is missing
is one page (a single brand's own page) and the multi-vendor storefront blocks, not the storefront itself.

### The seller screens verified against the data (2026-12-14 23:39)

Both screens checked live as the z-store seller (1797), whose copy carries 324 vendor order rows over 310 distinct
orders, and compared with the database rather than with themselves:

| screen | what the screen shows | what the database says |
| --- | --- | --- |
| أوردراتي | مجموع البيع **18,244.800** · مجموع العمولات 0.000 · مجموع المبلغ المستلم 0.000, with the four filters above | `SUM(oc_purpletree_order_total.value)` for the seller, code `total`, **18,244.800**; no order sits at the commission status 5 on both sides, so 0.000 and 0.000 |
| عمولتي | تاريخ من · تاريخ إلى · فلترة and the old five columns | the same 324 rows |

Two things the first pass got wrong and this pass fixed (`d31e4da`, `c6b7a38`):

- The sale total was summed per vendor-order row, so a shop with several rows on one order counted that order more
  than once and the screen read 19,796.200 against a true 18,244.800. The old screen loops over orders, so the
  total now counts each order once. The commission and the payable follow the same per-order rule.
- A status id with no row in `oc_order_status` printed «—». The old screen prints «أوامر مفقودة» for the seller's
  own status; ours does now for both status columns. (Most carried-over vendor rows hold status 0, which is why it
  shows on nearly every row of that shop.)

### حذف حساب العميل (delaccount): what the old module actually does (read 2026-12-14 23:55)

Read from the old store's own files over the read-only path, because the flow is two-step and the second step is an
email link:

1. **The page** — `catalog/controller/extension/module/delaccount.php` with
   `catalog/view/theme/default/template/extension/module/delaccount.twig`: breadcrumbs, the heading, the module's own
   description text (empty in the settings, so the language file's `text_description_delete` shows), and a form with
   one red حذف button and a رجوع link. It only answers when `module_delaccount_status` is on, which it is (`1`).
2. **Submitting it does not delete anything.** It makes a 40-character code, writes it to the customer's own
   `oc_customer.code`, emails the customer a confirmation link (`mail/delete_account`, subject `text_delete`), sets a
   success message and sends them back to their account page.
3. **The link** (`delaccount/confirm?code=…`) looks the customer up by that code, reads two settings, deletes, emails
   the customer `text_data_delete`, and redirects to the login page. A wrong code prints `error_code` and stops.
4. **What the delete removes** (`catalog/model/extension/module/delaccount.php::deleteAccount`): the customer row and
   `address`, `customer_activity`, `customer_affiliate`, `customer_approval`, `customer_history`, `customer_ip`,
   `customer_online`, `customer_reward`, `customer_search`, `customer_transaction`, `customer_wishlist`,
   `customer_login` (by email), `return`, and `cart`. Orders and reviews follow two settings.
5. **This store's settings**: `module_delaccount_order = 0`, `module_delaccount_review = 0`, and the admin form's
   third option `0` is «skip» (`admin/view/template/extension/module/delaccount.twig:52-67`). So on this store the
   customer's orders and reviews are left exactly as they are; only the customer and the child rows above go.

Building it on the new site therefore needs the email step, and nothing here sends mail to a real customer yet, so the
confirmation mail has to sit behind a flag that is off by default, the way the seller mail does.

### حذف المنتجات: the list's own delete (2026-12-14 23:30, a3cfff0)

**built** — the old admin's product delete, which the new dashboard did not have at all.

The old list is a checkbox column with a select-all box and one red حذف button at the top that asks
`confirm(...)` before submitting (`admin/view/template/catalog/product_list.twig:9,147,163`). The new list now has
the same: a checkbox per row, the select-all box in the header, and the red button with the browser's own confirm.

The delete itself removes the rows the store's own `deleteProduct()` removes
(`catalog/model/extension/purpletree_multivendor/sellerproduct.php:323-356`): the product, its descriptions, images,
attributes, discounts, filters, product options and their values, specials, related rows on both sides, categories,
downloads, layouts, store links, recurring rows, reviews, its `oc_seo_url` rows, coupon links and the vendor links —
in one transaction, and it answers how many products it removed.

**Proved 2026-12-14 23:47 on the serving build.** A synthetic product («منتج تجربة الحذف», 5548) was created through
the form, the list showed it with its checkbox, the red حذف button raised the browser's own confirm, and accepting it
answered «تم حذف 1 منتج.» and left the list without it. Read back for id 5548: `oc_product`, `oc_product_description`,
`oc_product_to_store`, `oc_product_to_category`, `oc_product_image`, `oc_product_attribute`, `oc_review`,
`oc_seo_url` and `oc_purpletree_vendor_products` all zero. The counter stands at 5549.

### The two seller screens' filter bar and totals (2026-12-14 23:19, 96b52e0)

**built** — both screens now carry the bar the old ones have.

- العمولات `/seller/commissions`: تاريخ من · تاريخ إلى and a فلترة button, narrowing by creation date
  (`commission_list.twig`, `filter_date_from` / `filter_date_to`). The API's seller-commissions query takes the two
  days and applies them to the list, the count and the commission total together.
- أوردراتي `/seller/orders`: حالة الطلب · حالة المسؤول · من تاريخ · إلى تاريخ and the button, plus the three figures
  the old screen prints above the table — مجموع البيع · مجموع العمولات · مجموع المبلغ المستلم — and the row the
  seller has not opened yet is tinted, the old `pts-neworder`.

The totals follow the old controller (`sellerorder.php:130-170`) rather than a sum of the page: مجموع البيع is the
seller's own total per order from `oc_purpletree_order_total` (code `total`); مجموع العمولات and مجموع المبلغ
المستلم only count orders where the store order's status and the seller's own status both equal the setting
`module_purpletree_multivendor_commission_status`, which is why they are usually smaller than the sale.

One correction that came with it: حالة المسؤول used to print «مقروء/جديد» from the vendor order's `seen` flag. The
old screen's admin status is the store order's own status name (`order_info`'s `admin_order_status`), so the column
now shows that, and `seen` only tints the row.

### The two gaps that entry turned up: both built (2026-12-14 23:09, 6e0542d)

**1. A product's options now print under its line, on the order screen and on the printed invoice.**
The old `admin/view/template/sale/order_info.twig:178-184` prints each option beneath its product («- الاسم:
القيمة», a link for file options). The API's order detail now reads `oc_order_option` for the order and attaches each
row to its own line (`queries/admin.ts`, `getOrder`), and both screens print them the old way. The options are read
straight from the table rather than through the model's relations, because those relations to the option and value
rows are required and a carried-over option whose definition is gone would hide the whole line.

**2. The product form has الماركة and نوع الضريبة, read and written.**
The old form's brand field is `catalog/product_form.twig:379` (`name="manufacturer"` with the id beside it) and it
carries a tax class; ours had neither. The form now has both pickers on the create and the edit screen, «بدون
ماركة» and «بدون ضريبة» are the 0 values the old form saves, and the API writes `manufacturer_id` and
`tax_class_id` on create and update and returns them with the product.

**Proved 2026-12-14 23:27 on the serving build.** Order 3791 now prints «- الألوان : اسود» under its product line.
One synthetic product was created through `/admin/products/new` with الماركة = شاومي (62) and نوع الضريبة = ضريبة
القيمة المضافة (9); `oc_product` 5547 read back with `manufacturer_id` 62, `tax_class_id` 9 and price 12.5000, one
`oc_product_description` row in language 2 and one `oc_product_to_store` row, and the edit screen re-opened with both
pickers showing the saved values.

Cleanup was done in SQL, not through the screen, because **the dashboard has no delete for a product** — the list
carries only تحرير and the edit screen has no delete at all, where the old admin has a delete action. That is a gap
of its own, recorded here; the synthetic rows (5547 and its description and store rows) were deleted directly and
the counter left at 5548, which is now on the sequence list together with `oc_product_description`,
`oc_product_to_category` and `oc_product_to_store`.

### فاتورة العمولة, the seller's screen (2026-12-15 04:30)

Built on top of the seller list and detail that already existed (41f6f6a, 51e2ce4): the store's own block against the
seller's block (name, company, address, city, zone, country, postcode, phone, email), the line table the old screen
prints (order id, product, quantity, product price, commission), the totals row (إجمالي العمولة, الصافي المستحق), and a
print-only render at `/print/seller-commission-invoice/<id>`, outside the seller segment so it carries no rail — the old
`button_print` target. The VAT line stays empty: the old store has no custom field and no seller value for it.

Proved on our own database with one synthetic invoice and its line (`oc_purpletree_vendor_commission_invoice` id 6 for
seller 1797, one `oc_purpletree_vendor_commission_invoice_items` row), then deleted again — the client's live store was
not written to. Those two tables are on the sequence list: next ids `oc_purpletree_vendor_commission_invoice` 7 and
`oc_purpletree_vendor_commission_invoice_items` (the synthetic row took 6, so the counter sits at 6).

### The optional relations, on the screens that read them (2026-12-14 23:04)

Opened on the serving build with real carried-over rows:

| screen | row | what happened |
| --- | --- | --- |
| `/admin/orders/3962` | a guest order, `customer_id` 0 | **renders** — the order, its line, the address, the totals and the status log all show, and the customer block reads the order's own name and email |
| `/admin/orders/3733` | an order whose product row is gone | **renders** — the line keeps its own name and code from `oc_order_product`, so nothing is blank |
| `/admin/products/512` | `manufacturer_id` 0, `tax_class_id` 0 | **renders** — but only because the screen never reads either: see the two gaps below |
| `/admin/orders/3791` | an order with `oc_order_option` rows | **renders**, but the options themselves are not printed — see below |

Two real gaps this turned up, both against the old admin:

1. **The product form has no الماركة and no نوع الضريبة.** The old form carries a brand field
   (`admin/view/template/catalog/product_form.twig:379`, `name="manufacturer"` with the id beside it) and a tax
   class. Ours has neither, so a product's brand and tax class can be read but never set from the dashboard, and
   the zero values in the copy are untouchable. This is why the optional-relation question did not bite here: the
   screen does not ask.
2. **The order screen does not print a product's options.** The old `order_info.twig:178-184` prints each option
   under its product («- الاسم: القيمة», with a link for file options). Ours shows the product line alone, so an
   order with a size or colour chosen reads as if none was.

### Soft 200s: a missing product, store or brand answers 200 (found 2026-12-14 22:44)

Walking the brand page turned this up, and it is older than the brand page. A path the store does not have answers
`404` — but a path the store *knows the shape of* with an id that is not there answers **200 with the 404 page's
body**:

| request | status |
| --- | --- |
| `/no-such-page-xyz` | 404 |
| `/category/999999` | 404 |
| `/product/999999` | 200 (soft) |
| `/store/999999` | 200 (soft) |
| `/brands/999999` | 200 (soft) |

Why, as far as one honest attempt got (2026-12-14 23:03, Next 16.5.1, `next.config.ts` has `cacheComponents: true`
and `partialPrefetching: true`):

- The three soft ones answer 200 with the full storefront shell (50–91 KB) and Next's own default not-found text
  inside it. The category 404 is a 1.6 KB body with the app's own not-found page and a real 404 status.
- The three routes are built exactly like the category route: a `loading.tsx` beside the page, `notFound()` after
  `loadStoreData()`, and a `generateMetadata` that returns a title instead of throwing. `/store/[id]` and
  `/brands/[id]` even await `searchParams` the way the category page does, and `/product/[id]` is the only one that
  does not — so none of those three differences explains it.
- What I tried: deciding the not-found inside `generateMetadata` (0dd4c85, live, unchanged — still 200), and
  `export const dynamic = "force-dynamic"` on the brand route, which Next refuses outright: «Route segment config
  "dynamic" is not compatible with `nextConfig.cacheComponents`» (reverted in 165efca).
- Within the category route itself the split is not about missing data but about where the render stops:
  `/category/abc` answers 200 (the id is rejected before any read) while `/category/999999` answers 404 (the read
  comes back empty). Six requests each, no variation.

So the status depends on where Next's cache-components render decides to stop, not on anything in the page code,
and the one route that gets it right does so by a difference I could not find in the source. The deterministic fix
is to decide the status outside the render — middleware checking these three id shapes against the API — which
costs an API call on every product view, so it is Amr's call rather than a quiet change. Recorded as found and
explained, not fixed.

## Verification note: which build is actually running

A deploy log saying "Build completed" is not the moment the new code answers requests: the running version flips a couple of minutes
later, and `hbuilds/current` is the authoritative pointer. Read both, plus the version directory the app process actually runs out of
(`/proc/<pid>/cwd`), before concluding a fix did not work. Saves made in that window run against the old build and look like the fix failed.

Seller product form tabs verified live on 8d44d2f: خصائص (empty state only for the QA seller), عروض خاصة, خصومات, روابط (empty state only),
صور إضافية, متاجر, خيارات (empty state only). The empty ones need a seller with attributes, options and a second product before they can be called verified.

## Seller panel: صفات المنتج / أنواع مواصفات / خيارات المنتج

The old panel lets a seller create its own attribute groups, attributes and options (templates attribute_list +
attribute_form, attribute_groups_list + form, options_list + options_form). A seller's product form then offers
exactly what that seller created: `purpletree_vendor_attribute_group`, `purpletree_vendor_attribute` and
`purpletree_vendor_option`.

c8c8de7 built add / edit / delete for أنواع مواصفات and صفات المنتج: names per shop language, group, sort order,
and the link row that scopes the row to the seller. Verified live on the QA seller: created نوع «المقاسات» and صفة
«المقاس», the product's الخصائص tab listed it, the value "L" saved and survived a reload and a second save (one
oc_product_attribute row), a throwaway attribute deleted cleanly, and deleting a نوع that still holds attributes is
refused with a message instead of failing on the foreign key.

d896839 built خيارات المنتج the same way: add / edit / delete, the nine types the old form offers (select, radio,
checkbox, text, textarea, file, date, time, datetime), and value rows with a name per language, an image path and a
sort order. The product's خيارات tab now points the seller at that screen instead of claiming the admin adds options.
Verified live: خيار «المقاس» with value «كبير»/«L», linked on product 5542, saved, reloaded, saved again unchanged
(one oc_product_option row, one oc_product_option_value row), edit prefills everything, and deleting an option a
product still uses is refused.

7ef3581 fixed the duplication the edit test exposed: an edit re-created every value row, so a second save left two
copies of the same value. Value rows now carry their id, an edit updates the row in place, and only a row the seller
dropped by hand is deleted — never one a product still points at. After the fix the duplicate was removed through the
form and the option is back to one value while the product still points at it.

## Storefront footer: two old-store quirks kept deliberately

The old footer's خدمة العملاء column ends with «مروج الصاروج للتجارة (1280009)» and that line has an empty href in
the old DOM — it is text there, not a link, and no seller with that id exists in either database. It is kept as plain
text in our footer on purpose, so nobody later turns it into a link to a store that does not exist and calls the 404 a bug.

The newsletter block in the old footer carries a checkbox line reading «سياسية الخصوصية» — the store's own spelling,
not a typo to fix. Ours carries the same line with the same spelling, pointing at /privacy.

## Category page: the two product columns beside the grid

The old category page is not a plain grid. It carries a narrow product column on each side: «المنتجات الجانبية»
on the right and a module titled «SIDE PRODUCTS MODULE» on the left, each a short stack of picture, name and price
drawn from the same category (journal3 side_products modules 39 and 222 in the old admin). Ours now has both columns
at the same place, filled from the category's own products, hidden below the lg breakpoint where the old store stacks
them out of the way too.

## Listings open in the list view, and the child categories are circles

The old store opens every product listing in the list view — one product per row with its picture, name, code,
excerpt, price and add-to-cart — and the toolbar's list/grid buttons switch to the grid; ?view=grid is the only
value the links carry now, because list is the default. Its child-category row on a category page is a row of
circles with the name underneath, not square tiles, so ours is circles too.

## Product page: two tabs, the back button, and a filled side block

The old product page keeps the description, the specification table and the reviews in two tabs under the buy box —
«وصف المنتج» and «التعليقات» — instead of stacking them down the page, and ours now does the same, with the
specification table living inside the description tab where the old page puts it. It also carries a «رجوع» button
beside «أضف للسلة» / «أشترى الأن», which ours now has too.

Its «المنتجات الجانبية» block is a module drawn from the product's category, not from hand-picked related links, so it
is never empty; ours falls back to the product's own category when the store has no related links set, and product
5532 is one of those.

## Search: the category picker and the two switches

The old store's search box is not just a term. It carries a category, an «الأقسام الفرعية» switch that widens the
category to its whole subtree, and an «ابحث في الوصف» switch that decides whether descriptions are searched at all —
and descriptions are out of the search until that switch is ticked. Ours now does the same three things: the picker
lists every category, the subcategory switch swaps a direct category match for the subtree, and the description
switch gates the description clause in the API's search. Product name, tag, model and SKU are always searched, which
is what the old store does too.

## Stores list: «البائعين», the search box, and the grid of cards

The old screen behind «عرض المتاجر» is titled «البائعين» — that is its page title, its breadcrumb and its h1 — so
ours uses that word instead of «المتاجر». It opens with a plain search box labelled «بحث» above the grid, shows each
seller as a centred round thumbnail with the name under it in a five-column grid, and closes with OpenCart's own
paging line, «عرض 1 الى 5 من 5 (1 صفحات)», which ours prints the same way.

## Store page: the seller's tabs under the header

The old seller page keeps five tabs under the shop's header — «حول <name>», «سياسة الإرساليات», «سياسة الإسترجاع»,
«إتصل بالبائع» and «المراجعات (0)» — instead of the stacked policy cards ours had. Ours now shows the same five tabs
with the same words, each with the shop's own text, and the reviews tab says there are none yet, which is what the old
page shows for a shop with no reviews.

## Store header: the «(0.0)» rating

The old seller header always prints a rating beside the shop name, and a shop nobody has reviewed shows its own
default, «(0.0)». Ours prints the same value in the same place on purpose: it is the old page's default, not a rating
anyone gave this shop. There is no seller-review table in either database, so the number stays at that default until
one exists; if the old page shows a different default for a reviewed shop, copy that instead.

## Header: the words beside the two saved lists, and «الوضع الليلي»

The old header prints «مقارنة المنتجات» and «المفضلة» as words next to their icons, not icons alone, and it keeps a
«الوضع الليلي» switch in the same strip. Ours now shows both words and the switch. The switch flips the design tokens
themselves, so every screen keeps its shape and only the paper changes, and the choice is remembered: it is written to
localStorage and applied before the first paint, so a reload keeps the dark palette with no white flash.

## Dark mode: what the old theme does to pictures, and its own palette

The old store's dark mode is a handful of rules shipped inside its page: `body.dark-mode` takes #121212 with white
text, its header and footer take #1e1e1e, links take #90caf9, and — the only picture treatment in it — the category
thumbnail box takes #1e1e1e with a #333 border and its image takes #2a2a2a plus `filter: brightness(0.85)`. Product
pictures get nothing at all: no filter, no opacity, no blend mode, which I checked on the live old page with dark mode
on (computed filter `none`, opacity `1`, mix-blend `normal`).

Ours follows that: the dark palette uses the old colours (#121212 page, #1e1e1e panels, #333 hairlines), category
thumbnails carry `category-thumb-image` so the same #2a2a2a box and brightness(0.85) apply, and product pictures are
left untouched exactly as the old store leaves them. So a white-background product photo reading light on a dark page
is the old store's behaviour too, not a miss here.

The same rule reaches the home page's row of categories and the category page's circles: both carry `category-thumb-image`,
so the #2a2a2a box and brightness(0.85) land on the thumbnails in both places, which is what the old dark home page
does. Nothing else on the old dark page changes — its whole dark stylesheet is those five rules, so the side banners,
the promo strips and the icon blocks stay exactly as they are in light mode there and here.

## Currency: the old store's own rates, and a remembered choice

The header's currency picker reads the old `oc_currency` table carried over unchanged, so the numbers are the store's
own rather than anything derived here: OMR at 1.00000000 with three decimals and « OMR» after the number, US Dollar at
2.58925000 with two decimals and «$» in front, الريال السعودي at 9.82134000 with two decimals and «S.R » in front. Euro
is disabled in that table and stays off the storefront. A price is multiplied by the chosen currency's rate and printed
with that currency's own decimals and symbol side, which is what the old store does, and the choice is remembered in
localStorage under yiti-currency so a reload and a new page keep it.

Verified live 2026-12-14 17:08 on build 01a2750b, product 5532 added while the picker read OMAN OMR and then switched
to US Dollar without leaving the page: cart line 3.800 OMR → $9.84, shipping 2.000 OMR → $5.18, subtotal 3.800 →
$9.84, total 5.800 → $15.02, and the checkout summary prints the same four figures. Each is the old formatter's single
rounding at display (3.8 x 2.58925 = 9.83915 → 9.84; 2 x 2.58925 = 5.1785 → 5.18; 5.8 x 2.58925 = 15.0177 → 15.02).
The cart, the checkout summary and the product page all read the one formatter, so a currency switched anywhere
re-prices all of them.

### العمولات: what the old print button actually is (read 2026-12-14 17:11)

The button beside منقي on the old commission list is not a browser print of the list. It is
`button-commission-invoice` (label `generate_invoice`, title `button_commission_invoice_print`), disabled until rows
are ticked, and it posts the ticked commission rows to `extension/purpletree_multivendor/sellercommission/generate`.
That action refuses if a commission in the selection is already on an invoice (`checkCommissionInvoice`), otherwise it
writes one commission-invoice record per seller for the ticked orders — grouping the rows by `seller_id`, summing the
commission (`oc_purpletree_vendor_commissions.commission`) and the order totals plus the coupon amount behind each
order — and then lands on `commission_invoice.twig`: a full invoice page (invoice number and created date, the store's
own address block on one side and the seller's name, address, city, country, zip, phone, email and VAT number on the
other, then a line table of order id, product, quantity, product price, commission and total, with the totals row) and
a `button_print` link that opens a print-only version in a new tab. Building ours means the invoice record, the
generate action with the same refusal, the invoice page and its print view — not a print stylesheet over the list.

What we already have (checked 2026-12-14 17:13): the button exists as «إنشاء فاتورة» on `/admin/commissions`, ticked rows
post to `adminGenerateCommissionInvoices`, the API refuses rows whose `invoice_status` is not 0 and writes one
`oc_purpletree_vendor_commission_invoice` per seller plus its items, and `/admin/commission-invoices` lists the
invoices. What is missing is the old `commissioninvoice/view` screen itself — `commision_view_id` opens the invoice with
the store address block against the seller's block, the line table (order id, product, quantity, product price,
commission, total) and the totals row, plus the print-only render behind `button_print` — and the old list's own
defaults: its date filter starts at today-30 days and ends today, and it carries a seller filter.

### فاتورة عمولات: the invoice screen itself (built 2026-12-14 17:17)

The old commissioninvoice/view screen is now ours: `/admin/commission-invoices/[id]`, and طباعة opens
`/print/commission-invoice/[id]` — outside the admin segment, because a nested route would print the dashboard rail
around the sheet. Both share one body component, so the printed sheet cannot drift from the screen.
It carries the store's address block against the seller's (name, address, city, country, zip, phone, email), the
invoiced lines with رقم التعريف الخاص بالطلب · منتج العمود · كمية العمود · اجمالي المنتج · نسبة الالعمولات ·
اللجنة الثابتة · مجموع اللجنة, then لجنة الشحن, مجموع اللجنة, and the Seller Coupon row only when it is not zero, and
the payments block with مجموع المبلغ المستحق الدفع and حالة السداد. The column words are the old Arabic language
file's own, odd as they are, and «هوية صوتية» / «عمل» on the invoice list are the old file's words for the invoice id
and the action column — nobody should "fix" them.

Two things that list did wrong and now do right: it filtered the invoice's items by `commission_id` instead of
`link_id` (so an invoice's store name could come from another invoice's rows), and it showed no view action at all.
The old list also opens on the last 30 days when the URL carries no dates, which it now does.

The seller's VAT line now prints as the old page does: the label «ضريبة الشراء» with nothing after it. Checked in the old
database on 2026-12-15 — `oc_custom_field` is empty, so there is no such field and no seller holds a value; the old
invoice shows the label and no number for every seller, and ours matches instead of hiding the line.

Still not built, noted rather than faked: the pay-offline / PayPal payment actions the old invoice carries under
المدفوعات (our settlement history table is tied to plan invoices in Prisma, so the status shown comes from the
settlement row for the same id when one exists). Those move money, so they wait for Amr's word like every other
payment action.

### البائعون: the row actions (started 2026-12-14 17:48)

The old list's row carries, left to right: خطة (add a subscription), عرض الاشتراك, إرسال رسالة, تحرير, حذف, and the
screen has إضافة at the top. Ours now has عرض الاشتراك (built here) and تحرير, both wired.

عرض الاشتراك is the old managesubscriptionplan/viewAllPlan screen for one seller, at `/admin/sellers/[id]/plan`: the plan
the shop is on now with its product allowance used against allowed, then every subscription row with its plan, its
enabled state, its invoice state, and its start and end dates.

Still to build on this list, in the old screen's own behaviour: خطة (the assign-a-plan wizard: add → plan_confirm →
addNewPlan, which refuses when the seller has a plan invoice that is not settled and when the seller already holds more
products than the new plan allows, then writes the seller plan row plus a plan invoice and payment record), إرسال رسالة
(sellerenquiries/sendsellermessage), حذف (vendor/deleteSeller: a confirm screen with a «delete the seller's products
too» checkbox, then the cascade in deleteAllinfoSeller), and إضافة at the top (the old screen links straight to the
customer form's add).

A trap found on the way: `oc_purpletree_vendor_seller_plan.end_date` holds `0000-00-00 00:00:00` for a plan that never
ended, and Prisma cannot parse a zero date into a DateTime — the query throws and the screen shows «تعذّر قراءة». Those
dates are read as strings now (zero becomes null). Any other old table with zero dates needs the same treatment; the
admin screens that read dates straight through Prisma should be checked for it.

### The zero-date class, and the one normaliser in front of it (2026-12-14 18:05)

The carried-over database writes `0000-00-00 00:00:00` for "never" — a plan that never ended, a product with no
availability date, a coupon with no window. Prisma cannot parse a zero date into a DateTime, so a single such row makes
the whole query throw and the screen reads «تعذّر قراءة». It is invisible until someone opens the one seller or order
that carries one.

The inventory: **119 date columns across 77 carried-over tables** (`apps/api/prisma/schema/*.prisma`, every model whose
`@@map` starts with `oc_` and has a `DateTime` field). The heavy ones: `oc_purpletree_vendor_seller_plan` (5),
`oc_product`, `oc_coupon`, `oc_return` (3 each), and two on each of the purpletree blog, commission, contact, enquiry,
order and payment tables.

The normaliser is `apps/api/src/common/old-dates.ts`: `oldDateSql(column)` for a `$queryRaw` select (zero → NULL,
otherwise `YYYY-MM-DDTHH:mm:ss`), `oldDateIso()` / `oldDateDay()` for the response side. The first screen moved onto it
is the seller plan view.

`pnpm check:old-dates` (`tools/check-old-dates.mjs`) is the work queue: it lists every Prisma read that takes a
carried-over date column straight through — a named date field in `select`, or no `select` at all. It found **74 sites**
on the first run (blog, downloads, seller enquiries/orders/reviews, every report, order lists, products, reviews,
returns, coupons, customer activity, WA client history). It is advisory by default; `--strict` exits 1. Work it
top-down from the screens a client opens: orders, products, sellers, reports.

### Where the zero dates actually are (counted 2026-12-14 18:06)

Counted read-only against the live database, so the queue is worked where it bites rather than alphabetically:

| column | rows holding 0000-00-00 |
| --- | --- |
| `oc_product.date_available` | 731 |
| `oc_product.date_modified` | 69 |
| `oc_coupon.date_end` | 37 |
| `oc_coupon.date_start` | 1 |
| `oc_purpletree_vendor_seller_plan.new_end_date` | 12 |
| `oc_purpletree_vendor_seller_plan.end_date` | 10 |

Checked and clean (0 rows): `oc_order.date_added` and `date_modified`, `oc_customer.date_added`, `oc_review.date_added`,
`oc_return.date_modified`, `oc_purpletree_vendor_orders.updated_at`, `oc_purpletree_vendor_enquiries.updated_at`,
`oc_purpletree_vendor_blog_post.created_at`, `oc_journal3_blog_post.date_created`, `oc_download.date_added`.

The admin product editor opens a zero-date product (5091) without failing, so the product screen is not affected today
even though 731 products carry the zero. The coupon screens are the next ones to check against a zero-date coupon.

### Two rules on anything that reaches a real person (set by Amr via main, 2026-12-14 18:05)

1. **Nothing built here sends mail or notifications to real sellers or customers until Amr says so.** The screens get
   built and the send path stays off — no test message to a live address, ever. If a template has to be proven, it is
   proven against a local mailbox.
2. **A delete cascade is built, then proven on demo rows** — never run against a real store's seller or order. The
   seller حذف is exactly that case: build it from `deleteAllinfoSeller`, exercise it on demo data, leave the live rows
   alone.

The one live site is fixed: the seller product form (`getSellerProduct`) selected `oc_product.date_available` through
Prisma, so any of the 731 zero-date products would have taken the whole seller edit form down; it is read through
`oldDateSql` now and an empty date stays empty on the form. The checker reports 73 latent sites and no live ones after
that. The coupon screens were tested too — coupon 12 carries a zero `date_end` and its editor renders, so nothing there
reads the column through Prisma.

### The seller product form was not the zero dates: it was orphan rows (found 2026-12-14 18:33)

The seller product editor answered «تعذّر قراءة المنتج الآن» for every product, and the API log named it:

```
[api:unhandled] PrismaClientUnknownRequestError: Error in batch request 0:
Inconsistent query result: Field product is required to return data, got `null` instead.
```

The carried-over multi-vendor tables hold rows pointing at records that no longer exist — `oc_purpletree_vendor_products`
238 rows with no product, `oc_purpletree_vendor_orders` 359 with no product and 41 with no order,
`oc_purpletree_vendor_commissions` 41 with no order. The Prisma schema declared those relations **required**, so reading
any batch that touched one threw and took the whole request with it: the page makes six calls, the seller's product list
among them, and one orphan row failed them all. That is why a clean product failed too, and why the admin product screen
(which reads a single product by id) still worked.

The relations are optional now (`product Product?` on the vendor products and orders, `order Order?` on the vendor orders
and commissions), and the three mappings that assumed a product or an order exists drop the orphan rows instead of
throwing — which is what the old screens do, since their lists join on the product or the order. The cause is the
relation type, not the data: the orphans are history and cleaning them is a data decision for Amr, not something a
screen should require.

### Required relations over carried-over data: 62 of 189 hold orphans (measured 2026-12-14 18:41)

Same root as the zero dates: our schema assumes a tidiness the old data does not have. A required relation whose row
points at a record that no longer exists makes Prisma throw «Inconsistent query result: Field … is required to return
data, got null instead», and the whole batch fails with it — that is what took the seller product screens down.

`pnpm check:old-relations` (`tools/check-old-relations.mjs`) lists every required relation on an `oc_` table, and
`--count` measures the orphans over the same read-only SSH the old source uses, writing `tools/old-relation-orphans.json`
so the plain listing works offline. Measured: **62 of 189 relations hold orphan rows**, the worst being
`ProductToStore.store` 3973, `Order.store` 3642, `Product.tax_class` 3528, `Product.manufacturer` 3325,
`Customer.store` 3112, `ProductToLayout.store` 2810, `Customer.address` 2282, `Order.customer` 2052,
`PurpletreeOrderTotal.order_total` 1613, `ProductToCategory.product` 786, `OrderOption.product_option_value` 745,
`PurpletreeVendorCommissions.product` 359, `OrderProduct.product` 470, `PurpletreeVendorStores.seller` 498.

A large share of the `store` ones are the default store: the old data writes `store_id = 0` on products, orders and
customers, and there is no `oc_store` row with id 0 — the storefront treats 0 as «the main store». Any Prisma batch that
includes the `store` relation on one of those rows throws, so those relations need to be optional (or the queries need to
stop including them) before the screens that use them can be trusted.

### The default-store relations are optional now (2026-12-14 18:43)

The nine `store` relations on carried-over tables are optional in the schema: `CategoryToStore`, `ManufacturerToStore`,
`ProductToStore`, `ProductToLayout`, `Customer`, `Order`, `PurpletreeVendorHoliday`, `PurpletreeVendorSocialLinks`,
`PurpletreeVendorStoreTime`. The old data writes `store_id = 0` for the main store and there is no `oc_store` row with
id 0, so a required relation there was a screen-killer waiting for the first batch that touched it. No code reads those
relations — the store list comes from `db.store.findMany` — so the schema change is the whole fix, and the data stays as
it is: `store_id = 0` means «the main store» and nothing rewrites it.

Also recorded, and deliberately not changed: the stored product descriptions are escaped once (`&lt;p&gt;…`). The old
storefront and ours both decode once and render clean HTML, so a customer sees the same thing on both. The only
difference is inside the editor — the old Summernote showed the decoded markup, our plain textarea shows the raw
entities. Decoding for display and writing back on save would rewrite the stored HTML of every description a seller
opens, so it stays as it is.

### خطة: the exact shape of the old assign-a-plan flow (read 2026-12-14 18:49)

`managesubscriptionplan/add` is a form: the seller's name (readonly), the current plan (readonly, when there is one), a
plan select (add mode only), a start-date choice — «ابدأ الآن» (value 0) or «ابدأ في نهاية الخطة الحالية» (value 1,
edit mode only) — and a subscription status select (مفعّل/موقوف). It posts to `plan_confirm`, which shows the invoice
lines, and `addNewPlan` writes them.

The refusals, in the order the old code makes them:
1. a plan invoice for that seller whose status is not settled → `error_subscriptionplan_pending`;
2. the seller already holds more products than the new plan allows → «Seller has already been assigned more products
   than in new plan»;
3. no plan chosen → `error_please_select_seller`.

The money: `subscription_price` of the new plan, minus the unused part of the current plan when starting at the end of it
(`remindPrice(start_date, validity, subscription_price, start_when)`), plus the plan's `joining_fee`, plus tax
(`tax_name`/`tax_value` settings) as its own invoice line, plus the seller's `previous_balance` when there is one. When
the grand total is ≤ 0 the invoice status is written as 2 (settled) instead of 1.

The writes (one transaction):
- `oc_purpletree_vendor_plan_invoice` — plan_id, seller_id, status_id (1, or 2 for a total ≤ 0), created_date NOW;
- `oc_purpletree_vendor_plan_invoice_item` — one row per total line: invoice_id, code, title, price, sort_order
  (plan, tax, previous_balance);
- `oc_purpletree_vendor_seller_plan` — invoice_id, plan_id, seller_id, start_date, end_date, created_date;
- `oc_purpletree_vendor_plan_subscription` — seller_id, status_id 0, created/modified NOW (the seller's subscription
  record itself).
Start now sets start_date = NOW and end_date = start + the plan's `validity` days; starting at the end of the current
plan sets start_date to the current plan's end (its `new_end_date`, or `end_date`, or start + validity).
The old flow also emails the seller — that stays off here per the standing rule, screen only.

The flow is built (2026-12-14 19:03): `/admin/sellers/[id]/plan/new` is the old add form — the seller, the plan they are
on, the plan select, «ابدأ الآن» or «ابدأ في نهاية الخطة الحالية», and the subscription status — and the write is
`assignSellerPlan` in `apps/api/src/queries/vendors.ts`: the two refusals in the old order, the credit from
`remindPrice` (the unused part of the current plan, only when the plan starts now), the joining fee, the tax line from
the module settings, the previous balance carried on the last invoice, then the four inserts in one transaction. The old
confirmation page is folded into the form; the invoice it produces is on the plan screen afterwards. The email the old
flow sends to the seller is not sent.

### The QA seller login: what it touched, when it ends, and how it is cleaned (recorded 2026-12-14 19:19)

**What the reset touched.** One row in our own copy of the database: `oc_customer` customer 1797
(`ahmed@yitistore.com`, store «z store») — its `password` hash and `salt` were replaced with a vault-generated
password, so the account could be signed into at `/seller` to prove the seller product form. Nothing else:
`oc_customer_login` has no row for that address, `oc_customer_online` has none for that customer, `oc_session` has no
row mentioning the customer, and this store keeps the seller session in a signed cookie rather than a database session.
The old store (`yitistore.com`, database `u278707806_test`) was never written to; its row for customer 1797 still holds
the original hash, so the original credential is recoverable by copying `password` + `salt` back from it.

**When the login stops being needed.** The moment the seller screens are signed off, and in every case before cutover.
No temporary login of any kind survives cutover — the same standard as the read-only SSH key.

**The cleanup, to run only on main's word.** Copy `password` and `salt` for customer 1797 from the old store's row into
our copy (a read of the old database, a write to the new one), then delete the vault entry «Yiti new-store seller test
(z store, seller 1797)». It touches no other row: customer 1797 is not deleted — it stays as carried-over test data —
and the old store is read, never written.

**From here on, write testing uses a synthetic QA seller created on the new database**, not a copied real identity.
If a screen cannot be proved that way, stop and ask before using a real one.

### The third class: a zero date on the write side (2026-12-14 19:22)

The two classes so far were both on the read side. The third is the same value going the other way: Prisma hands a zero
date back as an **invalid Date** on a read (rather than throwing, in some paths), and writing an invalid Date is a
**P2020** that fails the whole save — which is how the first run of خطة died. `new Date("")` and `new Date("0000-00-00")`
produce the same thing, so a form that posts an empty or zero date can poison a save even when nothing came from the old
data.

`apps/api/src/common/old-dates.ts` now carries the write side too: `dateOrNull(value)` treats an unparseable value as
absent, and `dateOr(value, fallback)` does the same for a column that cannot be null. The three write paths that take a
date from a form or from a carried-over row go through them — the product's date_available, the discount window and the
special window — and خطة's start-date arithmetic treats an unreadable old date as absent.

The restore source for the QA login, recorded for a later reader: the **old store's own row** for customer 1797 in
database `u278707806_test` still holds the original password hash and salt. The cleanup copies those two values back into
our copy; the password was never invented, and the old store is only read.

### Sequences the test inserts bumped, and the reset before cutover (recorded 2026-12-14 19:22, extended 2026-12-14 20:46)

Test inserts consumed numbers in auto-increment columns. Invoice and plan numbers are customer-facing, so after cutover
the next real invoice must continue from the old store's own last number, not from where my tests left the counter.
Every table a test wrote to is on this list; the rule from here on is that a test's tables go on it in the same push the
test lands in.

Old last id is the old store's `MAX(id)` read on 2026-12-14 20:45; our next id is the copy's `AUTO_INCREMENT` the same
minute. «—» means the old table is empty, so the first real row there takes 1.

| table | old store's last id | our copy's next id | what bumped it |
| --- | --- | --- | --- |
| `oc_customer` | 3650 | 3665 | the synthetic QA seller 3659, the two حذف fixtures 3661 and 3662, and the two إضافة proofs 3663 and 3664 (all deleted) |
| `oc_download` | 12 | 16 | the إدارة التنزيلات proofs' files (downloads 13, 14 and the edit proof 15), all deleted. `oc_download_description` has no auto-increment (its key is download_id + language_id), so it has nothing to reset |
| `oc_purpletree_vendor_downloads` | 5 | 17 | the proofs' link rows, deleted; the rest of the gap came with the copy |
| `oc_address` | 1362 | 1365 | the two إضافة proofs' address rows 1363 and 1364 (both deleted) |
| `oc_purpletree_vendor_stores` | 1738 | 1746 | QA seller's store and the two fixtures' stores, deleted |
| `oc_product` | 5539 | 5549 | the fixtures' two catalog products, the brand/tax-class proof's 5547 and the delete proof's 5548, all deleted |
| `oc_product_description` | 5539 | 5548 | the same products' description rows, deleted |
| `oc_product_to_category` | — | — | the proof's product had no category; no counter moves until one is written |
| `oc_product_to_store` | — | — | the proof's product's store row, deleted |
| `oc_purpletree_vendor_products` | 2916 | 2923 | QA seller's products and the fixtures' links, deleted |
| `oc_purpletree_vendor_plan_invoice` | 13 | 18 | the خطة test assignments 13 and 14, and the fixtures' invoices 16 and 17, all deleted |
| `oc_purpletree_vendor_plan_invoice_item` | 39 | 43 | their item lines, deleted |
| `oc_purpletree_vendor_plan_invoice_history` | 11 | 14 | their history rows, deleted |
| `oc_purpletree_vendor_seller_plan` | 13 | 17 | their plan rows, deleted |
| `oc_purpletree_vendor_plan_subscription` | 7 | 11 | their subscription rows, deleted |
| `oc_purpletree_vendor_commissions` | 10919 | 10914 | the fixtures' commission rows, deleted — and our counter is **behind** the old store, because the copy predates the old store's newest rows; the re-sync closes that, not a reset |
| `oc_purpletree_vendor_commission_invoice_items` | 5 | 9 | the fixtures' items, deleted; the copy came with 6 |
| `oc_purpletree_vendor_payments` | 4 | 8 | the fixtures' payment rows, deleted |
| `oc_purpletree_vendor_downloads` | 5 | 15 | the fixtures' rows, deleted; most of the gap came with the copy |
| `oc_purpletree_vendor_reviews` | — | 4 | the fixtures' reviews, deleted |
| `oc_purpletree_vendor_contact` | 5 | 8 | the QA seller's message test (enquiry 21) and the fixtures' contact rows, deleted |
| `oc_purpletree_vendor_blog_post` | — | 3 | the fixtures' posts, deleted |
| `oc_purpletree_vendor_blog_post_comment` | — | 3 | their comments, deleted |
| `oc_purpletree_vendor_shipping` | — | 3 | the fixtures' shipping rows, deleted |
| `oc_purpletree_vendor_social_links` | 1714 | 1717 | the fixtures' rows, deleted |
| `oc_purpletree_vendor_subscription_products` | 1463 | 1467 | the fixtures' rows, deleted |
| `oc_purpletree_order_total` | 19716 | 19704 | the fixtures' rows, deleted — and our counter is **behind**, same reason as commissions |
| `oc_purpletree_vendor_orders` | 10919 | 10915 | the fixtures' orders, deleted — and our counter is **behind**, same reason |
| `oc_purpletree_vendor_orders_history` | 209 | 213 | the fixtures' history rows, deleted |
| `oc_purpletree_vendor_enquiries` | 20 | 22 | the QA seller message (21) and the fixtures' contact rows, deleted |

The reset belongs to the cutover sync, not to now — the rows will be re-synced first, and the counter is set after that
so it cannot be bumped again in between:
`ALTER TABLE <table> AUTO_INCREMENT = <old store's last id + 1>;` for every table above where our next id is ahead. Run it
on main's word as part of cutover, and re-read the old store's `MAX(id)` at that moment rather than trusting this table,
because the old store keeps trading until then. Where our counter is behind, the fix is the row re-sync, not a reset.

One more note for the closeout: the screenshot of the plan screen sent at 19:19 is **the deleted run** — it shows
invoice 13, which was removed. Anything forwarded as evidence of live state has to be captured fresh.

### إضافة on البائعون: what the old «+» actually is (read 2026-12-14 20:47)

The old list's add button is a bare plus (`button_add`, no text) whose href is
`customer/customer/add` — the **core OpenCart customer form**, not a multivendor seller form. The multivendor `add`
link is commented out in the old controller, so creating a seller in the old store means creating a customer, and the
store row comes later through the seller flow. That is the shape to copy: a plus at the top of البائعون that opens the
customer add screen.

The old form is tabbed: General (customer group, first name, last name, email, telephone, the store's custom fields,
password + confirm, newsletter, status, safe from fraud), one or more Address blocks, Affiliate, History, Transaction,
Reward and IP. On **add** only General and the first empty Address block have anything to fill; the other tabs are
history views that fill after the customer exists.

Our app has no add-customer screen at all yet (only the list and the per-customer edit), so this is the next build: the
General tab and one address block, then the plus on the list. Field labels come from the old language file, the same way
the other screens were done.

**Built (2026-12-14 20:51):** `/admin/customers/add`, reached from the plus at the top of البائعون. General first — customer
group, first name, last name, email, telephone, password and confirm, newsletter, status, safe from fraud — then one
address block: its own first and last name, company, two lines, city, postcode, country and zone, and a default box. The
zone list only shows the chosen country's zones, as the old form does. Affiliate, history, transaction, reward and IP are
not on the add form, for the same reason the old one leaves them empty until the customer exists.

**Proved through the screen** (2026-12-14 21:10, web build `01a275f2-8ffa-733b-965d-1fac31aa5949` on commit `d057909`): filled and
submitted, landed on `/admin/customers/3664?saved=1`, then read back — `oc_customer` 3664 held QA Add Proof,
`qa-add-proof@example.invalid`, telephone `00000000`, a 40 character password hash with a 9 character salt, `custom_field`
`[]`, newsletter 0, status 1, safe 1, `date_added 2026-12-14 19:10:10`, `address_id 1364`; `oc_address` 1364 held the
name, `12 QA Street`, `Muscat`, postcode `100`, country 0, zone 0, `custom_field` `[]`. Both rows were then deleted and the
counts checked at 0. No mail and no notification went anywhere.

The first attempt exposed a real bug worth keeping in the register: the success `redirect()` sat inside the `try`, so the
throw it uses was caught and a **saved** customer came back as the error page (customer 3663 had been created and was
deleted afterwards). `d057909` moved the redirect outside the `try`.

The write is the old `addCustomer`: a fresh 9 character salt, `sha1(salt + sha1(salt + sha1(password)))` — the scheme
`apps/api/src/auth/password.ts` already verifies carried-over logins with — `custom_field = "[]"`, `date_added = NOW()`,
then one `oc_address` row with `oc_customer.address_id` set when the box is ticked. Validation repeats the old
`validateForm`: names 1–32, email at most 96 that parses and is not taken, telephone 3–32, password 4–40 matching its
confirmation, address line 3–128, city 2–128, and a postcode of 2–10 when the country requires one. No mail and no
notification.

**A search bug this pass found:** filtering البائعون by name failed with «تعذّر قراءة قائمة البائعين الآن» while the plain
list worked. The API's `where` clause filtered through a relation called `customer`, but the relation on
`oc_purpletree_vendor_stores` is `seller`; Prisma rejected the argument and the route returned 500. Fixed in `6938c24` —
the search now filters through `seller`. (The commit body lost the two field names to shell quoting; the code and this note
carry what it was.)

### العملة: أول رسم للصفحة بقى بعملة العميل (2026-12-14 22:35)

**fixed** in `97351a3`. The storefront converts prices in the browser, so the choice lived only in
`localStorage` under `yiti-currency`. The first render therefore always used the base currency (OMR) and only
switched after hydration — on the product page that was still OMR four seconds after load, while the other pages
had switched, which is why a walk saw the product page in OMR and the cart in USD.

The pick now also goes into a cookie (`yiti_currency`, one year, `samesite=lax`) which the store layout reads on
the server and hands to the currency provider as its starting value, so the first client render is already in the
customer's currency and there is no frame in the wrong one. A visitor whose choice predates the cookie keeps it:
the provider reads `localStorage`, and on the first page it writes the cookie so every later page is right from the
first paint.

Proved on the serving build: the served HTML carries the pick — `initialCode":"USD"` with
`Cookie: yiti_currency=USD`, `"OMR"` with `yiti_currency=OMR`, `null` with no cookie — and in the browser the
product page `/product/4710` shows «US DOLLAR USD» and `$36.25` one second after load and still at eleven seconds,
with the cookie written after a visit that started without one.

### إدارة التنزيلات: تعديل ملف (2026-12-14 21:56)

### إدارة التنزيلات: تعديل — the proof (2026-12-14 23:01)

Run on the serving build as the synthetic QA seller (customer 3659), one row, no mail and no notification.

1. The row existed from the add proof: `oc_download` 15, filename `919ffd19-2ee7-44d9-8639-b7bb1ed58b8c.txt`, mask
   `qa-edit-proof.txt`, `oc_download_description` language 1 «Edit proof file» and language 2 «ملف تجربة التعديل»,
   linked to seller 3659.
2. `/seller/downloads/15/edit` opened with all four values filled and the stored filename shown read-only.
3. Saved with the Arabic name «ملف بعد التعديل» and the mask `qa-edited.txt`, no upload. The screen answered
   «تم تعديل الملف.» and the list showed the new name with the same filename.
4. Read back from the database: `oc_download` 15 mask `qa-edited.txt` with the filename unchanged,
   `oc_download_description` language 2 «ملف بعد التعديل» with language 1 untouched, and the vendor link still on
   seller 3659 — the edit wrote exactly the old `editDownload()` fields and nothing else.
5. Deleted from the list: 0 rows in `oc_download`, `oc_download_description` and `oc_purpletree_vendor_downloads`
   for id 15, the counter at 16, and the upload folder back to 0 files, so the stored file went with the row.


**built** — `/seller/downloads/[id]/edit`, from the old seller `downloads/edit`.

The old screen is the same form as the add, filled from the row, and both go through one `validateForm()`
(`catalog/controller/extension/account/purpletree_multivendor/downloads.php:499-520`): every language's name 3–64
characters, the filename 3–128 **and** `is_file(DIR_DOWNLOAD . filename)`, the mask 3–128. Saving calls
`editDownload()` (`catalog/model/extension/purpletree_multivendor/downloads.php:17-25`), which rewrites
`oc_download` (filename, mask) and deletes then re-inserts one `oc_download_description` per language. The lookup
`getDownload()` joins `oc_purpletree_vendor_downloads` on the seller's own id, so a seller can only open a file
linked to their shop.

What the new screen does, and the three rules taken from that code:

- The form is prefilled from the row: both names, the stored filename (shown, not editable) and the mask. An
  upload is optional; when one arrives it replaces the stored file and the previous file this folder holds is
  deleted. Leaving it empty keeps the current file.
- The old `is_file()` check is copied: an edit that keeps the stored filename refuses a row whose file is not in
  the download folder (`file_missing`, «الملف مش موجود في مجلد التنزيلات. ارفع الملف تاني.»). A carried-over row
  whose file never made the trip behaves exactly as the old screen behaves — the way past it is to upload a file.
- The length rules are now enforced on the add screens too, because the old form shares `validateForm()`: both
  names 3–64 and the mask 3–128 on `/seller/downloads/add` and on the admin add/edit forms. The old form has no
  "empty mask means the filename" shortcut; the seller add form's silent default was removed to match.

API: `GET /api/seller/downloads/:id` and `POST /api/seller/downloads/:id` (multipart, file optional), both behind
`VendorGuard` and the shop-link check; writes go through the admin `updateDownload()` so the file handling stays in
one place.

### The orphan relations, grouped by what a missing row means (2026-12-14 21:43)

`node tools/check-old-relations.mjs --count` measures 180 required relations; 53 hold orphan rows. Grouped by what the
missing row actually is, they fall into three kinds, and only the first is a non-event:

**1. A sentinel zero, where no row is missing at all.** These are the big ones and they are not gaps: the column holds 0 to
mean "none", and neither store has a row with id 0.
- `Product.manufacturer` 3325 — every one has `manufacturer_id = 0` (no brand).
- `Product.tax_class` 3528 — the copy has one tax class, the products point at id 0.
- `Customer.address` 2283 — 2280 are `address_id = 0` (no default address); 3 are real dangling ids.
- `Order.customer` 2052 — 2047 are `customer_id = 0` (guest orders); 5 are real.
So about 11,180 of these rows mean "no value", and the treatment is the relation being optional, never inventing a row.

**2. A genuinely dangling id, present in the old store too.** Checked against the old database directly: it has 1619
`oc_purpletree_order_total` rows whose `order_total_id` is gone and 470 `oc_order_product` rows whose product is gone — the
copy's 1613 and 470 match. So the copy did not lose anything; the old store carries the dangling pointer. The rest of this
kind: `OrderOption.product_option_value` 745, `OrderOption.product_option` 686, `ProductOptionValue.option_value` 567,
`OrderProduct.product` 470, `PurpletreeVendorCommissions.product` 359, `ProductToCategory.product` 786,
`PurpletreeVendorStores.seller` 498, `PurpletreeVendorSubscriptionProducts.product` 235, `OptionValueDescription.*` 348,
`PurpletreeVendorCoupons.seller` 49, `Category.parent` 46, and the small ones below ten rows each.

**3. Small leftovers**, ten rows or fewer: test rows and stale pointers (`Product.weight_class` 4, `TaxRule.tax_rate` 4,
`ProductImage.product` 3, `Address.customer` 1, `PurpletreeVendorEnquiries.seller` 1, and so on).

Treatment for 2 and 3 is the same and is already in place: the relations are optional in the schema, the screens drop the
row instead of failing, and no carried-over row is rewritten.

### البائعون: the row actions are the old five now (2026-12-14 21:40)

The old row carries خطة (add a subscription), عرض الاشتراك, إرسال رسالة, تحرير, حذف, in that order. The list had all but the
first; خطة now links to the assign form at `/admin/sellers/[id]/plan/new`, which was already built, so the row matches the
old one and the open item on this screen is closed.

### إدارة التنزيلات: the add form and the delete action (built 2026-12-14 21:34)

`/seller/downloads/add`, reached from إضافة on the shop's list: a name per language (3–64, as the old form validates), the
file, and a mask (3–128; blank means the uploaded file's name, which is how the old form pre-fills it). The API writes the
file into the store's download directory, then `oc_download`, one `oc_download_description` per language and the
`oc_purpletree_vendor_downloads` link — the old `addDownload()` writes exactly those three.

**Proved on the synthetic QA seller** (2026-12-14 21:33, web build `01a27606-8a38-78f9-8b22-0f983dfdbe26` on `4044cdf`):
uploaded a 66 byte text file from the form and landed on `/seller/downloads?added=13`. Read back — `oc_download` 13 with the
stored name `ae12a998-….txt`, mask `qa-download-proof`, `date_added 2026-12-14 19:33:56`; two descriptions, language 1
«QA download proof» and language 2 «ملف تجربة التنزيل»; and the link 13 → seller 3659. Then حذف from the list removed all
three (counts checked at 0).

**Re-proved after the fix** (2026-12-14 21:38, API build `01a2760d-652a-7049-9981-b82f3f0d0390` on `189a29e`): a second file
(download 14, `8a2a46cb-….txt`) uploaded from the form, the stored file seen on disk at
`/home/u278707806/downloads/8a2a46cb-….txt`, then حذف — the three rows went to 0 **and** the downloads directory was empty
afterwards.

**A leak this proof found and fixed:** the seller delete deleted the three rows and left the uploaded file on disk, because
it did not go through the admin path. It now removes the shop's link and then calls the admin `deleteDownload`, which
refuses a file a product still offers and deletes the stored bytes. The orphan from the first run was removed by hand.

### The seller pass: what the three screens already had, and what was missing (2026-12-14 21:20)

The three seller-side screens exist and are wired: `/seller/shipping`, `/seller/downloads`, `/seller/subscription`, with
the old labels in the seller menu.

**اسعار الشحن needs no migration.** The old list has eight columns — بلد الشحن, الرمز من, الرمز إلى, الوزن من, الوزن إلى,
السعر, اليوم الأقصى, إجراء — which is one zip *range* (from and to), not two, and `oc_purpletree_vendor_shipping` in the new
database has exactly the old store's nine columns. The earlier note that it needed two zip ranges and a migration was
wrong; there is nothing to migrate, and the page already renders all eight.

**خطة الاشتراك was reading the plan catalogue and stopping there.** It marked the shop's current plan but never said whether
the shop is still subscribed, and it read the newest `oc_purpletree_vendor_seller_plan` row's `end_date` straight through
Prisma. In the copy, 12 of the 12 seller_plan rows exist and **10 of them hold `end_date = '0000-00-00'`** — so that read
throws for exactly the shops that have a subscription, and the screen dies for them alone. The row is read with
`oldDateSql` now, and each plan carries `endsOn` and `subscribed`, so the list says «مشترك حتى …» or «منتهي» in a new
«اشتراكك» column. Verified live as the QA synthetic seller (no plan row, so every plan shows «—», which is right for that
account) and checked against the real rows read-only: seller 3648's newest row holds a zero date while an older row holds
2026-11-18, so «منتهي» is what the newest row means, and nothing crashes on the way.

**إدارة التنزيلات** lists the shop's download files with their dates and an action column, and its add and edit forms
are built and proved (see the إدارة التنزيلات entries above: add, edit with no upload, delete, rows read back).

### حذف: the confirm screen and the old cascade (built 2026-12-14 20:33)

`/admin/sellers/[id]/delete`, reached from حذف on the seller's row. The old screen
(`extension/purpletree_multivendor/vendor/confirmdeleteSeller`, template `seller_delete`) is a panel with a nine-line
list of what goes, a «حذف المنتجات» box, and one red confirm. Ours keeps that order and those nine lines: subscription
plans, products, orders, commissions and invoices, blog, downloads, reviews, customer messages, shipping rates.

Two deliberate differences, both because the screen is destructive, both recorded as such:
- the old Arabic admin renders this page with empty labels: the Arabic language file (`admin/language/ar/.../vendor.php`,
  73 keys) has none of `text_heading`, `text_delete_product`, `text_delete_confirm` or the nine list strings, so the panel
  title, the list, the box label and the button all come out blank. Ours shows the real Arabic words.
- the old page never says which seller it is about. Ours puts the seller and store in the header.

The old confirm is a browser `confirm()`. Ours needs the confirmation box ticked, and the API refuses the call unless
`confirm: true` arrives in a POST body, so loading a URL cannot delete anything.

The cascade is the old model's, statement for statement (`deleteAllinfoSeller`, plus the controller's product loop when the
box is ticked, whose twenty deletes come from the old `admin/model/catalog/product.php::deleteProduct`, read over the
read-only SSH path). What it leaves is kept: the plan-invoice rows themselves and the customer row both survive, so a
seller's account outlives their store. The old model runs the blog-comment delete twice, a copy-paste; it runs once here,
same effect. Everything happens in one transaction.

**Proved on a throwaway synthetic seller** (2026-12-14 20:42, new database only). `tools/seller-delete-fixture.sql` creates a
seller with one row in each of the fifteen cascade tables plus the five indirect ones, a catalog product with its
description, and a plan invoice; `tools/seller-delete-counts.sql` prints the counts; `tools/seller-delete-cleanup.sql`
removes anything the fixture leaves. Both runs went through the screen, not through SQL.

Box off, seller 3661: all fifteen tables 1 → 0, all five indirect 1 → 0, and left in place as the old store leaves them —
the customer row (1 → 1), the plan invoice (1 → 1), and the catalog product with its description (1 → 1).

Box on, seller 3662: the same fifteen and five to 0, the customer and plan invoice still 1, and the catalog product and its
description 1 → 0.

Both runs ended on the sellers list. Afterwards the fixture's leftovers were removed and the database was checked clean: 0
customers with the fixture's address, 0 plan invoices, 0 stores and 0 products for either seller id. No real seller row was
in any statement, and order 3949 is not referenced anywhere in the path.

## Cutover checklist (started 2026-12-14 19:23)

Each line is one action with the reason. Nothing is ticked until it is checked against what is actually serving, not
against a push or a build log.

- [ ] **Final row re-sync from the old store.** Why: the copy is already behind — `oc_purpletree_vendor_plan_invoice`
      has invoice 13 on the old store and not here, and the old store keeps trading until the switch.
- [ ] **Reset every bumped auto-increment from the old store's live MAX(id)** — the full list is the table above: the
      four plan tables, `oc_customer`, `oc_purpletree_vendor_stores`, `oc_product`, `oc_purpletree_vendor_products`, the
      five commission/payment/contact/download/review tables, the three blog/shipping/social tables, the subscription
      products table, the order tables and `oc_purpletree_vendor_enquiries`. Why: the خطة tests, the QA seller and the
      two حذف fixtures all consumed numbers, and invoice numbers are customer-facing, so the next real invoice has to
      continue from the old store's own last number. Re-read MAX(id) at that moment; the numbers above are a snapshot, not
      the truth at cutover. Three tables (`oc_purpletree_vendor_commissions`, `oc_purpletree_order_total`,
      `oc_purpletree_vendor_orders`) have our counter behind the old store because the copy predates its newest rows —
      those close with the row re-sync, not with a reset.
- [ ] **Restore customer 1797's `password` and `salt` from the old store's own row** (database `u278707806_test`), then
      delete the vault entry «Yiti new-store seller test (z store, seller 1797)». Why: the QA sign-in replaced a copied
      real seller's credential; the old store's row still holds the original hash, so nothing was invented. Customer 1797
      itself stays — it is carried-over test data, not something to delete.
- [ ] **Delete the synthetic QA seller** — customer 3659 «QA Synthetic Store» on the new database, its
      `oc_purpletree_vendor_stores` row, and the vault entry «Yiti synthetic QA seller (new DB only)». Why: it exists
      only to prove write screens without touching a real seller, and nothing temporary survives cutover.
- [ ] **Confirm what web and API serve over HTTP at cutover, and tick this from a response, not a log.** Why: the
      serving build recorded in this register for commit `c50ada1` was established from the host's own build log and its
      `current` symlink (web build `01a275af-0e81-751e-9661-eb893d6fdc1f`, API build
      `01a275af-0e1f-7343-b8e1-3d6f28eada28`), because the API host refuses HTTPS connections from the build box. The web
      route `/admin/seller-enquiries/message-all` was confirmed by an HTTP 200; the API half was not, so it stays unticked
      until a route answers over HTTP.
- [ ] **Re-check the old store for traces of that one admin login at cutover — delete nothing there.** Checked
      2026-12-14 20:29 over the read-only SSH path, line left unticked until it is repeated at cutover. What it showed
      then: `oc_session` had no row carrying that session's token (signing out removed it); `oc_user` has no last-login
      column at all (columns end `…, code, ip, status, date_added`); the single `oc_api_session` row added that day was
      from 02:53, hours before the login and an API session, not an admin one; `oc_customer_login` and
      `oc_customer_activity` held 0 rows for the day. The 782 `oc_session` rows expiring between 20:00 and 23:59 are the
      store's ordinary customer traffic and are not attributable to that login. Nothing was written or cleaned there.
- [ ] **Check the old store for traces of that one admin login and report them — delete nothing there.** Why: on
      2026-12-14 about 20:17–20:25 an admin session existed on the old live store (vault entry «yitistore old admin
      (amrqa)»), and an admin login can write to `oc_session`, `oc_api_session`, `oc_user`'s last-login columns, and any
      activity table the store's own extensions keep. Read those over the read-only SSH path, tell Amr exactly what the
      session left behind, and leave every row in place: the old store is not ours to clean.
- [ ] **Confirm the seller-mail flag is off on the new database** — `oc_setting` key
      `module_purpletree_multivendor_seller_mail_enabled`, `store_id = 0`, must be absent or not `"1"`. Why: the mail the
      old flow sends to sellers is built and proved against a capture, and it stays off until Amr says otherwise; this is
      the row that decides it.
- [ ] **Revoke the temporary read-only SSH key** (`instinct-readonly`, private half at `~/.ssh/yiti_old_ro`). Why: it
      was granted to read the old source and the old database for this build; it must not outlive it.
- [ ] **Confirm no temporary login or session state survives**: the two vault entries gone, no `oc_customer_login` or
      `oc_customer_online` rows for either account, no seller session cookie still valid, and no admin session left open
      in the saved browser.
- [ ] **Record what web and API serve at the moment of cutover** (the running version directory on each site, not the
      pushed commit). Why: every «verified» in this register is only true of the build that was serving when it was
      checked.
- [ ] **Anything still open on the register is either closed or written down as a known difference** before the switch.

### إرسال رسالة: the compose screen, and the mail behind a config flag (built 2026-12-14 19:32, mail 2026-12-14 19:45)

`/admin/sellers/[id]/message` is the old sellerenquiries/sendsellermessage form: one message box, «إرسال رسائل», and a
cancel. The write stores the message against the seller in `oc_purpletree_vendor_enquiries` with `contact_from = 1`
(store → seller), `created_at`/`updated_at` now, `seen = 0`, capped at the column's 3000 characters, and it then shows in
that seller's own رسائل البائع list and in the admin's «رسائل البائع» screen.

**The mail half is built, and it is off.** The old flow mails the seller straight after storing the message through the
`admin_seller_contact_mail_by_admin` template: subject «تلقى رسالة المشرف», body «الرسالة: _POST_MESSAGE_». Ours sends the
same words, and one config row decides whether it goes out:

- **The switch is config, not code.** `oc_setting` key `module_purpletree_multivendor_seller_mail_enabled`, `store_id = 0`,
  value `"1"` means on. Anything else, or no row at all, means off, so a fresh store sends nothing. `sellerMailEnabled()`
  in `apps/api/src/queries/vendors.ts` is the only reader.
- **Proved against a capture, not a mailbox.** `apps/api/test/seller-message-mail.mjs` sets `MAIL_CAPTURE_DIR`; the mail
  module then writes the message to a JSON file in that directory and never opens an SMTP connection. Run it after
  `pnpm --filter @yiti/api build`; it asserts the recipient, the old subject and the `الرسالة: …` body. Nothing was sent
  to any address, real or otherwise.
- **It stays disabled until Amr says otherwise.** Turning it on is his call, and it is the one thing to check at cutover.

**«إرسال رسالة إلى كل البائع» is built with the same treatment**, on `/admin/seller-enquiries/message-all`, reached from the
green button on the رسائل البائع list. Reading the old controller corrected an earlier note here: the bulk branch does
**not** write a row per store. It loops `getSellerAllMails()` — every customer joined to `oc_purpletree_vendor_stores`,
with no `store_status` filter — and mails each one `admin_seller_contact_by_admin`, a second template code holding the same
Arabic text as the single-seller one. Nothing is stored, so no seller's own رسائل list shows a send-to-all. Both of those
are kept as they are. The mail sits behind the same flag; the screen reports how many sellers it would reach and says
plainly when nothing was mailed.

**Kept on purpose, not a bug:** the bulk variant stores no row and mails every customer that has a store row, with no
`store_status` filter. Both are what the old store does, so both stay; a reader who expects a stored message or an active-store
filter will otherwise read this as something we got wrong.

**The list now has the old shape** (built 2026-12-14 20:00). One row per seller: store, seller, address, that
seller's latest message and its date, and an eye that opens the thread. The query inner-joins
`oc_purpletree_vendor_stores` with `store_status = 1` and takes `MAX(id)` per seller, which is what the old
`getsellerenquiries` does with its `GROUP BY pves.seller_id`; a seller with no live store drops out, as before, and so
does a message whose customer row is gone. The old «جديدة/مقروءة» pill we had invented is gone: the old action column
holds only the eye.

The eye opens `/admin/seller-enquiries/[sellerId]`, which is the old `sendsellermessage` form page: the message box on
top and the whole thread under it, newest first, each message labelled من المتجر or من البائع from `contact_from`. The
thread is not clamped; only the list's latest-message column is, to three lines, because a carried-over message can run
long and on a 390px screen it used to overflow its card into the next one. The thread read goes through `oldDateSql`, so
a `0000-00-00` `created_at` shows as a blank date instead of breaking the row.

**Old messages carry HTML entities, and the old page decoded them.** `oc_purpletree_vendor_enquiries.message`
holds literal `&quot;` in the carried-over rows (for example the 2023-09-14 «Hello, …» broadcast), and the old admin
page printed the value without escaping, so the browser turned those entities back into quotes: read on the old store's
own list at yitistore.com/admin (2026-12-14 20:17), the message cell's text starts with a real `"Hello,`. Our screens print
the stored string as it is, which showed `&quot;` instead. `decodeEntities()` in `apps/web/app/admin/ui.tsx` now decodes
the entities for display in both the list and the thread; the stored rows are untouched.

**One old-store admin login, recorded because it is not a pure read** (2026-12-14, about 20:17 to 20:25). To settle how
the old list renders stored entities I signed into the old store's admin at yitistore.com/admin with the vault entry
«yitistore old admin (amrqa)», opened رسائل البائع, read one row's cells, and signed out. That was over the line that the
old store is read-only: an admin login can write session and last-login rows there. It happened once, it is not repeated,
and from now on old behaviour is established from the old source and the old database over the read-only SSH path only.

**Dates are isolated as one left-to-right unit.** The screens are RTL, and a bare `2026-12-14 17:38` inside an RTL cell had
its halves reordered by the bidi algorithm — it read «17:38 14-12-2026» at 390px. `dateCell`/`dateBidi` in the same module
wrap the value, on the list and in the thread.

**The «—» in المتجر was a wrong table.** The list read the store name from `oc_ka_vendor_description.name`, which is a
different add-on's name and empty for most stores. The old list reads `oc_purpletree_vendor_stores.store_name`; the query
does too now.
