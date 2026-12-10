
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const jsonResponse = (data: unknown, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
      },
    });

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceKey) {
      return jsonResponse({ error: "Server configuration missing" }, 500);
    }

    const supabase = createClient(supabaseUrl, serviceKey);

    const body = await req.json();

    const customerName = String(body.customer_name ?? "").trim();
    const customerPhone = String(body.customer_phone ?? "").trim();
    const volume = Number(body.config_volume);

    if (!customerName || customerName.length > 100) {
      return jsonResponse({ error: "Invalid customer name" }, 400);
    }

    if (!/^[0-9+()\-\s]{8,20}$/.test(customerPhone)) {
      return jsonResponse({ error: "Invalid phone number" }, 400);
    }

    if (
      !Number.isSafeInteger(volume) ||
      volume <= 0
    ) {
      return jsonResponse({ error: "Invalid volume" }, 400);
    }

    let amount = volume * 10000;

    if (volume === 10) amount = 85000;
    if (volume === 30) amount = 250000;
    if (volume === 50) amount = 450000;
    if (volume === 100) amount = 650000;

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
        payment_status: "unpaid",
        order_status: "pending",
      })
      .select("order_number, amount_toman, payment_status, order_status")
      .single();

    if (error) {
      console.error("Order insert failed:", error.message);
      return jsonResponse({ error: "Could not create order" }, 500);
    }

    return jsonResponse({
      success: true,
      message: "Order created successfully",
      order: data,
    }, 201);

  } catch (error) {
    console.error(error);
    return jsonResponse({ error: "Invalid request" }, 400);
  }
});
      
