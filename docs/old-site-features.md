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
