
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SITE_ORIGIN =
  "https://mahankhosrobygi-boop.github.io";

const corsHeaders = {
  "Access-Control-Allow-Origin": SITE_ORIGIN,
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { success: false, message: "متد درخواست مجاز نیست." },
      405,
    );
  }

  if (req.headers.get("origin") !== SITE_ORIGIN) {
    return jsonResponse(
      { success: false, message: "درخواست غیرمجاز است." },
      403,
    );
  }

  if (!req.headers.get("content-type")?.includes("application/json")) {
    return jsonResponse(
      { success: false, message: "فرمت درخواست معتبر نیست." },
      415,
    );
  }

  try {
    const body = await req.json();

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return jsonResponse(
        { success: false, message: "اطلاعات سفارش معتبر نیست." },
        400,
      );
    }

    const customerName = String(body.customer_name ?? "").trim();
    const customerPhone = String(body.customer_phone ?? "").trim();
    const volume = Number(body.config_volume);

    if (
      customerName.length < 2 ||
      customerName.length > 100
    ) {
      return jsonResponse(
        { success: false, message: "نام مشتری معتبر نیست." },
        400,
      );
    }

    if (!/^[0-9+()\-\s]{8,20}$/.test(customerPhone)) {
      return jsonResponse(
        { success: false, message: "شماره تماس معتبر نیست." },
        400,
      );
    }

    if (
      !Number.isSafeInteger(volume) ||
      volume <= 0 ||
      volume > 100000
    ) {
      return jsonResponse(
        { success: false, message: "حجم سفارش معتبر نیست." },
        400,
      );
    }

    const fixedPrices: Record<number, number> = {
      10: 85000,
      30: 250000,
      50: 450000,
      100: 650000,
    };

    const amount = fixedPrices[volume] ?? volume * 10000;

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get(
      "SUPABASE_SERVICE_ROLE_KEY",
    );

    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse(
        { success: false, message: "تنظیمات سرور ناقص است." },
        500,
      );
    }

    const supabase = createClient(
      supabaseUrl,
      serviceRoleKey,
    );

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

      return jsonResponse(
        { success: false, message: "ثبت سفارش انجام نشد." },
        500,
      );
    }

    return jsonResponse({
      success: true,
      message: "سفارش با موفقیت ثبت شد.",
      order: data,
    }, 201);

  } catch (error) {
    console.error("Request failed:", error);

    return jsonResponse(
      { success: false, message: "در پردازش درخواست خطایی رخ داد." },
      400,
    );
  }
});
      
