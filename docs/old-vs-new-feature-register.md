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

| screen | the difference, from the old template |
| --- | --- |
| العمولات `/admin/commissions` | the old screen has a print button beside منقي (`button_commission_invoice_print`); ours has the filter only |
| حالات فواتير الخطط `/admin/plan-invoice-statuses` | the old form is per-language tabs, one name per language, with save and cancel at the top, and each row's عمل carries a حذف; ours is a single name field with no delete |
| طلبات المبيعات `/admin/seller-orders` | the old row cell carries the store, the order status **and الشحن**; ours shows the store and status but has no shipping |
| البائعون `/admin/sellers` | the old screen filters by حالة الاشتراك (المشترك / غير مشترك) and has إضافة, إرسال رسالة and حذف; ours has the name and status filters only |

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
| عمولتي `commission_list` | رقم التعريف الخاص بالطلب · اسم المنتج · سعر المنتج · العمولات · تاريخ الإنشاء | الأوردر · المنتج · النسبة · العمولة · الحالة · التاريخ |
| أوردراتي `seller_order_list` | معرف الطلب · العميل · الحالة · حالة المسؤول · العمولات · مجموع · تاريخ الإضافة · تاريخ التعديل · الإجراء | الأوردر · المنتج · الكمية · الإجمالي · الحالة · التاريخ |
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
| التقارير: اختر نوع التقرير | `/admin/reports` | local, not pushed | no |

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

The guard: `pnpm check:prerender` (`tools/check-prerender.mjs`) fails when any `app/**/page.tsx` calls `redirect()`,
`cookies()`, `headers()` or `connection()` without `export const instant = false;`. Run it before a push.
`notFound()` is deliberately not flagged: a dynamic route may call it and still prerender.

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

| old route | screen | status | where / what is missing |
| --- | --- | --- | --- |
| catalog/category | الأقسام | partial | `/admin/categories`; missing الفلاتر · المتاجر · رابط المنتج (`oc_category_filter`, `oc_category.link_product`) |
| catalog/product | المنتجات | built | `/admin/products` |
| catalog/recurring | المدفوعات المتكررة | built | `/admin/recurring` |
| catalog/filter | الفلاتر | built | `/admin/filters` |
| catalog/attribute | مواصفات المنتجات | built | `/admin/attributes` |
| catalog/attribute_group | أنواع المواصفات | built | `/admin/attribute-groups` |
| catalog/option | خيارات | built | `/admin/options` |
| catalog/manufacturer | الشركة | built | `/admin/manufacturers` |
| catalog/download | ملفات التنزيل | built | `/admin/downloads` |
| catalog/review | التقييم | built | `/admin/reviews` |
| catalog/information | معلومات | partial | `/admin/pages`; missing the المتاجر block (`oc_information_to_store`) |
| extension/extension | الاضافات | built | `/admin/extensions` |
| extension/modification | ادارة التعديلات | built | `/admin/modifications` |
| extension/event | الاحداث | built | `/admin/events` |
| extension/installer | مثبت الموديولات | not needed | installs OpenCart `.ocmod` packages; this store is not OpenCart |
| extension/marketplace | شراء الإضافات | not needed | OpenCart's own extension shop |
| design/layout | صفحات | built | `/admin/layouts` |
| design/banner | البنرات | built | `/admin/banners` |
| design/theme | القالب | not needed | edits Journal3 theme settings; our storefront is code |
| design/translation | محرر اللغات | built | `/admin/translation` |
| design/seo_url | روابط السيو | built | `/admin/seo-urls` |
| sale/order | الطلبات | built | `/admin/orders` |
| sale/return | إرجاع الطلب | built | `/admin/returns` |
| sale/recurring | طلبات المدفوعات المتكررة | built | `/admin/order-recurring` |
| sale/voucher | قسائم الهدايا | built | `/admin/vouchers` |
| sale/voucher_theme | قالب القسيمة | built | `/admin/voucher-themes` |
| customer/customer | العملاء | partial | `/admin/customers`; missing the affiliate block (`oc_customer_affiliate`) |
| customer/customer_group | مجموعة العميل | built | `/admin/customer-groups` |
| customer/customer_approval | موافقات العملاء | built | `/admin/approvals` |
| customer/custom_field | حقول مخصصة | built | `/admin/custom-fields` |
| marketing/coupon | قسيمة التخفيض | partial | `/admin/coupons`; missing the المنتجات and الأقسام pickers |
| marketing/marketing | تتبع التسويق | built | `/admin/marketing` |
| marketing/contact | الرسائل | built | `/admin/messages` |
| localisation/country | الدول | built | `/admin/countries` |
| localisation/zone | المناطق | built | `/admin/zones` |
| localisation/geo_zone | المناطق الجغرافية | built | `/admin/geo-zones` |
| localisation/currency | العملات | built | `/admin/currencies` |
| localisation/language | اللغات | built | `/admin/languages` |
| localisation/order_status | حالة الطلبات | built | `/admin/order-statuses` |
| localisation/return_status | أسباب الإرجاع | built | `/admin/return-statuses` |
| localisation/return_reason | حالة الإرجاع | built | `/admin/return-reasons` |
| localisation/return_action | تحرير إرجاع المنتج | built | `/admin/return-actions` |
| localisation/stock_status | وضع حالة التوفر | built | `/admin/stock-statuses` |
| localisation/length_class · weight_class | نوع الطول · نوع الوزن | built | `/admin/units` |
| localisation/tax_class · tax_rate | الضرائب | built | `/admin/taxes` |
| localisation/location | عنوان متجرنا | built | `/admin/locations` |
| setting/store | المتاجر | built | `/admin/store-settings` |
| setting/setting | الإعدادات | built | `/admin/settings` |
| tool/log | تقرير الأخطاء | built | `/admin/error-log` |
| tool/backup | النسخ الاحتياطي | not needed | Hostinger takes the backups; a screen writing SQL into the web root is a liability |
| tool/upload | تحميل ملف | not needed | only feeds the extension installer |
| user/user | المدراء | built | `/admin/users` |
| user/user_permission | مجموعات المدراء | built | `/admin/user-groups` |
| user/api | واجهة برمجة - APIs | built | `/admin/api-users` |
| report/report | التقارير | built | `/admin/reports` |
| report/statistics | الإحصائيات | missing | sales, orders and customers over time |
| report/online | المتواجدون الآن | missing | who is on the store right now |
| report/abandoned_carts | السلات المتروكة | built | `/admin/cart-history` |

