# Old admin → new admin parity

Captured 2026-12-13 from the old store's own admin menu (`yitistore.com/admin`), read-only,
by enumerating every `index.php?route=` link on a signed-in dashboard. The old site is the
reference: a route here that has no new screen is a gap to close, not a suggestion.

## The old admin's routes, grouped as its menu groups them

- **الأقسام والمنتجات (catalog):** category, product, recurring, filter, attribute,
  attribute_group, option, manufacturer, download, review, information
- **الاضافات (marketplace):** extension, modification, installer, marketplace, event
- **تصميم (design):** layout, banner, theme, translation, seo_url
- **المبيعات (sale):** order, return, recurring, voucher, voucher_theme
- **العملاء (customer):** customer, customer_group, customer_approval, custom_field
- **التسويق (marketing):** coupon, marketing, contact
- **الإعدادات (localisation + settings + tools + users):** country, zone, geo_zone, currency,
  language, order_status, return_status, return_reason, return_action, stock_status,
  length_class, weight_class, tax_class, tax_rate, location, store, backup, log, upload,
  api, user, user_permission
- **التقارير (reports):** report, statistics, online, abandoned_carts
- **التجار المتعددين (purpletree, 20 routes):** vendor, stores, sellerproducts, sellerorders,
  sellercommission, commissioninvoice, categoriescommission, geozone, subscriptionplan,
  managesubscriptionplan, planinvoicestatus, subscriptionplan_pendinginvoice, sellercontacts,
  sellerenquiries, sellerreviews, sellerblogpost, sellerblogcomment, sellercustomfield,
  selleremail, sellerarea, bulkproductupload, upgradedatabase
- **WA Client (4 routes):** waclient settings, carthistory, contact, history
- **Journal theme (13 sub-screens)** and the Google ads module: theme-side, not store data.

## Localisation screens, with the old columns verbatim

| old route | old title | columns |
| --- | --- | --- |
| localisation/country | الدول | اسم الدولة · رمز الآيزو - ثنائي · رمز الآيزو - ثلاثي · تحرير |
| localisation/currency | العملات | عنوان العملة · الرمز · القيمة · اخر تحديث · تحرير |
| localisation/geo_zone | المناطق الجغرافية | المناطق الجغرافية · الوصف · تحرير |
| localisation/language | اللغات | اسم اللغة · الرمز · ترتيب الفرز · تحرير |
| localisation/length_class | نوع الطول | عنوان الطول · وحدة الطول · القيمة · تحرير |
| localisation/weight_class | نوع الوزن | عنوان الوزن · وحدة الوزن · القيمة · تحرير |
| localisation/return_status | أسباب الإرجاع | اسم سبب الارجاع · تحرير |
| localisation/return_reason | حالة الإرجاع | اسم حالة الإرجاع · تحرير |
| localisation/return_action | تحرير إرجاع المنتج | اسم تحرير إرجاع المنتج · تحرير |
| localisation/order_status | حالة الطلبات | اسم حالة الطلب · تحرير |
| localisation/stock_status | وضع حالة التوفر | نوع حالة التوفر · تحرير |
| localisation/location | عنوان متجرنا | اسم المتجر · عنوان المتجر · تحرير |

Two of the old labels are swapped in its own language file: the return **status** screen is
titled «أسباب الإرجاع» and its column reads «اسم سبب الارجاع», while the return **reason**
screen is titled «حالة الإرجاع». Keep the swap; it is what the store shows today.

## Closed so far

- localisation/return_reason → `/admin/return-reasons` (d98a5a6)
- localisation/return_action → `/admin/return-actions` (d98a5a6)
- localisation/return_status → `/admin/return-statuses` (0c1a0e6)
- localisation/country → `/admin/countries` (b0af7bd)
- localisation/currency → `/admin/currencies` (be2b5b6)
- localisation/zone → `/admin/zones` (19e8111)
- localisation/geo_zone → `/admin/geo-zones` (02bc6cc)
- localisation/language → `/admin/languages` (2e71d77, verified)
- localisation/location → `/admin/locations` (cda1f5b, verified: 1 row, add and delete proven;
- sale/voucher_theme → `/admin/voucher-themes` (d06272a, verified: 4 real rows, add and delete proven)
- marketing/marketing → `/admin/marketing` (a9c579c)
- customer/custom_field → `/admin/custom-fields` (this commit; editor: name, location, type, choices, validation, per-group required, status, sort order) editor has the old eight fields: name, address, geocode, telephone, fax, image, open, comment)

