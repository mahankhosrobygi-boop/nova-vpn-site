
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE_ORIGIN = "https://mahankhosrobygi-boop.github.io";
const EXPECTED_HOSTNAME = "mahankhosrobygi-boop.github.io";

const corsHeaders = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin",
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  if (req.method !== "POST") {
    return reply({ success: false, message: "متد مجاز نیست." }, 405);
  }

  if (req.headers.get("origin") !== SITE_ORIGIN) {
    return reply({ success: false, message: "درخواست غیرمجاز است." }, 403);
  }

  if (!req.headers.get("content-type")?.includes("application/json")) {
    return reply({ success: false, message: "فرمت درخواست معتبر نیست." }, 415);
  }

  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 12000) {
    return reply({ success: false, message: "درخواست بیش از حد بزرگ است." }, 413);
  }

  try {
    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return reply({ success: false, message: "اطلاعات سفارش معتبر نیست." }, 400);
    }

    const customerName = String(body.customer_name ?? "").trim();
    const customerPhone = String(body.customer_phone ?? "").trim();
    const volume = Number(body.config_volume);
    const token = String(body.turnstile_token ?? "").trim();

    if (customerName.length < 2 || customerName.length > 100) {
      return reply({ success: false, message: "نام مشتری معتبر نیست." }, 400);
    }

    if (!/^[0-9+()\-\s]{8,20}$/.test(customerPhone)) {
      return reply({ success: false, message: "شماره تماس معتبر نیست." }, 400);
    }

    if (!Number.isSafeInteger(volume) || volume <= 0 || volume > 100000) {
      return reply({ success: false, message: "حجم سفارش معتبر نیست." }, 400);
    }

    if (!token || token.length > 2048) {
      return reply({ success: false, message: "تأیید امنیتی انجام نشده است." }, 403);
    }

    const turnstileSecret = Deno.env.get("TURNSTILE_SECRET_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!turnstileSecret || !supabaseUrl || !serviceRoleKey) {
      console.error("Missing server configuration");
      return reply({ success: false, message: "تنظیمات سرور ناقص است." }, 500);
    }

    const verification = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          secret: turnstileSecret,
          response: token,
        }),
      },
    );

    if (!verification.ok) {
      return reply({ success: false, message: "تأیید امنیتی در دسترس نیست." }, 502);
    }

    const verificationResult = await verification.json();

    if (
      !verificationResult.success ||
      verificationResult.hostname !== EXPECTED_HOSTNAME
    ) {
      return reply({ success: false, message: "تأیید امنیتی ناموفق بود." }, 403);
    }

    const fixedPrices: Record<number, number> = {
      10: 85000,
      30: 250000,
      50: 450000,
      100: 650000,
    };

    const amount = fixedPrices[volume] ?? volume * 10000;

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const orderNumber =
      "NOVA-" + crypto.randomUUID().slice(0, 12).toUpperCase();

    const { data, error } = await supabase
      .from("orders")
      .insert({
        order_number: orderNumber,
        customer_name: customerName,
        customer_phone: customerPhone,
        config_volume: volume,
        amount_toman: amount,
        payment_status: "pending",
        order_status: "new",
      })
      .select(
        "order_number, config_volume, amount_toman, payment_status, order_status",
      )
      .single();

    if (error) {
      console.error("Order insert failed:", error.message);
      return reply({ success: false, message: "ثبت سفارش انجام نشد." }, 500);
    }

    return reply({
      success: true,
      message: "سفارش با موفقیت ثبت شد.",
      order: data,
    }, 201);

  } catch (error) {
    console.error("Request failed:", error);
    return reply(
      { success: false, message: "در پردازش درخواست خطایی رخ داد." },
      400,
    );
  }
});
      
