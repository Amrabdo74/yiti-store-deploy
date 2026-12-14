# Parity review — old admin vs new admin

Captured read-only from the old admin on 2026-12-14 00:53, signed in as the old admin, one route at a time.
These are the old screens exactly as they render; the comparison against our own screens follows in the next section.

| old route | old title · columns (verbatim) |
| --- | --- |
| `sale/order` | الطلبات :: رقم الطلب · العميل · الحالة · الاجمالي · تاريخ الاضافة · تاريخ التعديل · تحرير |
| `sale/return` | إرجاع الطلب :: رقم الإرجاع · رقم الطلب · العميل · اسم المنتج · النوع · الحالة · تاريخ الإضافة · تاريخ التعديل · تحرير |
| `sale/voucher` | قسائم الهدايا :: الرمز · من · إلى · المبلغ · القالب · الحالة · تاريخ الإضافة · تحرير |
| `marketing/coupon` | قسيمة التخفيض :: Store Name · اسم القسيمة · الرمز · الخصم · تاريخ البداية · تاريخ النهاية · الحالة · تحرير |
| `catalog/product` | المنتجات :: الصورة · اسم المنتج · السعر · Categories · الكمية · الحالة |
| `catalog/category` | الأقسام :: اسم القسم · ترتيب الفرز · تحرير |
| `catalog/manufacturer` | الشركة :: اسم الشركة · ترتيب الفرز · تحرير |
| `catalog/filter` | الفلاتر :: اسم الفلتر · فرز الطلب · تحرير |
| `catalog/attribute` | مواصفات المنتجات :: اسم الوصف · نوع الوصف · ترتيب الفرز · تحرير |
| `catalog/option` | خيارات :: اسم الخيار · ترتيب الفرز · تحرير |
| `catalog/download` | ملفات التنزيل :: اسم ملف التنزيل · تاريخ الاضافة · اسم متجر البائع · تحرير :: rows=11 |
| `catalog/review` | التقييم :: المنتج · الكاتب · التصنيف · الحالة · تاريخ الاضافة · تحرير :: rows=20 |
| `catalog/information` | معلومات :: عنوان المعلومات · ترتيب الفرز · تحرير :: rows=9 |
| `design/banner` | البنرات :: اسم البنر · الحالة · تحرير :: rows=10 |
| `design/layout` | صفحات :: اسم التخطيط · تحرير :: rows=20 |
| `design/seo_url` | روابط السيو :: استعلام · كلمات · المتجر · اللغة · تحرير :: rows=20 |
| `localisation/tax_class` | نوع الضريبة :: عنوان نوع الضريبة · تحرير :: rows=1 |
| `localisation/order_status` | حالة الطلبات :: اسم حالة الطلب · تحرير :: rows=8 |
| `localisation/stock_status` | وضع حالة التوفر :: نوع حالة التوفر · تحرير :: rows=4 |
| `customer/customer` | العملاء :: اسم العميل · البريد الالكتروني · مجموعة العميل · الحالة · آي بي · تاريخ الاضافة · تحرير :: rows=20 |
| `customer/customer_group` | مجموعة العميل :: اسم مجموعة العميل · ترتيب الفرز · تحرير :: rows=3 |
| `customer/customer_approval` | عملاء منتظرين موافقة التسجيل :: اسم العميل · البريد الالكتروني · مجموعة العميل · النوع · تاريخ التسجيل · تحرير :: rows=1 |
| `user/user` | المدراء :: اسم المستخدم · الحالة · تاريخ الاضافة · تحرير :: rows=14 |
| `user/user_permission` | مجموعات المدراء :: اسم مجموعات المدراء · تحرير :: rows=5 |
| `user/api` | واجهة برمجة - APIs :: اسم المستخدم API · الحالة · تاريخ الاضافة · تاريخ التعديل · تحرير :: rows=2 |
| `setting/store` | المتاجر :: اسم المتجر · رابط المتجر · تحرير :: rows=1 |
| `extension/purpletree_multivendor/vendor` | البائع :: اسم البائع · البريد الإلكتروني · الحالة · اسم المتجر · تاريخ الإضافة · عمل :: rows=20 |

## What this is for

The user asked for a full comparison of the seller panel and the admin dashboard against the old store,
every screen and the editor behind each تحرير, with every difference written down before anything is fixed.
This file is that record: each row below is checked against the new screen, and the differences land in the
section under it as they are found.


