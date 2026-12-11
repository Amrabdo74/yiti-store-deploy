# وظائف المتجر القديم — جرد من الواجهة العامة

آخر تحديث: 2026-12-11. المصدر: جولة كزائر على `https://yitistore.com` (بدون تسجيل دخول، بسلة فيها منتج واحد).
كل صف مكتوب جنبه الدليل اللي اتأكدنا منه. عمود "منين في الداتا" **متوقع** لحد ما مفاتيح `oc_setting` توصل، ومش بيتحسب دليل.

## 1) اللي شغال فعلاً وشافه الزائر

| الوظيفة | مفعّلة؟ | الدليل | منين في الداتا (متوقع) | أولوية |
| --- | --- | --- | --- | --- |
| دفع إلكتروني — **Thawani** | ✅ | صفحة `/checkout/checkout`: `input[name=payment_method]` قيمته الوحيدة `thawani`، وعنوان الصفحة بقى "Thawani" (من إضافة الدفع) | `oc_extension` type=payment code=thawani status=1 + `payment_thawani_*` | P0 |
| دفع عند الاستلام / تحويل بنكي / بطاقة مباشرة | ❌ | مفيش أي payment_method تانية في الصفحة | `oc_extension` type=payment الباقي status=0 | P0 (قرار: نضيفها؟) |
| شحن — طريقة واحدة "Shipped by Yiti" بـ2.000 ر.ع. | ✅ | `/checkout`: `shipping_method` = `flat.flat`، "Shipped by Yiti - 2.000 OMR" | `shipping_flat_*` + `oc_extension` type=shipping code=flat | P0 |
| تقدير الشحن والضرائب بالكود البريدي في السلة | ✅ | `/checkout/cart`: بلوك "ESTIMATE SHIPPING & TAXES" فيه `country_id` + `zone_id` + `postcode` | `total_shipping_*` + geo zone | P1 |
| كوبون خصم | ✅ | السلة والـcheckout: "USE COUPON CODE" + `input[name=coupon]` | `total_coupon_status` + `oc_coupon` | P0 |
| Gift certificate (ڤوتشر) | ✅ | السلة: "USE GIFT CERTIFICATE" + `input[name=voucher]` | `total_voucher_status` + `oc_voucher` | P1 |
| نقاط مكافآت (Reward points) | ❓ غير مؤكد | عنوان بلوك الـcheckout "COUPON / VOUCHER / REWARD" بس مفيش نقاط ظاهرة على المنتج | `total_reward_status` + `oc_customer_reward` | P2 |
| **تسجيل دخول بـOTP على واتساب** | ✅ | `/account/login`: زر "LOGIN BY WHATSAPP" + حقول `telephone` / `verify` / `otp` + "Re-send verification OTP code" | إضافة مخصصة (اسم المفتاح لازم يتقرأ من `oc_setting`/`oc_extension`) | **P0** |
| رقم واتساب كحقل في بيانات العميل | ✅ | `/checkout`: حقل "WhatsApp number"؛ `/account/register`: "Telephone" | حقل مخصص في `oc_custom_field` | P0 |
| تواصل واتساب من الموقع | ✅ | لينكين: `wa.me/+96877174705` و `wa.me/+96878048002` | `module_whatsapp_*` (أو إعداد ثيم) | P1 |
| Multi-vendor (Purpletree) | ✅ | قائمة "SHOW STORES"، صفحة `/purpletree_multivendor/sellers`، "SELLER LOGIN"، صفحات متاجر: BUNA.OM، PURE STORE، SSSXXS، Z STORE، نقطه الانطلاق (`sellerstore/storeview&seller_store_id=...`) | جداول `oc_purpletree_*` + `module_purpletree_multivendor_*` | P1 |
| بيع في يتي + خطط اشتراك للبايعين | ✅ | بلوج: "Create your own store and start selling immediately" و"Subscription Plans - Yiti" | `purpletree` subscription settings | P2 |
| مجموعات العملاء | ✅ | التسجيل والـcheckout: Default / **shopkeepers** / Affiliate shopping | `oc_customer_group` | P1 |
| Affiliate | ❓ غير مؤكد | موجود كمجموعة عملاء بس، مفيش صفحة affiliate ظاهرة | `module_affiliate_status` | P2 |
| تسجيل حساب + دخول + نسيت كلمة السر | ✅ | `/account/register` (فيه Captcha)، `/account/login` (Forgotten Password) | `customer_*` | P0 |
| Captcha على التسجيل | ✅ | حقل `captcha` في `/account/register` | `config_captcha` | P1 |
| Checkout للزائر (Guest) + Login/Register | ✅ | `/checkout`: تبويبات Login / Register / Guest + "QUICK CHECKOUT" | `config_guest_checkout` | P0 |
| قائمة رغبات (Wishlist) + مقارنة (Compare) | ✅ | الهيدر: "Wishlist 0" و"Compare 0"؛ صفحة المنتج: "ADD TO WISH LIST" و"COMPARE THIS PRODUCT" | `module_wishlist` + `oc_customer_wishlist` + `oc_product_compare` | P1 |
| سجل الطلبات + بيانات الحساب | ✅ | فوتر: "My Acconut" و"Order History" | `account_*` | P0 |
| بحث + فلاتر | ✅ | `/product/search&search=coffee`: `category_id` (210 خيار)، فلاتر خصائص (checkboxes `a34`, `a101`...)، ترتيب، عدد النتائج 26 | `module_filter_*` | P1 |
| صفحة العروض (Special Offers) | ✅ | `/product/special` — 26 منتج، لينك "SAVE 30%" في المنيو | `oc_product_special` | P1 |
| خصومات بنسبة على الكروت | ✅ | كروت المنتجات: "-15 %"، "-83 %" ... | `oc_product_special` / `oc_product_discount` | P0 |
| حالة المخزون على المنتج | ✅ | صفحة المنتج: "STOCK: In Stock"؛ كروت: "OUT OF STOCK" | `config_stock_display` / `config_stock_checkout` | P1 |
| تابات المنتج | ✅ | DESCRIPTION / REVIEWS / SAME CATEGORY | `module_*` (Journal3 product tabs) | P2 |
| مراجعات المنتجات | ✅ | تاب REVIEWS في صفحة المنتج | `oc_review` + `config_review_status` | P2 |
| مدونة (Journal3 Blog) | ✅ | منيو "BLOG" + مقالات بتاريخ 12 Jul / 30 Apr | جداول `oc_journal3_blog_*` | P2 |
| نشرة بريدية (Newsletter) | ✅ | فوتر "NEWSLETTER ... SEND"؛ خيار Subscribe في التسجيل والـcheckout | `module_newsletter_*` | P1 |
| مبدّل لغة (EN/AR) ومبدّل عملة (OMR) | ✅ | الهيدر: "ENGLISH" و"OMR OMAN" | `oc_language` / `oc_currency` | P0 |
| Dark mode | ✅ | `dark-mode-toggle` في الهيدر | إعداد ثيم Journal3 | P2 |
| بيانات المتجر في الفوتر | ✅ | Mabela Industrial, Street No. 3 · "Al Sarooj promoter of trade (1280009)" · سوشيال: X, TikTok, Instagram | `config_*` + `setting` | P0 |
| صفحات المعلومات | ✅ | About Us / Delivery / Privacy Policy / Terms & Conditions / Contact / Returns / Site Map / Brands | `oc_information` | P1 |

