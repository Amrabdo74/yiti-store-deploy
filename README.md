# yiti-store

نسخة جديدة من متجر **يتي** (yitistore.com) مبنية من الأول على Next.js.

المتجر القديم شغال على OpenCart 3 + ثيم Journal3 + Multi-Vendor، وفيه 3,963 منتج و330 قسم و3,103 عميل و3,636 طلب. القديم بيفضل شغال زي ما هو، والجديد ليه داتابيز منفصلة، والبيانات هتتنقل بعدين.

**الحالة الحالية:** هيكل المشروع فقط (skeleton). مفيش صفحات متجر حقيقية ولا موديلز داتابيز لسه.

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

`prisma/schema.prisma` فيه الـdatasource والـgenerator بس، **من غير موديلز على قصد**. الموديلز هتتشتق من داتابيز OpenCart القديمة بـ`npx prisma db pull` بعد ما الداتابيز الجديدة تبقى جاهزة، وبعدها نراجعها ونشيل الجداول اللي مش محتاجينها.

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
prisma/               schema.prisma
```

الصفحات اللي جوه `app/(store)` بتظهر على الجذر `/` مباشرة، من غير `store` في الرابط.

## النشر — خطوة جاية (لسه مش متفعّلة)

المطلوب في الآخر: كل push على `main` ينزل أوتوماتيك على هوستنجر. الريبو مجهّز لكده بس الربط نفسه لسه ما اتعملش، ومفيش أي workflow في الريبو بيحاول ينشر دلوقتي.

الطريقتين المتاحتين:

1. **Git integration في هوستنجر (الأبسط):** من hPanel → Advanced → Git، نربط الريبو والبرانش `main`، وأول مرة نعمل deploy يدوي، وبعدها كل push بيتسحب تلقائيًا.
2. **GitHub Actions + SSH:** workflow بيبني المشروع وينسخه على السيرفر. لو اخترناها، الـworkflow هيتضاف لما الـsecrets والربط يبقوا جاهزين.

قبل أي نشر محتاجين على السيرفر: `DATABASE_URL` لداتابيز المتجر الجديد، و`NEXT_PUBLIC_SITE_URL`، وأمر التشغيل (`npm run build` بعدين `npm start`).
