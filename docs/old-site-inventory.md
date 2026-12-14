# Old store inventory — everything the old site has, and where we stand

Read on 2026-12-14 from the old store itself: its admin menu and every `index.php?route=` it links,
the extension registry at الاضافات (83 installed extensions in 12 groups), the seller panel's own rail
(read with a working seller login), and the storefront. Amr's question was whether anything exists
besides the seller panel, the admin dashboard and the storefront, and what is still missing.

The three buckets below are the answer. Everything the old site can do is in one of them.

## 1. Covered — the old screen exists in our build

Admin, grouped as the old menu groups it (old route → our route):

- **catalog:** category → `/admin/categories` · product → `/admin/products` · recurring → `/admin/recurring` ·
  filter → `/admin/filters` · attribute → `/admin/attributes` · attribute_group → `/admin/attribute-groups` ·
  option → `/admin/options` · manufacturer → `/admin/manufacturers` · download → `/admin/downloads` ·
  review → `/admin/reviews` · information → `/admin/pages`
- **marketplace:** extension → `/admin/extensions` · modification → `/admin/modifications` · event → `/admin/events`
- **design:** layout → `/admin/layouts` · banner → `/admin/banners` · translation → `/admin/translation` ·
  seo_url → `/admin/seo-urls`
- **sale:** order → `/admin/orders` · return → `/admin/returns` · recurring → `/admin/order-recurring` ·
  voucher → `/admin/vouchers` · voucher_theme → `/admin/voucher-themes`
- **customer:** customer → `/admin/customers` · customer_group → `/admin/customer-groups` ·
  customer_approval → `/admin/approvals` · custom_field → `/admin/custom-fields`
- **marketing:** coupon → `/admin/coupons` · marketing → `/admin/marketing` · contact → `/admin/messages`
- **localisation:** country · zone · geo_zone · currency · language · order_status · return_status ·
  return_reason · return_action · stock_status · length_class and weight_class → `/admin/units` ·
  tax_class and tax_rate → `/admin/taxes` · location · store → `/admin/store-settings`
- **tools and users:** log → `/admin/error-log` · api → `/admin/api-users` · user → `/admin/users` ·
  user_permission → `/admin/user-groups`
- **reports:** report → `/admin/reports` · abandoned_carts → `/admin/cart-history`
- **التجار المتعددين:** vendor → `/admin/sellers` · stores → `/admin/vendors` · sellerproducts →
  `/admin/seller-products` · sellerorders → `/admin/seller-orders` · sellerreviews → `/admin/seller-reviews` ·
  sellerenquiries → `/admin/seller-enquiries` · managesubscriptionplan → `/admin/seller-subscriptions`
- **WA Client:** carthistory → `/admin/cart-history` · history → `/admin/waclient-history`

Seller panel: dashboard, summary, store information, orders, payments, commissions, products, attributes,
attribute groups, options, downloads, shipping, enquiries, admin messages, reviews, blog, blog comments,
subscription plan, subscription invoices — all built. Coupons are built as of e3f4413.

## 2. Missing — real gaps, in the order I would close them

**Seller panel (the four Amr asked for)**

1. منتجات مرجعة (`product_returns`) — the seller's returns list with its six filters.
2. تحميل المنتج بالجملة (`bulkproductupload`) — export, template download and import.
3. قم بإزالة البائع (`sellerstore/removeseller`) — the seller closing their own shop.

**التجار المتعددين, admin side**

4. العمولات (`sellercommission`) — commission per seller, which the admin reconciles against.
5. فواتير العمولات (`commissioninvoice`) — the invoices generated from those commissions.
6. عمولة الأقسام (`categoriescommission`) — per-category commission rates.
7. خطط الاشتراك (`subscriptionplan`) — the plan list and its editor.
8. حالات فواتير الخطط (`planinvoicestatus`) and الفواتير المعلقة (`subscriptionplan_pendinginvoice`).
9. مناطق البائع (`geozone`) — the seller's own shipping zones.
10. رسائل العملاء (`sellercontacts`) — what customers sent to sellers, from the admin side.
11. المدونة (`sellerblogpost`) and تعليقات المدونة (`sellerblogcomment`) — moderating what sellers publish.
12. الحقول المخصصة للبائع (`sellercustomfield`) — extra registration fields.
13. بريد البائع (`selleremail`) — mailing the sellers.
14. مناطق البائع الإدارية (`sellerarea`) — the regions a seller may serve.
15. تحميل المنتج بالجملة (admin copy) — the same importer, run by the admin.

**Reports**

16. الإحصائيات (`reports/statistics`) — sales, orders and customers over time.
17. المتواجدون الآن (`reports/online`) — who is on the store right now.

## 3. Not needed — and why

| old screen | why we do not build it |
| --- | --- |
| مثبت الموديولات (`marketplace/installer`) | It installs OpenCart `.ocmod` packages. This store is not OpenCart; an installed package would write rows nothing reads. |
| شراء الإضافات (`marketplace/marketplace`) | OpenCart's own extension shop. It has no meaning here. |
| تحديث قاعدة البيانات (`purpletree/upgradedatabase`) | A one-off PurpleTree schema upgrade tool. The copy is already at its final shape. |
| النسخ الاحتياطي (`tool/backup`) | Hostinger takes the backups, and the new database has its own dumps. A screen that writes a SQL file into the web root is a liability, not a feature. |
| تحميل ملف (`tool/upload`) | A helper that drops a file into a directory so the extension installer can find it. Nothing to upload into. |
| القالب (`design/theme`) | It edits the Journal3 theme's settings, which live in the theme's own code. The new storefront is code, not a theme with a settings screen. |
| إرسال رسالة واتساب (`waclient/contact`) | Needs a live WhatsApp gateway. The history screen is built and honest; a send form without a gateway would accept messages and deliver nothing. |
| إعدادات WA Client (`waclient` settings) | Same gateway. Its keys are mapped in `docs/settings-to-env.md` for whenever one exists. |
| Journal theme's 13 sub-screens and the Google ads module | Theme-side and campaign-side, not store data. |

## Storefront

Not started. Everything above is the dashboard and the seller panel; the customer-facing store is a
separate body of work and the largest remaining piece.