## 2) لسه محتاج قراءة من `oc_setting` / `oc_extension` / `oc_module`

الحاجات دي مش بتظهر للزائر، ومش هنتخمّنها:

| الحاجة | المفاتيح المتوقعة |
| --- | --- |
| مزوّد الـOTP على واتساب (اسم الإضافة، الـAPI، القوالب) | `oc_extension` type=module (كود فيه whatsapp/otp) + `*_whatsapp_*` |
| أي مزوّد SMS | `*_sms_*` / `module_sms_*` |
| بوابات دفع متوقفة أو مضافة | `oc_extension` type=payment + `payment_*_status` |
| إعدادات المخزون (إظهار الكمية، منع الطلب عند النفاد، خصم المخزون) | `config_stock_*` |
| الضرائب ومناطق geo zone للشحن | `config_tax_*`, `oc_geo_zone`, `oc_tax_rate` |
| الكوبونات الفعلية وعددها وشروطها | `oc_coupon` |
| عمولات البايعين وإعدادات اشتراك Purpletree | `oc_purpletree_*` + `module_purpletree_multivendor_*` |
| موديولات Journal3 المفعّلة (سلايدرات، تابات، بانرات) | `oc_journal3_module` |
| Reward points / Affiliate / Return / Reviews switches | `total_reward_status`, `module_affiliate_status`, `config_return_*`, `config_review_*` |
| التقارير (admin side) | مش في الواجهة العامة؛ بتتحدد من `oc_user_group` + `oc_extension` type=analytics |

