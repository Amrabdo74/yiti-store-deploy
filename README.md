# yiti-store

نسخة جديدة من متجر **يتي** (yitistore.com): واجهة Next.js + API منفصل على NestJS، في monorepo واحد.

المتجر القديم شغال على OpenCart 3 + ثيم Journal3 + Multi-Vendor، وفيه 3,963 منتج و330 قسم و3,103 عميل و3,636 طلب. القديم بيفضل شغال زي ما هو، والجديد ليه داتابيز منفصلة، والبيانات هتتنقل بعدين.

## الشكل

```
apps/web          واجهة المتجر (Next.js App Router) — من غير أي وصول مباشر للداتابيز
apps/api          كل المنطق والقراءة والكتابة (NestJS) + Prisma
packages/shared   الأنواع والـDTOs والـschemas المشتركة بين الاتنين
```

- **apps/web** بيكلم الـAPI عن طريق HTTP على `API_URL` (سيرفر-سايد بس، المتصفح مش بيشوف عنوان الـAPI).
- **apps/api** هو الوحيد اللي بيمسك Prisma والداتابيز، وهو اللي بيحسب أسعار السلة والطلب من الكتالوج.
- **packages/shared** فيه `types.ts` (شكل الردود)، `cart.ts` (حساب الفلوس بالفِلس)، `checkout.ts` (قواعد نموذج الطلب)، و`dto.ts` (zod schemas للطلبات).

## الستاك

| الحاجة | الإصدار |
| --- | --- |
| pnpm workspaces | pnpm 12 |
| Next.js (App Router) | 16.5.1 |
| React | 19.3.1 |
| NestJS | 11 |
| Prisma | 6.19.3 (MySQL / MariaDB) |
| TypeScript | 5.x |
| Tailwind CSS | 4.3.3 |
| Zod | 4.x |

العملة OMR، واللغة الأساسية عربي مع اتجاه RTL، والإنجليزي هيضاف بعدين.

## التشغيل محليًا

محتاج Node.js 20.9 أو أحدث و pnpm.

```bash
pnpm install

cp apps/api/.env.example apps/api/.env          # واملا DATABASE_URL و AUTH_SECRET
cp apps/web/.env.example apps/web/.env.local    # API_URL=http://localhost:4000

pnpm dev:api    # الـAPI على http://localhost:4000/api
pnpm dev:web    # الواجهة على http://localhost:3000
```

## الأوامر

من جذر الريبو:

```bash
pnpm build        # build للثلاثة بالترتيب (shared → api → web)
pnpm lint         # eslint لكل app
pnpm typecheck    # tsc --noEmit لكل app
pnpm test         # اختبارات المنطق (في apps/api/test)

pnpm db:generate  # prisma generate
pnpm db:validate  # prisma validate
pnpm db:format    # prisma format
pnpm db:pull      # prisma db pull
```

جوه `apps/web` أو `apps/api` الأوامر شغالة لوحدها برضه (`pnpm --filter @yiti/web build`).

## مفاتيح البيئة الحسّاسة

كل app ليه `.env.example` بتاعه. متعملش commit لأي `.env` حقيقي.

| المتغير | فين | الوظيفة | الافتراضي |
| --- | --- | --- | --- |
| `DATABASE_URL` | api | اتصال الداتابيز في سطر واحد | — |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | api | بديل للاتصال لما الباسورد يتحط من لوحة تحكم؛ الـAPI بيبني الـURL ويشفّر الباسورد | `DB_PORT=3306` |
| `AUTH_SECRET` | api | توقيع توكن جلسة العميل | فاضي = تسجيل الدخول مقفول |
| `ENABLE_DB_WRITES` | api | السماح بالكتابة (حساب جديد / طلب جديد) | `false` |
| `PORT` | api | بورت الـAPI | `4000` |
| `CORS_ORIGIN` | api | أصول مسموح لها تنادي الـAPI من المتصفح | فاضي |
| `API_URL` | web | عنوان الـAPI (سيرفر-سايد) | `http://localhost:4000` |
| `NEXT_PUBLIC_SITE_URL` | web | رابط الموقع للينكات والـmetadata | — |
| `NEXT_PUBLIC_IMAGE_BASE_URL` | web | أصل صور الكتالوج | — |

