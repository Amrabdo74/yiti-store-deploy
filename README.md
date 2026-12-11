# yiti-store

نسخة جديدة من متجر **يتي** (yitistore.com) مبنية من الأول على Next.js.

المتجر القديم شغال على OpenCart 3 + ثيم Journal3 + Multi-Vendor، وفيه 3,963 منتج و330 قسم و3,103 عميل و3,636 طلب. القديم بيفضل شغال زي ما هو، والجديد ليه داتابيز منفصلة، والبيانات هتتنقل بعدين.

**الحالة الحالية:** هيكل المشروع فقط (skeleton). مفيش صفحات متجر حقيقية ولا موديلز داتابيز لسه.


### مفاتيح البيئة الحسّاسة

| المتغير | الوظيفة | الافتراضي |
| --- | --- | --- |
| `DATABASE_URL` | اتصال الداتابيز (قراءة) | مطلوب |
| `AUTH_SECRET` | توقيع كوكي جلسة العميل | فاضي = تسجيل الدخول مقفول |
| `ENABLE_DB_WRITES` | السماح بالكتابة (إنشاء حساب / تسجيل طلب) | `false` |

كل الكتابة على الداتابيز (حساب جديد، طلب جديد) واقفة على `ENABLE_DB_WRITES=true`،
والقراءة شغالة عادي من غيرها. الجلسة كوكي موقّع، مفيش جدول sessions بيتكتب فيه.


## الستاك

| الحاجة | الإصدار |
| --- | --- |
| Next.js (App Router) | 16.5.1 |
| React | 19.3.1 |
| TypeScript | 5.x |
| Tailwind CSS | 4.3.3 |
| Prisma | 6.19.3 (MySQL / MariaDB) |
| ESLint | 10 + eslint-config-next |

العملة OMR، واللغة الأساسية عربي مع اتجاه RTL، والإنجليزي هيضاف بعدين.

## التشغيل محليًا

محتاج Node.js 20.9 أو أحدث.

```bash
npm install
cp .env.example .env      # واملا قيمة DATABASE_URL
npm run dev
```

بعد كده افتح http://localhost:3000.

أوامر مفيدة:

```bash
npm run build       # build للإنتاج (لازم يمر قبل أي push)
npm run lint        # فحص ESLint
npm run db:generate # توليد Prisma Client من schema.prisma
npm run db:pull     # سحب الـschema من داتابيز موجودة
```

## المتغيرات البيئية

كل المتغيرات في `.env.example` — انسخها على `.env` ومتcommitsh `.env` أبدًا.

- `DATABASE_URL` — داتابيز المتجر الجديد (MySQL/MariaDB).
- `SHADOW_DATABASE_URL` — داتابيز فاضية اختيارية بيستخدمها Prisma في الـmigrations.
- `NEXT_PUBLIC_SITE_URL` — رابط الموقع، بيستخدم في اللينكات المطلقة والـmetadata.

## قاعدة البيانات

الـschema مقسّم على ملفات حسب الدومين في `prisma/schema/` (multi-file schema)، وPrisma بيقراهم كلهم كـschema واحد:

| الملف | فيه إيه | عدد الموديلز |
| --- | --- | --- |
| `base.prisma` | generator + datasource + ملاحظات الـschema | — |
| `catalog.prisma` | منتجات، أوصاف، صور، خصائص، أوبشنز، فلاتر، أقسام، ماركات، تنزيلات، مخزون، ضرائب | 47 |
| `orders.prisma` | طلبات، عناصر، إجماليات، حالات، سجل، مرتجعات، ڤوتشرز، سلة، شركات شحن | 20 |
| `customers.prisma` | عملاء، مجموعات، عناوين، مراجعات، حقول مخصصة | 18 |
| `vendors.prisma` | كل جداول purpletree وka | 56 |
| `cms.prisma` | Journal3، صفحات المعلومات، بانرات، layouts، موديولز، ترجمات، SEO | 38 |
| `marketing.prisma` | كوبونات، affiliate، نقاط، رصيد، إحصائيات، Google Shopping/Base | 16 |
| `system.prisma` | المتجر، اللغات، العملات، الإعدادات، الجلسات، المستخدمين، geo، الإضافات، API | 24 |

الإجمالي **219 موديل** و**147 علاقة** — كل جداول داتابيز OpenCart القديمة (MariaDB 12.3.4، هيكل بس من غير بيانات). أسماء الجداول زي ما هي في MySQL عن طريق `@@map`، وأسماء الحقول هي أسماء الأعمدة نفسها.