## Differences found — batch 1 (list columns, admin)

Read from the old admin's own header row against our page's header row. "Missing" means the old screen
shows it and ours does not; "extra" means we added a column the old screen does not have.

| screen | old | ours | difference |
| --- | --- | --- | --- |
| sale/order → /admin/orders | رقم الطلب · العميل · الحالة · الاجمالي · تاريخ الاضافة · تاريخ التعديل · تحرير | الطلب · التاريخ · آخر تعديل · العميل · الدفع · الحالة | missing الاجمالي and تحرير; extra الدفع; labels differ (الطلب vs رقم الطلب, التاريخ vs تاريخ الاضافة); column order differs |
| sale/voucher → /admin/vouchers | الرمز · من · إلى · المبلغ · القالب · الحالة · تاريخ الإضافة · تحرير | الكود · من → إلى · المبلغ · المتبقي · الحالة · التاريخ | missing القالب; extra المتبقي; labels differ (الكود vs الرمز, التاريخ vs تاريخ الإضافة) |
| catalog/product → /admin/products | الصورة · اسم المنتج · السعر · Categories · الكمية · الحالة | المنتج · الكود · الحالة | missing الصورة, السعر, Categories, الكمية; extra الكود |
| catalog/manufacturer → /admin/manufacturers | اسم الشركة · ترتيب الفرز · تحرير | الماركة · المنتجات · تعديل | missing ترتيب الفرز; extra المنتجات; labels differ |
| catalog/attribute → /admin/attributes | اسم الوصف · نوع الوصف · ترتيب الفرز · تحرير | الخصائصة · منتجات · تعديل | missing نوع الوصف and ترتيب الفرز; extra منتجات |
| catalog/option → /admin/options | اسم الخيار · ترتيب الفرز · تحرير | القيمة · تعديل | missing اسم الخيار and ترتيب الفرز; extra القيمة |
| catalog/download → /admin/downloads | اسم ملف التنزيل · تاريخ الاضافة · اسم متجر البائع · تحرير | الملف · الحالة · الحجم · أضيف في · تعديل | missing اسم متجر البائع; extra الحالة and الحجم; labels differ |
| customer/customer → /admin/customers | اسم العميل · البريد الالكتروني · مجموعة العميل · الحالة · آي بي · تاريخ الاضافة · تحرير | العميل · الهاتف · البريد · سُجّل في · الحساب | missing مجموعة العميل, الحالة, آي بي; extra الهاتف |
| user/api → /admin/api-users | اسم المستخدم API · الحالة · تاريخ الاضافة · تاريخ التعديل · تحرير | المستخدم · المفتاح · العناوين المسموحة · الحالة · جلسات | missing تاريخ الاضافة and تاريخ التعديل; extra المفتاح, العناوين المسموحة, جلسات |
| localisation/order_status → /admin/order-statuses | اسم حالة الطلب · تحرير | # · الحالة · الأسماء باللغات · طلبات · تعديل | extra #, الأسماء باللغات, طلبات |
| customer/customer_group → /admin/customer-groups | اسم مجموعة العميل · ترتيب الفرز · تحرير | المجموعة · الوصف · العملاء · الموافقة · تعديل | missing ترتيب الفرز; extra الوصف, العملاء, الموافقة |
| user/user_permission → /admin/user-groups | اسم مجموعات المدراء · تحرير | اسم المجموعة · المستخدمون · مسارات مسموحة · مسارات قابلة للتعديل · تحرير | extra المستخدمون and the two route counts |
| design/seo_url → /admin/seo-urls | استعلام · كلمات · المتجر · اللغة · تحرير | الكلمة · الصفحة · اللغة · تعديل | missing المتجر; labels differ |
| design/banner → /admin/banners | اسم البنر · الحالة · تحرير | الصورة · العنوان · الرابط · الترتيب · اللغة · تعديل | missing الحالة; extra الصورة, الرابط, الترتيب, اللغة |

## Differences found — batch 2 (screens that did not use a table at all)

These screens were card lists, so the comparison was structural, not just the header row. All of them are
now the old admin's own table, in the old column order, with the old labels.

