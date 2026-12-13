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