**الاتصال بالداتابيز:** لو `DATABASE_URL` موجود هو الأولوية. لو مش موجود، الـAPI بيبنيه من
`DB_HOST` + `DB_PORT` (افتراضي 3306) + `DB_USER` + `DB_PASSWORD` + `DB_NAME`، وبيشفّر الباسورد
(فباسورد فيه `@` أو `:` أو `/` أو `#` أو `%` مش بيكسر الاتصال). لو مفيش الاتنين، أي قراءة أو كتابة
بترجع 502 برسالة عربي واضحة من غير أي تفاصيل داخلية.

كل الكتابة على الداتابيز (حساب جديد، طلب جديد) واقفة على `ENABLE_DB_WRITES=true` في الـAPI،
والقراءة شغالة عادي من غيرها. الجلسة توكن موقّع، مفيش جدول sessions بيتكتب فيه.
الـAPI بيرجع كل خطأ بنفس الشكل `{ code, message }` من غير أي قيم صفوف في اللوج.

## قاعدة البيانات

الـschema مقسّم على ملفات حسب الدومين في `apps/api/prisma/schema/` (multi-file schema)، وPrisma بيقراهم كلهم كـschema واحد:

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

الـschema بقى مجلد، فكل أوامر Prisma بتحتاج `--schema prisma/schema` — والسكربتات في `apps/api/package.json` جاهزة بكده:

```bash
pnpm db:generate   # prisma generate
pnpm db:validate   # prisma validate
pnpm db:format     # prisma format
pnpm db:pull       # prisma db pull (سحب schema من داتابيز موجودة)
```

### إزاي الـschema اتولد

الملف الخام لهيكل الداتابيز **مش محفوظ في الريبو** (الريبو عام، وأي dump أو نسخة داتا ممنوعة فيه؛ راجع `apps/api/prisma/_generator/README.md`). السكربتات محفوظة كسجل للطريقة، وتشغيلها يحتاج نسخة محلية من ملف الهيكل خارج git:

```bash
python3 apps/api/prisma/_generator/parse_sql.py /path/outside/git/structure.sql /tmp/parsed.json
python3 apps/api/prisma/_generator/gen_prisma.py /path/outside/git/structure.sql /tmp/schema.prisma
python3 apps/api/prisma/_generator/split_schema.py /tmp/schema.prisma apps/api/prisma/schema
pnpm db:format && pnpm db:validate
```

## هيكل المجلدات

```
apps/web/
  app/                صفحات المتجر (route group واحد جوه (store))
  components/         مكوّنات UI ومكوّنات المتجر
  content/            نصوص وصور الصفحات المأخوذة من المتجر القديم
  lib/api/            عميل الـAPI (fetch على API_URL) — ده الباب الوحيد للداتا
  lib/session.ts      كوكي الجلسة (توكن من الـAPI، httpOnly)
apps/api/
  src/catalog/        منتجات، أقسام، ماركات، لغات
  src/auth/           دخول/تسجيل + توقيع التوكن + الحمايات
  src/orders/         تسعير السلة، إنشاء الطلب، طلبات العميل
  src/queries/        استعلامات Prisma (قراءة بس للكتالوج)
  src/common/         db، flags، log، الأخطاء، فلتر الاستثناءات
  prisma/schema/      الـschema مقسّم: base, catalog, orders, customers,
                      vendors, cms, marketing, system (219 model)
  test/               اختبارات منطق السلة والتسعير والدخول
packages/shared/
  src/types.ts        شكل الردود بين الـAPI والواجهة
  src/cart.ts         حساب الفلوس (1000 فلس للريال)
  src/checkout.ts     قواعد نموذج الطلب
  src/dto.ts          zod schemas للطلبات
```

## النشر — خطوة جاية

المطلوب في الآخر: كل push على `main` ينزل أوتوماتيك على هوستنجر. الربط نفسه لسه ما اتعملش.

على السيرفر محتاجين حاجتين شغالين: `@yiti/api` (process دايم على بورت داخلي) و`@yiti/web` (`next start`). أوامر البناء:

```bash
pnpm install
pnpm build          # shared → api → web
```

قبل أي نشر: `DATABASE_URL` و`AUTH_SECRET` للـAPI، و`API_URL` و`NEXT_PUBLIC_SITE_URL` للواجهة، و`ENABLE_DB_WRITES=false` لحد ما التجربة تخلص.