### التجار المتعددين (PurpleTree)

| old route | screen | status | where / what is missing |
| --- | --- | --- | --- |
| purpletree/vendor | البائع | built | `/admin/sellers` |
| purpletree/stores | المتاجر | built | `/admin/vendors`, with وافق/تعطيل |
| purpletree/sellerproducts | منتجات البائع | built | `/admin/seller-products` |
| purpletree/sellerorders | طلبات المبيعات | built | `/admin/seller-orders` |
| purpletree/sellerreviews | تقييمات البائع | built | `/admin/seller-reviews` |
| purpletree/sellerenquiries | رسائل البائع | built | `/admin/seller-enquiries` |
| purpletree/managesubscriptionplan | اشتراكات البائع | built | `/admin/seller-subscriptions` |
| purpletree/sellercommission | العمولات | missing | commission per seller |
| purpletree/commissioninvoice | فواتير العمولات | missing | invoices generated from those commissions |
| purpletree/categoriescommission | عمولة الأقسام | missing | per-category commission rates |
| purpletree/subscriptionplan | خطط الاشتراك | missing | the plan list and its editor |
| purpletree/planinvoicestatus | حالات فواتير الخطط | missing | plan invoice statuses |
| purpletree/subscriptionplan_pendinginvoice | الفواتير المعلقة | missing | pending plan invoices |
| purpletree/geozone | مناطق البائع | missing | the seller's own shipping zones |
| purpletree/sellercontacts | رسائل العملاء | missing | customer messages to sellers, admin side |
| purpletree/sellerblogpost | المدونة | missing | moderating seller blog posts |
| purpletree/sellerblogcomment | تعليقات المدونة | missing | moderating blog comments |
| purpletree/sellercustomfield | الحقول المخصصة للبائع | missing | extra registration fields |
| purpletree/selleremail | بريد البائع | missing | mailing the sellers |
| purpletree/sellerarea | مناطق البائع الإدارية | missing | regions a seller may serve |
| purpletree/bulkproductupload | تحميل المنتج بالجملة (admin) | missing | the admin copy of the importer |
| purpletree/upgradedatabase | تحديث قاعدة البيانات | not needed | a one-off PurpleTree migration tool |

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
| purpletree_multivendor, purpletree_sellerblog, purpletree_sellerdetail, purpletree_sellerfeatured, purpletree_sellerprice, purpletree_featuredstore, purpletree_casellerfeatured, purpletree_latestseller_products | the multi-vendor storefront blocks | missing (storefront part); the data behind them is in our build |
| customer_bought_products | "customers also bought" block | missing (storefront) |
| delaccount | customer deletes their own account | missing (storefront) |
| login_one | social/one-click login | missing (storefront) |
| page404 | custom 404 page | partial — our store has a 404 page, not the old one's content |
| order_status_color | colours order statuses in admin lists | missing (small) |
| d_export_import | data export/import screen | missing |
| psa_pushassist, webpush | web push notifications | missing |
| tamatay, tamatayreports | third-party integration with its own reports | needs reading before we call it a gap |
| sainent_extensions | a third-party extension suite | needs reading |
| waclient (folder) | WhatsApp client: settings, history, cart history, send | partial — both list screens built, settings and send not needed |
| amazon_login, amazon_pay, paypal_smart_button, pp_braintree_button, sagepay_direct_cards, sagepay_server_cards, klarna_checkout_module, laybuy_layout, divido_calculator, facebook_business, google_hangouts, pilibaba_button | payment and chat providers | not needed unless the store takes those providers; the store's live payments are bank transfer, cash on delivery, PayPal, Stripe (pts), tap and thawani |
| UploadHandler.php | a file-upload helper library | not needed |

### Root scripts and endpoints

| file | what it is | status |
| --- | --- | --- |
| `send_notification.php` | sends a push/notification | missing feature (web push), needs reading |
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
| commissioninvoice | فواتير العمولات | missing | the seller's own commission invoices |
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

Mostly missing, plainly: the storefront has not been started. The old store's catalog routes, all of them
needing to be built in the new style:

home (`common/home`) · category (`product/category`) · product (`product/product`) · search
(`product/search`) · special offers (`product/special`) · manufacturer (`product/manufacturer`) ·
information pages (`information/information`) · contact (`information/contact`) · blog and blog post
(`journal3/blog`) · cart (`checkout/cart`) · checkout (`checkout/checkout`) · checkout success ·
compare · wishlist · account dashboard · account edit · password · address book · order history ·
order details · returns list · return form · newsletter · reward points · downloads · logout ·
seller store page (`purpletree_multivendor/sellerstore`) · seller list · seller registration
(`بيع في يتي`) · seller login · the multi-vendor blocks (featured store, seller price, latest seller
products, seller blog) · the 404 page · the search, cart and checkout AJAX endpoints.

The whole area is one workstream rather than thirty small ones: it shares layout, header, footer, filters,
product cards and checkout, so it should be built as a single piece rather than page by page in isolation.
