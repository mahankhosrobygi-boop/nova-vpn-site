# NOVA VPN - راهنمای استقرار

## ساختار
- `index.html`: صفحه کامل سایت
- `styles.css`: ظاهر واکنش‌گرا
- `app.js`: فرم سفارش و اتصال به Edge Function
- `supabase/functions/rapid-action/index.ts`: بک‌اند ثبت سفارش
- `supabase/config.toml`: تنظیم JWT تابع
- `database/orders.sql`: ساختار جدول سفارش‌ها

## ۱) انتشار سایت
محتویات پوشه را در ریشه مخزن GitHub Pages قرار دهید. آدرس مجاز فعلی در بک‌اند:
`https://mahankhosrobygi-boop.github.io`

## ۲) Supabase
فایل‌ها را در همین ساختار در مخزن نگه دارید. سپس در محیطی که Supabase CLI نصب است:
```bash
npm i -g supabase
supabase login
supabase link --project-ref mgucghardxcrjhjoqvgt
```
SQL را فقط پس از بررسی جدول فعلی در SQL Editor اجرا کنید. اگر جدول یا constraintها قبلاً ساخته شده‌اند، SQL را کورکورانه دوباره اجرا نکنید.

سپس Secretها را در Supabase تنظیم کنید:
- `TURNSTILE_SECRET_KEY`: Secret Key محرمانه Cloudflare
- `SUPABASE_URL` و `SUPABASE_SERVICE_ROLE_KEY`: مقادیر سمت سرور Supabase؛ هرگز در فایل‌های فرانت‌اند قرار نگیرند.

استقرار:
```bash
supabase functions deploy rapid-action --no-verify-jwt
```

## ۳) Turnstile
Site Key عمومی در HTML قرار دارد. Secret Key فقط در Supabase Secrets قرار می‌گیرد. دامنه Turnstile و `ALLOWED_TURNSTILE_HOSTNAMES` باید دقیقاً با دامنه سایت یکی باشند.

## ۴) تست CORS
```bash
curl -i -X OPTIONS \\
  -H "Origin: https://mahankhosrobygi-boop.github.io" \\
  -H "Access-Control-Request-Method: POST" \\
  https://mgucghardxcrjhjoqvgt.supabase.co/functions/v1/rapid-action
```

## ۵) وضعیت قابلیت‌ها
این نسخه سفارش را در پایگاه داده ثبت می‌کند و قیمت را فقط در سرور محاسبه می‌کند. پرداخت آنلاین، وب‌هوک تأیید پرداخت، ساخت اشتراک در PasarGuard و تحویل خودکار لینک هنوز پیاده‌سازی نشده‌اند. تا زمان دریافت مستندات رسمی درگاه و API پنل، این مراحل را فعال یا شبیه‌سازی نکنید.

## امنیت
- کلید `SUPABASE_SERVICE_ROLE_KEY` و `TURNSTILE_SECRET_KEY` را هرگز در GitHub، HTML یا JavaScript قرار ندهید.
- `verify_jwt = false` فقط بررسی JWT در Gateway را خاموش می‌کند؛ اعتبارسنجی‌های داخل تابع همچنان ضروری‌اند.
- قبل از اجرای SQL روی پروژه فعلی، ساختار جدول و constraintهای موجود را بررسی کنید.