| screen | old | ours before | difference |
| --- | --- | --- | --- |
| catalog/attribute → /admin/attributes | اسم الوصف · نوع الوصف · ترتيب الفرز · تحرير | الخصائصة · منتجات · تحرير | grouped cards instead of the old flat table; missing نوع الوصف and ترتيب الفرز; extra منتجات |
| catalog/option → /admin/options | اسم الخيار · ترتيب الفرز · تحرير | القيمة · تحرير | listed the values instead of the options; missing اسم الخيار and ترتيب الفرز |
| catalog/filter → /admin/filters | اسم الفلتر · فرز الطلب · تحرير | القيمة · منتجات · تحرير | same shape as attributes; the old sort label is «فرز الطلب», not «ترتيب الفرز» |
| catalog/download → /admin/downloads | اسم ملف التنزيل · تاريخ الاضافة · اسم متجر البائع · تحرير | الملف · الحالة · الحجم · أضيف في · تحرير | missing اسم متجر البائع; extra الحالة, الحجم; the date cell was even labelled «أضيف في» while the editor cell held it |
| catalog/review → /admin/reviews | المنتج · الكاتب · التصنيف · الحالة · تاريخ الاضافة · تحرير | cards with the review text inline | not a table; no column labels at all |
| catalog/information → /admin/pages | عنوان المعلومات · ترتيب الفرز · تحرير | cards: title, #id, English title, letter count, status | not a table; extra status and counts |
| catalog/category → /admin/categories | اسم القسم · ترتيب الفرز · تحرير | cards with picture, product count, status | not a table; extra picture, count, status |
| design/layout → /admin/layouts | اسم التخطيط · تحرير | one block per layout with its routes and modules always open | not a table; the old screen is name + تحرير only |
| localisation/stock_status → /admin/stock-units | نوع حالة التوفر · تحرير | # · الحالة · الأسماء باللغات · منتجات · تحرير | extra #, الأسماء باللغات, منتجات |
| localisation/tax_class → /admin/taxes | عنوان نوع الضريبة · تحرير | one block per class with its rates open | not a table; extra product count |
| customer/customer_approval → /admin/approvals | اسم العميل · البريد الالكتروني · مجموعة العميل · النوع · تاريخ التسجيل · تحرير | العميل · المجموعة · نوع الطلب · التاريخ · الحساب · قرار | labels differ; الحساب and قرار are our additions |
| marketing/coupon → /admin/coupons | Store Name · اسم القسيمة · الرمز · الخصم · تاريخ البداية · تاريخ النهاية · الحالة · تحرير | cards: name, code, discount, uses, dates, status | not a table; missing Store Name and the two date columns |
| sale/return → /admin/returns | رقم الإرجاع · رقم الطلب · العميل · اسم المنتج · النوع · الحالة · تاريخ الإضافة · تاريخ التعديل · تحرير | cards with the status form under each one | not a table; missing رقم الإرجاع, النوع, تاريخ التعديل |
| user/user → /admin/users | اسم المستخدم · الحالة · تاريخ الاضافة · تحرير | المستخدم · البريد · المجموعة · الحالة · كلمة مرور جديدة | extra البريد, المجموعة, كلمة مرور جديدة; missing تاريخ الاضافة |
| user/user_permission → /admin/user-groups | اسم مجموعات المدراء · تحرير | اسم المجموعة · المستخدمون · مسارات مسموحة · مسارات قابلة للتعديل · تحرير | extra المستخدمون and the two route counts |

### Additions kept, and why

- The small «إضافة» form on each screen. The old admin adds from a separate page; we have no such page, and
  a screen that cannot add a row is not usable.
- The group blocks under /admin/attributes and /admin/filters, inside collapsed sections. An attribute or a
  filter must belong to a group, and the old store edits groups on its own screen («أنواع المواصفات»).
- The detail content that used to sit in the list (a return's comment and its status form, an option's
  values, a banner's slides, a layout's routes and modules) now sits behind تحرير instead of being removed,
  because those edits have nowhere else to happen.

### Old nav addresses

The old navigation links to addresses our app did not have: attribute-groups, customer-approvals,
product-options, seo, stock-statuses, units, vendor-products. Each one now redirects to the screen that
holds it, so no entry in the old menu lands on a 404. vendor-products still needs its own screen with the
rest of the multi-vendor block.

## Editors behind تحرير — captured from the old admin (2026-12-14 03:29)

Each list's first row's edit link was opened in the old admin and its own labels read in order. These are the
fields the editors must carry, in this order, with these words.