The three editors (countries, currencies, zones) carry the old table columns and nothing else:
the old screens have no status column, so neither do these; the status switch lives inside each
row's editor, where the old form has it. (6ed8883 removed the extra columns I had added.)

Each one lists the store's own rows, adds a name for every language the store runs,
renames in place, and refuses to delete a value that a return still points at.

## Still open on this list

 catalog/recurring; customer/custom_field; sale/recurring, sale/voucher_theme;
design/theme, design/translation; the marketplace block (extension, modification, installer,
marketplace, event); tool/backup, tool/log; marketing/marketing; the web-push settings module.

## Fixed: geo zones zero-date (2026-12-13 20:49)

`GET /api/admin/geo-zones` was failing on `prisma.geoZone.findMany()` with
"Value out of range for the type: the column `date_modified` contained an invalid datetime value
with either day or month set to zero" — some rows in `oc_geo_zone` carry MySQL's zero date.
The fix (a0c2a50) selects only the columns the screen prints, so the zero date is never read.
Lesson for the rest of the parity work: on these old tables, never `findMany` a whole row when the
model has `date_added`/`date_modified`; select the fields you print.

## Open defect (2026-12-13 20:40)

RESOLVED at 20:49 (a0c2a50) — kept for the record. `/admin/geo-zones` (02bc6cc) deployed and rendered its header, but the table showed
«تعذّر الوصول لبيانات المتجر دلوقتي»: `GET /api/admin/geo-zones` fails inside the handler.
Ruled out: the session (the same signed-in session returns rows on `/admin/countries`) and
a missing route (`/api/admin/geo-zones` answers 401 without a token, so the route is live).
Start here next: read the API's runtime error for that handler, which runs five queries in one
`Promise.all` (geo zones, zone→geo-zone membership, tax-rate counts per zone, countries, regions)
in `apps/api/src/queries/geo-zones.ts`. The languages editor (`/admin/languages`, 2e71d77) is
pushed and typechecked but was still building when the run ended, so it is unverified too.

## Captured 2026-12-13 20:53 (old admin, signed in read-only) — columns verbatim

| old route | old title | columns | rows |
| --- | --- | --- | --- |
| catalog/recurring | المدفوعات المتكررة | الاسم · ترتيب الفرز · تحرير | 1 |
| customer/custom_field | حقول مخصصة | اسم الخيار · الموقع · النوع · ترتيب الفرز · تحرير | 1 |
| sale/recurring | طلبات المدفوعات المتكررة | رقم المدفوعات المتكررة · رقم الطلب · مرجع الدفع · اسم العميل · الحالة · تاريخ البداية · تحرير | 1 |
| sale/voucher_theme | قالب القسيمة | اسم قالب القسيمة · تحرير | 4 |
| marketing/marketing | تتبع نظام التسويق | اسم الحملة · الشفرة · النقرات · الطلبات · تاريخ البداية · تحرير | 3 |
| design/translation | محرر اللغات | المتجر · اللغة · المسار · مفتاح الكود · القيمة · تحرير | 1 |
| localisation/location | عنوان متجرنا | اسم المتجر · عنوان المتجر · تحرير | 1 |
| tool/log | تقرير الأخطاء | no table (it prints the error log itself) | — |

Still to capture before building: the editor fields behind تحرير on each of these. The edit anchors carry
no text (icon buttons), so click the row's first link by href rather than by label, or open the form route
directly with the user_token in the URL — the old admin drops the session on any URL without its token.

## Captured 2026-12-14 02:43 (old admin, signed in read-only) — the remaining blocks

Read from each screen's own first table row, with the session's user_token carried on every request.
Titles are the old screens' own h1 text.