## 3) أولويات التنفيذ المقترحة

- **P0 (مسار الفلوس والدخول):** Thawani، الشحن flat، الكوبون، الـOTP login على واتساب، Guest checkout، مجموعات العملاء، الخصومات، سجل الطلبات، بيانات المتجر.
- **P1 (تجربة الشراء):** تقدير الشحن، الڤوتشر، Wishlist/Compare، البحث والفلاتر، صفحة العروض، النشرة، الـCaptcha، صفحات المعلومات، التواصل بواتساب، Multi-vendor الأساسي.
- **P2 (إضافات):** المراجعات، تابات المنتج، المدونة، Affiliate، خطط اشتراك البايعين، Dark mode، Reward points.

> ملاحظة أمانة: الجدول ده مبني على اللي ظاهر للزائر بس. أي بند مكتوب ❓ محتاج تأكيد من الداتابيز قبل ما يتحسب في خطة التغطية.

---

# 2) جرد الصفحات والشكل — من متصفح حقيقي (2026-12-11، 04:35–04:37 UTC)

المصدر: جولة كاملة على `yitistore.com` بمتصفح فعلي (سطح مكتب 1280×720)، سلة فيها منتج واحد (34.000 ر.ع).
كل بند هنا **مشاهَد**، ومعه الشكل اللي المفروض يتنقل في `apps/web`.

## 2.1 الهيدر (في كل صفحة)

| العنصر | التفاصيل |
| --- | --- |
| الشريط العلوي | خلفية سوداء (تقريبًا `#0d0d0d`): اللوجو يسار، مربع بحث في الوسط بزر بحث، ثم: `SELLER LOGIN` · `ENGLISH` (قائمة) · `OMR OMAN` (قائمة) · `ACCOUNT` · أيقونة سلة + عدّاد |
| الشريط الثاني | `HOME` · `SHOW STORES` (شارة NEW) · `BLOG` · `SAVE 30%` · `بيع في يتي` (شارة NEW) |
| مبدّلات | اللغة والعملة **فورمات** (`form[action*=language]`, `form[action*=currency]`) — قوائم منسدلة، مش لينكات |
| إضافات | زر `Dark mode` وزر `Menu` (موبايل) |

## 2.2 الرئيسية

1. **هيرو ٣ أعمدة**: يسار سلايدر صور بأسهم؛ الوسط بلوك كبير `SPECIAL OFFERS — Al Ameen Masar at Yiti` + زرّان (`High Quality & Elegant Traditional Designs`، `Luxury Collections from Omani Sources`) + `ORDER NOW`؛ يمين بانرين (`up to 30% OFF`، `Cooking basics — EXTRA Discount 5%`).
2. **شبكة الأقسام**: ٢٤ بلاطة بصورة دائرية + اسم: 24hour offers، Home Projects، SALE، kids، Women's Fashion، men's fashion، Electronics، Coffee machines، Televisions and Devices، Home & Garden، Kitchen، Painting And Decoration، Health and Beauty، perfume، Stationery، office، Sports & Fitness، Books، CAMPING، Pets، rose، gamer، car accessories، foodstuffs.
3. **صفوف منتجات (كاروسيل بأسهم)**: `SPECIALLY SELECTED FOR YOU` (تاب `OFFERS & DISCOUNTS`)، `COFFEE MACHINES`، `NEW`.
4. **كارت المنتج**: صورة + شارة خصم حمراء (`-15 %`) + علامة مائية للوجو + عنوان سطرين مقطوع + السعر الجديد + السعر القديم مشطوب + زر `ADD TO CART`؛ وشارة قطرية `OUT OF STOCK` لو نافد.
5. `LATEST NEWS` (مقالات المدونة) ثم `What people say about us:` (كاروسيل شهادات بأسماء: abdula، imran، osman) ثم الفوتر.