| screen | editor labels, in order |
| --- | --- |
| قسيمة التخفيض | Store Name · اسم القسيمة · الرمز · النوع · الخصم · المبلغ الاجمالي · تسجيل دخول العميل (نعم/لا) · شحن مجاني · المنتجات · الأقسام · تاريخ البداية · تاريخ النهاية · عدد مرات الاستخدام للكوبون · عدد مرات الاستخدام للعميل · الحالة |
| الشركة | اسم الشركة · المتاجر · الصورة · ترتيب الفرز |
| حالة الطلبات | اسم حالة الطلب |
| البنرات | اسم البنر · الحالة |
| معلومات | عنوان المعلومات · الوصف · عنوان ميتا تاج · وصف ميتا تاج · كلمات ميتا تاج · المتاجر · عرض في الفوتر · الحالة · ترتيب الفرز |
| الأقسام | اسم القسم · الوصف · عنوان الميتا تاج · علامات الميتا تاج · كلمات الميتا تاج · القسم الأصلي · الفلاتر · المتاجر · صورة البنر للقسم · رابط المنتج · العرض في القائمة العلوية · عدد الأعمدة · ترتيب الفرز · الحالة |
| العملاء | مجموعة العميل · الاسم الأول · اسم العائلة · البريد الالكتروني · رقم الهاتف أو الجوال · كلمة المرور · تأكيد كلمة المرور · القائمة البريدية · الحالة · آمن · كن بائعًا (نعم/لا) · اسم المتجر · الشركة · الموقع الالكتروني · رمز التتبع · العمولة (%) · معرف الضريبة · طريقة الدفع (شيك · باي بال · تحويل بنكي) · اسم المدفوع لأمره · البريد الالكتروني في باي بال · اسم البنك · رقم فرع البنك · رمز سويفت |
| مواصفات المنتجات | اسم الوصف · نوع الوصف · ترتيب الفرز |
| خيارات | اسم الخيار · النوع · ترتيب الفرز |
| ملفات التنزيل | اسم متجر البائع · اسم ملف التنزيل · اسم الملف · اسم قناع للملف |
| التقييم | الكاتب · المنتج · النص · التصنيف (1–5) · تاريخ الاضافة · الحالة |
| المدراء | اسم المستخدم · مجموعة المدير · الاسم الاول · اسم العائلة · البريد الالكتروني · صورة · كلمة المرور · تأكيد كلمة المرور · الحالة |

### Where our editors already match

مواصفات المنتجات and خيارات: our تحرير carries اسم الوصف/نوع الوصف/ترتيب الفرز and اسم الخيار/النوع/ترتيب الفرز,
same words and same order.

### Closed since the capture

- المدراء: the editor now carries first name, last name, email and admin group, plus the password and status.
- ملفات التنزيل: old labels (اسم ملف التنزيل · اسم الملف · اسم قناع للملف) and the «اسم متجر البائع» line.
- التقييم: already carried all six (الكاتب · المنتج · النص · التصنيف · الحالة · تاريخ الاضافة); the date is shown read-only.
- قسيمة التخفيض: old labels, the Store Name line, and «عدد مرات الاستخدام للعميل» as a real field.
- معلومات: الوصف · عنوان ميتا تاج · وصف ميتا تاج · كلمات ميتا تاج · عرض في الفوتر · ترتيب الفرز · الحالة.
- الأقسام: الوصف · عنوان الميتا تاج · وصف ميتا تاج · كلمات ميتا تاج · عدد الأعمدة · العرض في القائمة العلوية · ترتيب الفرز · الحالة.
- العملاء: الاسم الأول · اسم العائلة · البريد الالكتروني · رقم الهاتف · مجموعة العميل · الحالة · كن بائعًا · اسم المتجر · العمولة (%).

### Still open

- قسيمة التخفيض: المنتجات and الأقسام restrictions, and «شحن مجاني» / «تسجيل دخول العميل» exist as flags but the product and category pickers do not.
- العملاء: الشركة · الموقع الالكتروني · رمز التتبع · معرف الضريبة · طرق الدفع (شيك/باي بال/تحويل) · اسم المدفوع لأمره · بريد باي بال · اسم البنك · رقم فرع البنك · رمز سويفت · صورة · القائمة البريدية · آمن.
- الأقسام: الفلاتر · المتاجر · صورة البنر للقسم · رابط المنتج.
- معلومات: المتاجر block.

### Where they did not match at capture time

- المدراء: ours edits the password and the status only. The old editor carries the username, the admin group,
  the first and last name, the email, an image and a confirmed password. The biggest gap of the set.