| old route | old title | columns | rows |
| --- | --- | --- | --- |
| marketplace/modification | ادارة التعديلات | اسم التعديل · المبرمج · الاصدار · الحالة · تاريخ التعديل · تحرير | 20 |
| marketplace/event | الاحداث | رمز الحدث · الحالة · ترتيب الفرز · تحرير | 20 |
| extension/module/waclient/carthistory | السلات المتروكة | العميل · البريد الالكتروني · رقم الهاتف · المنتجات | 14 |
| extension/module/waclient/history | الرسائل المرسلة | # · الرقم · الرسالة · حالة الإرسال · الحالة · التاريخ | 20 |
| extension/purpletree_multivendor/sellerproducts | منتجات البائع | صور المنتج · اسم المنتج · اسم البائع · نموذج · السعر · كمية · الحالة · حالة الموافقة · عمل | 20 |
| extension/purpletree_multivendor/sellerorders | طلبات المبيعات | رقم الطلبية · عميل · اسم متجر البائع / الحالة / الشحن · حالة المسؤول · العمولات · مجموع · تاريخ الإضافة · تاريخ التعديل · إجراء | 2 |
| extension/purpletree_multivendor/sellerreviews | تقييمات البائع | اسم العميل · اسم المتجر · اسم · تصنيف · الحالة · تاريخ الإضافة · عمل | 1 |
| extension/purpletree_multivendor/sellerenquiries | رسائل البائع | اسم البائع · المتجر · بريد البائع · رسالة · تاريخ الإضافة · الإجراء | 6 |
| extension/purpletree_multivendor/managesubscriptionplan | اشتراكات البائع | اسم البائع · وضع · لا من الخطط النشطة · عمل | 7 |

Screens with no table of their own: marketplace/extension («الاضافات», a grid of extension types),
marketplace/installer («مثبت الموديولات», an upload form), marketplace/marketplace («شراء الإضافات», a
store listing), extension/module/waclient («WA Client», a settings form) and
extension/module/waclient/contact («إرسال رسالة واتساب», a send form).

Still to capture: the editor fields behind each تحرير and عمل, and the seller panel's own screens (blocked
on an approved seller login for the old store).

## Seller panel — captured from the old store (2026-12-14, with a working seller login)

The old seller area is at `index.php?route=extension/account/purpletree_multivendor/...`. Its rail, in order:
لوحة التحكم · ملخص · معلومات المتجر · طلبات المبيعات · المدفوعات · العمولات · فواتير العمولات · منتجات مرجعة ·
كوبونات البائع · إدارة المنتجات · صفات المنتج · أنواع مواصفات · خيارات المنتج · إدارة التنزيلات · اسعار الشحن ·
تحميل المنتج بالجملة · استفسارات العملاء · رسائل الإدارة · التقيمات · المدونة · تعليقات المدونة · خطة الاشتراك ·
فاتورة الاشتراك · قم بإزالة البائع · عرض المتجر.

### كوبونات البائع (`sellercoupons`)

List columns: اسم القسيمة · Code · خصم · تاريخ البدء · تاريخ الانتهاء · الحالة · الإجراء.
Add form (`sellercoupons/add`), in this order: اسم القسيمة · الكود · النوع · خصم · إجمالي المبلغ ·
تسجيل دخول العميل (نعم/لا) · شحن مجاني (نعم/لا) · المنتجات · الفئة · تاريخ البدء · تاريخ الانتهاء ·
الاستخدامات لكل كوبون · الاستخدامات لكل عميل · الحالة, with a single متابعة button.
The row behind it is an ordinary `oc_coupon` row linked to the seller through `oc_purpletree_vendor_coupons`
(coupon_id, seller_id).

### منتجات مرجعة (`product_returns`)

Columns: معرف الإرجاع · معرف الطلب · العميل · المنتج · نموذج · الحالة · تاريخ الإضافة · تاريخ التعديل · الإجراء.
Filters, in order: `filter_return_id` · `filter_order_id` · `filter_product` · `filter_return_status_id` (select) ·
`filter_date_added` · `filter_date_modified`, with one بحث محسن button.

### تحميل المنتج بالجملة (`bulkproductupload`)