- **العلاقات:** على الجداول الأساسية وجداول الـvendor. الداتابيز القديمة فيها 9 مفاتيح خارجية بس (كلها في جداول purpletree)، فمعظم العلاقات مستنتجة من أسماء الأعمدة `*_id` وليست مفروضة على مستوى الداتابيز.
- **جداول بدون مفتاح:** 3 جداول مالهاش primary key ولا unique key، معلّم عليها `@@ignore` (Journal3BlogCategoryToStore، Journal3BlogPostToStore، PurpletreeVendorBlogPostDescription).
- **ENUM:** أعمدة ENUM اتحولت لـ`String` لأن قيم Prisma ما بتقبلش مسافات في القيم؛ القيم الأصلية مكتوبة في تعليق `///` فوق كل حقل.
- **الصفر يعني "مفيش":** OpenCart بيستخدم `0` بدل NULL في أعمدة زي `customer_id` (طلب من غير حساب)، و`parent_id` (قسم رئيسي)، و`manufacturer_id`. الصفوف دي مالهاش سجل أب، فلازم تتفلتر قبل ما تعتمد على `include`.
- **`seller_id` في جداول purpletree** بيشاور على `oc_customer.customer_id` (البايع في Purpletree هو عميل)، بس مش unique هناك، فاتحفظ كعمود عادي + علاقة على `Customer`.

### أوامر قاعدة البيانات

الـschema بقى مجلد، فكل أوامر Prisma بتحتاج `--schema prisma/schema` — والسكربتات في `package.json` جاهزة بكده:

```bash
npm run db:generate   # prisma generate
npm run db:validate   # prisma validate
npm run db:format     # prisma format
npm run db:pull       # prisma db pull (سحب schema من داتابيز موجودة)
```

### إزاي الـschema اتولد

الملف الخام لهيكل الداتابيز **مش محفوظ في الريبو** (الريبو عام، وأي dump أو نسخة داتا ممنوعة فيه؛ راجع `prisma/_generator/README.md`). السكربتات محفوظة كسجل للطريقة، وتشغيلها يحتاج نسخة محلية من ملف الهيكل خارج git:

```bash
python3 prisma/_generator/parse_sql.py /path/outside/git/structure.sql /tmp/parsed.json
python3 prisma/_generator/gen_prisma.py /path/outside/git/structure.sql /tmp/schema.prisma
python3 prisma/_generator/split_schema.py /tmp/schema.prisma prisma/schema
npm run db:format && npm run db:validate
```

بعد ما الداتابيز الجديدة تبقى موجودة، المفروض نتحقق من الفرق بين الـschema ده والداتابيز الحقيقية بـ`npm run db:pull` على برانش منفصل، ونراجع اللي يطلع قبل أي migration.

## هيكل المجلدات

```
app/
  layout.tsx          الـroot layout: <html lang="ar" dir="rtl">
  globals.css         Tailwind + توكنز الألوان والخطوط
  (store)/            كل صفحات المتجر جوه route group واحد
    layout.tsx        الهيدر والفوتر وشل الصفحة
    page.tsx          صفحة مؤقتة لحد ما الصفحات الحقيقية تتبني
components/
  ui/                 مكوّنات أساسية مشتركة (Button …)
  store/              مكوّنات خاصة بالمتجر (منتجات، سلة …)
lib/                  إعدادات الموقع ودوال مساعدة
prisma/
  schema/             الـschema مقسّم: base, catalog, orders, customers,
                      vendors, cms, marketing, system (219 model)
  _generator/         ملف هيكل داتابيز OpenCart + سكربتات التوليد والتقسيم
```

الصفحات اللي جوه `app/(store)` بتظهر على الجذر `/` مباشرة، من غير `store` في الرابط.

## النشر — خطوة جاية (لسه مش متفعّلة)

المطلوب في الآخر: كل push على `main` ينزل أوتوماتيك على هوستنجر. الريبو مجهّز لكده بس الربط نفسه لسه ما اتعملش، ومفيش أي workflow في الريبو بيحاول ينشر دلوقتي.

الطريقتين المتاحتين:

1. **Git integration في هوستنجر (الأبسط):** من hPanel → Advanced → Git، نربط الريبو والبرانش `main`، وأول مرة نعمل deploy يدوي، وبعدها كل push بيتسحب تلقائيًا.
2. **GitHub Actions + SSH:** workflow بيبني المشروع وينسخه على السيرفر. لو اخترناها، الـworkflow هيتضاف لما الـsecrets والربط يبقوا جاهزين.

قبل أي نشر محتاجين على السيرفر: `DATABASE_URL` لداتابيز المتجر الجديد، و`NEXT_PUBLIC_SITE_URL`، وأمر التشغيل (`npm run build` بعدين `npm start`).
