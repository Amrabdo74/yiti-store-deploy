# من إعدادات المتجر إلى متغيّرات البيئة

هذا الملف يربط كل متغيّر بيئة يقرأه الكود بالمفتاح الذي يعيش في `oc_setting`، حتى
تُنسخ القيم من قاعدة البيانات مباشرة إلى بيئة المشروع الجديد بلا أن تمرّ في محادثة.

**القيم السرّية لا تُطبع ولا تُكتب في هذا الملف ولا في أي تقرير.** من ينفّذ الخطوات
يقرأ القيم من القاعدة على السيرفر ويضعها في لوحة الاستضافة مباشرة.

## 1) ما يقرأه الكود فعلًا

| متغيّر البيئة | مصدره | سرّي؟ | ملاحظات |
| --- | --- | --- | --- |
| `DATABASE_URL` | إعداد الاستضافة | نعم | اتصال قاعدة المتجر. |
| `API_URL` | إعداد الاستضافة | لا | عنوان الـAPI الذي يستدعيه الويب. |
| `API_INTERNAL_URL` | إعداد الاستضافة | لا | يستخدم عند وجود شبكة داخلية. |
| `PUBLIC_SITE_URL` | إعداد الاستضافة | لا | يُبنى منه رابط عودة Thawani. |
| `CORS_ORIGIN` | إعداد الاستضافة | لا | أصل الواجهة المسموح. |
| `AUTH_SECRET` | **ليس من القاعدة** | نعم | سرّ توقيع الجلسات وأكواد الواتساب. يُولَّد للمشروع الجديد (32 بايت عشوائية). |
| `ENABLE_DB_WRITES` | إعداد الاستضافة | لا | `false` الآن. |
| `ORDER_CANCEL_STATUS_ID` | `oc_order_status` (الحالة التي تعني إلغاء) | لا | معرّف رقمي. |
| `THAWANI_ENABLED` | قرار المستخدم | لا | **يبقى `false`** حتى يقرر الاختبار. |
| `THAWANI_LINES` | قرار | لا | `products` (افتراضي) أو `total`. |
| `WHATSAPP_OTP_ENABLED` | قرار المستخدم | لا | **يبقى `false`**. |
| `WHATSAPP_OTP_URL` | واجهة مزوّد واتساب | لا | يُملأ عند معرفة عقد waclient. |
| `WHATSAPP_OTP_TOKEN` | حساب المزوّد | نعم | يُقرأ من القاعدة ولا يُطبع. |
| `NEXT_PUBLIC_CURRENCY_CODE` | `oc_setting` أو ثابت | لا | `OMR`. |
| `NEXT_PUBLIC_CURRENCY_LABEL` | `oc_setting` | لا | «ر.ع.» — غير مضبوط يعني العربية افتراضيًا. |
| `NEXT_PUBLIC_CURRENCY_DECIMALS` | — | لا | 3 للريال العماني. |
| `NEXT_PUBLIC_IMAGE_BASE_URL` | — | لا | عنوان صور المنتجات (حاليًا دومين القديم). |

## 2) مفاتيح `oc_setting` المطلوبة

### الدفع — Thawani (`code = 'payment_thawani'`)
| المفتاح | يقابل |
| --- | --- |
| `payment_thawani_status` | تشغيل الوسيلة (1/0) |
| `payment_thawani_test` | `uat` أو `live` |
| `payment_thawani_secret_key` | `thawani-api-key` — **سرّي** |
| `payment_thawani_publishable_key` | مفتاح الصفحة العام |
| `payment_thawani_order_status_id` | حالة الطلب بعد الدفع (تُستخدم في الكود) |
| `payment_thawani_total` | حد أدنى للطلب |
| `payment_thawani_geo_zone_id` | نطاق جغرافي |
| `payment_thawani_sort_order` | ترتيب العرض |

### واتساب — waclient (`code = 'module_waclient'`)
| المفتاح | معناه |
| --- | --- |
| `module_waclient_status` | تشغيل الموديول |
| `module_waclient_username` | حساب الخدمة — **سرّي** |
| `module_waclient_password` | كلمة مرور الخدمة — **سرّي** |
| `module_waclient_loginotp` | تفعيل دخول OTP |
| `module_waclient_otpmsg` | نص رسالة الرمز |
| `module_waclient_resendtime` | مدة إعادة الإرسال |
| `module_waclient_otpverifystatus` | إلزام التحقق |
| `module_waclient_loginbtnstatus` | إظهار زر الواتساب |
| `module_waclient_only_countries` / `_preferred_countries` | تقييد الدول |
| `module_waclient_admin_phone_number` | رقم إشعارات الإدارة |
| رسائل أخرى | `_add_customer_message`, `_add_address_message`, `_edit_address_message`, `_delete_address_message`, `_admin_neworder_message`, `_admin_add_customer_message`, `_add_return_customer_message`, `_add_return_admin_message`, `_abandoned_cart_message` |

### الشحن — Flat (`code = 'shipping_flat'`)
| المفتاح | يقابل |
| --- | --- |
| `shipping_flat_status` | تشغيل الشحن |
| `shipping_flat_cost` | 2.000 ر.ع. (يُقرأ في الكود) |
| `shipping_flat_geo_zone_id` | نطاق |
| `shipping_flat_tax_class_id` | ضريبة |
| `shipping_flat_title*` | عنوان الطريقة (إن وُجد) |

## 3) كيف تُقرأ القيم بلا تسريبها

1. على السيرفر الذي يملك اتصال القاعدة:

```bash
DATABASE_URL='...' node scripts/settings-report.mjs
```

2. السكربت يطبع **أسماء المفاتيح فقط** مع «مضبوط/غير مضبوط» وأطوال القيم السرّية،
   والقيم غير السرّية كما هي (مثل `shipping_flat_cost` و`payment_thawani_test`).
3. تُنسخ القيم السرّية من لوحة الاستضافة إلى بيئة المشروع الجديد يدويًا، ولا تُرسل
   في محادثة ولا تُكتب في ملف داخل المستودع.
4. `AUTH_SECRET` يُولَّد جديدًا للمشروع الجديد ولا يُنسخ من القديم.

## 4) الفلاجات تبقى مقفولة

`THAWANI_ENABLED=false` و`WHATSAPP_OTP_ENABLED=false` حتى يقرر المستخدم بدء
الاختبار. عند التفعيل: Thawani على `uat` أولًا، والواتساب على رقم اختبار.