Three panels: تحميل المنتج بالجملة · تصدير · حالة استيراد / تحديث المنتج بالجملة.
Labels: الوقت الأقصى المسموح به للتحميل (4.8 seconds) · الحد الأقصى لالسجلم الملف المسموح بتحميله (3072M) ·
تحميل النموذج · اختار اللغة (`select language`) · تحقق من المنتجات الموجودة (`import_existing_products`) ·
عمود المطابقة (`import_product_column`). Buttons: تصدير · استيراد · تحديث, and the update panel adds
`update_product_column`.

### فواتير العمولات (`commissioninvoice`) — captured 2026-12-14 06:24

Heading «قائمة فاتورة العمولات». Filters: التاريخ من · التاريخ الى (both date pickers, defaulted to the
last 30 days) with one فلتر button. Columns, verbatim: رقم تعريف الفاتورة · تاريخ الإنشاء · عمل.
Empty table reads «لس لديك أي فاتورة عمولة!» (the store's own text, missing its first ل) and the footer
«عرض 0 الى 0 من 0 (0 صفحات)». No متجر البائع column on the seller side — that column is the admin's.

### The old seller rail's own links, as read off the page

لوحة تحكم البائع `dashboardicons` · ملخص `dashboard` · معلومات المتجر `sellerstore` · مبيعات (collapse) ·
فهرس (collapse) · اسعار الشحن `sellergeozone` · تحميل المنتج بالجملة `bulkproductupload` ·
استفسارات العملاء `sellercontact/sellercontactlist` · رسائل الإدارة `sellerenquiries` ·
التقيمات `sellerstore/sellerreview` · المدونة `sellerblogpost` · تعليقات المدونة `sellerblogcomment` ·
خطة الاشتراك `subscriptionplan` · فاتورة الاشتراك `subscriptions` · قم بإزالة البائع `sellerstore/removeseller`.

### قم بإزالة البائع (`sellerstore/removeseller`)

Not captured yet: the route answers with the account page when fetched directly, so it needs a real click
through the seller rail to see its text and confirmation.

## التجار المتعددين — the eight admin screens not built yet, captured 2026-12-14 06:15

Read from the old admin with a working session, columns and filters verbatim.

| screen (route) | columns | filters / buttons |
| --- | --- | --- |
| العمولات (`sellercommission`) | معرف الطلب · اسم المنتج · سعر المنتج · اسم متجر البائع · العمولات · العمولات الثابتة · عمولة الشحن · العمولات · تاريخ الإنشاء | متجر البائع · التاريخ من · التاريخ إلى · منقي |
| فواتير العمولات (`commissioninvoice`) | هوية صوتية · متجر البائع · تاريخ الإنشاء · عمل | متجر البائع · التاريخ من · التاريخ الى · فلتر |
| عمولة الأقسام (`categoriescommission`) | الفئة · العمولات (٪) · العمولات الثابتة · عمل | الفئة · العمولات (٪) · العمولات الثابتة · إضافة |
| خطط الاشتراك (`subscriptionplan`) | اسم خطة الاشتراك · الحالة · رقم المنتج · صلاحية · عمل | — |
| حالات فواتير الخطط (`planinvoicestatus`) | اسم الحالة · تاريخ الإنشاء · تاريخ معدل · عمل | — |
| الفواتير المعلقة (`subscriptionplan_pendinginvoice`) | SL · اسم الخطة · اسم البائع · حالة الاشتراك · حالة الفاتورة · تاريخ البدء · تاريخ الانتهاء · إنشاء تاريخ · الإجراء | — |
| مناطق البائع (`sellerarea`) | اسم منطقة البائع · امر ترتيب · الحالة · عمل | — |
| رسائل العملاء (`sellercontacts`) | اسم البائع · اسم العميل · عنوان البريد الإلكتروني للزبون · رسالة · تاريخ الإضافة · إجراء | اسم العميل · اسم البائع · عنوان البريد الإلكتروني للزبون · تاريخ الإضافة · منقي |

Note «هوية صوتية» on the invoices screen: that is the old store's own label for the invoice id, spelled with
a typo in its language file. Keep it if we want a verbatim match, or correct it and say so.