## 2.3 الفوتر

- أيقونات سوشيال: Facebook، X، Instagram، TikTok، YouTube، Snapchat، WhatsApp، LinkedIn.
- `ABOUT`: About Us · Delivery · Privacy Policy · Terms & Conditions · My Acconut · Order History · Exchange & Return.
- `CUSTOMER SERVICE`: Contact · Returns · Site Map · Brands · Al Sarooj promoter of trade (1280009).
- `NEWSLETTER`: بريد + زر `SEND` + مربع `I have read and agree to the Privacy Policy`.
- العنوان `Mabela Industrial, Street No. 3` + اللوجو + أيقونات الدفع + `Copyright © 2023, Your Store, All Rights Reserved` + زر الرجوع لفوق.

## 2.4 صفحة القسم (`route=product/category&path=…`)

- عنوان في الوسط بخط سفلي.
- شريط جانبي أيسر `SIDE PRODUCTS MODULE`: كروت مصغّرة (صورة، اسم، سعر، سعر قديم، أيقونة سلة).
- بلاطات الأقسام الفرعية بصور دائرية (مثال قسم 347: Coffee accessories، Espresso، Kitchenware، Nescafe، Turkish، V60).
- شريط أدوات: تبديل شبكة/قائمة، أيقونة مقارنة، `Sort By` (Default، Name A-Z، Name Z-A، Price ↑، Price ↓، Rating ↑، Rating ↓، Model A-Z، Model Z-A)، `Show` (12/25/50/75/100).
- شبكة منتجات ٤ في الصف + ترقيم (`1 2 3 4 > >|`).
- شريط جانبي أيمن `SIDE PRODUCTS` (كاروسيل بنقاط).

## 2.5 البحث / العروض / كل المنتجات

- شريط فلاتر أيسر `FILTER` + زر `Clear`: `PRICE` (سلايدر 0–990 ر.ع + خانتان)، `AVAILABILITY` (In Stock / Out of Stock)، `SUBCATEGORIES` (بصور)، `BRANDS`، وفلاتر خصائص مجمّعة (`المواصفات > طول المنتج` … `OCCASION`).
- `SEARCH CRITERIA`: نص البحث، قائمة الأقسام، `Search in subcategories`، `Search in product descriptions`، زر `SEARCH`.
- `PRODUCTS MEETING THE SEARCH CRITERIA` + نفس أدوات الترتيب/العدد + كروت بإجراءات سريعة: `ADD TO CART`، `Add to Wish List`، `Compare this Product`، `Buy Now`، `Back`.

## 2.6 صفحة المنتج

- عنوان كبير (UPPERCASE) في الوسط.
- يسار: صورة رئيسية + شارات خصم + مصغّرات (٤).
- يمين: السعر القديم مشطوب بالأحمر، السعر الحالي كبير، `STOCK: In Stock`، تقييم نجوم + `Based on 0 reviews - Write a review`، خانة كمية بأزرار، `ADD TO CART` (أصفر)، `BUY NOW` (برتقالي)، `BACK` (أخضر)، `ADD TO WISH LIST`، `COMPARE THIS PRODUCT`، زر مشاركة.
- تابات: `DESCRIPTION` / `REVIEWS` / `SAME CATEGORY`.
- أعمدة جانبية: بانرات ترويجية + `SIDE PRODUCTS`، وأسفل الصفحة كاروسيل `SIDE PRODUCTS`.

## 2.7 السلة