- ملفات التنزيل: ours has the Arabic and English names and the mask, but not «اسم متجر البائع» as a field, and
  the labels are «الاسم بالعربي/بالإنجليزي/اسم الملف اللي بيشوفه العميل».
- التقييم: ours edits the review text only; the old editor carries the author, the product, the rating and the date.
- العملاء: the old editor carries the whole seller block (كن بائعًا, اسم المتجر, الشركة, العمولة, طرق الدفع, بيانات
  البنك) because in this store a seller is a customer. Ours does not.
- قسيمة التخفيض: ours carries name, code, type, discount, dates, uses and status, but not Store Name, the minimum
  total, the logged-in flag, the free-shipping flag, or the product and category restrictions.
- معلومات and الأقسام: ours does not carry the meta fields (عنوان/وصف/كلمات ميتا تاج), the stores block, or
  «عرض في الفوتر» / «العرض في القائمة العلوية» / «عدد الأعمدة».

## Deliberately not built

Three screens the old admin has, and why this build does not carry them. This is a decision, not an omission.

| screen | why not |
| --- | --- |
| مثبت الموديولات (marketplace/installer) | It uploads and installs an OpenCart extension package (an .ocmod zip with its own XML). This store does not run on the OpenCart codebase, so an installed package would write modification rows that nothing reads. A working-looking upload that changes nothing is worse than its absence. |
| شراء الإضافات (marketplace/marketplace) | It is OpenCart's own extension store, listing packages for sale against the OpenCart marketplace account. It has no meaning for this store. |
| إرسال رسالة واتساب (extension/module/waclient/contact) | Sending needs a live WhatsApp gateway: the old store talks to one through the WA Client module, and this build has no gateway configured. The message history screen (الرسائل المرسلة) is built and reads what the old store sent; a send form without a gateway would accept a message and deliver nothing. |

What إرسال رسالة واتساب would need to be built honestly: a provider account and API credentials (the old
store's module stores its token in the store settings), a send call that records the provider's message id
and delivery state into oc_waclient_history, a retry path for failures, and a decision on who may send and
from which number. Until those exist, the history screen is the honest half of that feature.

## Stores screen (المتاجر) — closed

The old `extension/purpletree_multivendor/stores` screen carries these columns: a checkbox, اسم المتجر,
البريد الإلكتروني للمتجر, هاتف المتجر, عنوان المحل, البائع اسم, حالة المتجر, تاريخ الإضافة, عمل, with the
filter fields اسم المتجر and حالة المتجر (الكل · تمكين · معاق) and the two bulk buttons وافق and تعطيل.
The store name links to the store's editor and the seller name links to the customer's editor.

Our البائعون screen now matches: the same nine columns in the same order, the same two filter fields with
تمكين/معاق instead of منشور/مش منشور, the checkbox column, and وافق/تعطيل on the selection, which write
`store_status` on every selected store (`POST /api/admin/vendors/status`). The counts we used to show
(products, orders) moved off the list; they still show on the store's own page.

## Screens checked live and matching

المدفوعات المتكررة (الاسم · ترتيب الفرز · تحرير), طلبات المدفوعات المتكررة (رقم المدفوعات المتكررة · رقم الطلب ·
مرجع الدفع · اسم العميل · الحالة · تاريخ البداية), محرر اللغات (المتجر · اللغة · المسار · مفتاح الكود · القيمة ·
تحرير), تقرير الأخطاء (prints the log itself), and الاضافات (83 additions grouped by type with each module's
status). All four tables are empty in both databases, so the screens show their empty state.

## Seller list (البائع) — added

The old التجار المتعددين block has two lists that look alike and are not the same screen: البائع
(اسم البائع · البريد الإلكتروني · الحالة · اسم المتجر · تاريخ الإضافة · عمل) and المتاجر (the nine columns
above). Our build only had one of them, and the nav pointed البائعون at the vendor route while the page showed
shops. Now both exist: /admin/sellers is the seller list with the old columns, its name linking to the customer
editor and تحرير to the same place, and /admin/vendors stays the stores list with وافق/تعطيل. Both sit under the
same permission route, extension/purpletree_multivendor/vendor, so no new grant is needed.

The seller list is built from the shop rows (a seller is whoever has a shop) with the name, email and status
read from the customer behind it. `oc_ka_vendor` is empty in both databases, so it cannot be the source.