- جدول: صورة، اسم المنتج، الكمية (تحديث/حذف)، الإجمالي.
- يمين `WHAT WOULD YOU LIKE TO DO NEXT?` بأكورديونات: `USE COUPON CODE`، `ESTIMATE SHIPPING & TAXES` (country_id، zone_id، postcode، زر الحساب)، `USE GIFT CERTIFICATE`.
- `Sub-Total` و`Total`، وزرَّي `CONTINUE SHOPPING` و`CHECKOUT`.

## 2.8 الدفع (`route=checkout/checkout`) — «QUICK CHECKOUT»

| البلوك | المحتوى |
| --- | --- |
| LOGIN OR REGISTER | ثلاثة اختيارات: Login / **Register** (افتراضي) / Guest |
| SHIPPING METHOD | `Shipped by Yiti - 2.000 OMR` (الوحيد) |
| PAYMENT METHOD | `thawani` (الوحيد) + أيقونات بطاقات |
| COUPON / VOUCHER / REWARD | كوبون + Gift certificate + (Reward) |
| YOUR PERSONAL DETAILS | Customer Group (Default / shopkeepers / Affiliate shopping)، First، Last، E-Mail، **WhatsApp number + زر VERIFY (OTP)**، Password، Confirm |
| BILLING ADDRESS | Address 1/2، City، Post Code، Country (عمان + الخليج + مصر…)، Region/State (Muscat، Dhofar…)، «عناوين التوصيل والفاتورة واحدة» |
| SHOPPING CART | جدول المنتجات + الإجمالي |
| التأكيد | `CONFIRM ORDER` ثم `Pay now` (Thawani) |

## 2.9 تسجيل الدخول والتسجيل

- **Login**: `NEW CUSTOMER` (زر CONTINUE للتسجيل) / `RETURNING CUSTOMER` (E-Mail، Password، Forgotten Password، `LOGIN`، `LOGIN BY WHATSAPP`)، وعمود أيمن بمقال مدونة.
- **Register**: `YOUR PERSONAL DETAILS` (مجموعة العميل + الاسم + البريد + Telephone)، `YOUR PASSWORD`، `NEWSLETTER`، `CAPTCHA`، مربع الموافقة، `CONTINUE`.

## 2.10 صفحات عامة (إنجليزي)

| الصفحة | المسار | ملاحظة |
| --- | --- | --- |
| About Us | `information/information&information_id=4` | ~978 حرف |
| Delivery Information | `information_id=6` | ~977 |
| Terms & Conditions | `information_id=5` | ~3009 (اسم الشركة MRWJ ALSARWJ LLTJART، رخصة 1280009) |
| Exchange & Return | `information_id=9` | ~1310 |
| Privacy Policy | `information_id=3` | صفحة موافقة |
| Contact Us | `information/contact` | «Our Location» + فورم |
| Site Map | `information/sitemap` | شجرة الأقسام + الصفحات |
| Brands | `product/manufacturer` | فهرس A-Z للماركات |
| Sellers | `purpletree_multivendor/sellers` | ٥ بايعين: BUNA.OM، PURE STORE، SSSXXS، Z STORE، نقطه الانطلاق (٥ في الصفحة) |
| Blog | `journal3/blog` | مقالات + RSS + عدّادات مشاهدات/تعليقات |
| Product Returns | `account/return/add` | **مفتوح للزائر**: ORDER INFORMATION + PRODUCT INFORMATION + CAPTCHA |

## 2.11 الحدود: اللي محتاج تسجيل دخول

كل دول بيرجّعوا صفحة `ACCOUNT LOGIN` للزائر:
`account/account` (لوحة الحساب)، `account/order` (سجل الطلبات)، `account/wishlist`، `account/address`، `account/edit`، `account/password`، `account/return` (قائمة المرتجعات)، `account/transaction`، `account/download`، `account/reward`، `account/newsletter`، `account/logout`.
**المقارنة (Compare)** تعمل بالجلسة بدون حساب؛ **Wishlist** تحتاج حساب.
`SELLER LOGIN` بوابة منفصلة للبائعين (Purpletree).
