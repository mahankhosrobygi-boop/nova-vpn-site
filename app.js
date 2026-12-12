(() => {
  "use strict";

  const API_URL = "https://mgucghardxcrjhjoqvgt.supabase.co/functions/v1/rapid-action";
  const SITE_KEY = "0x4AAAAAAGpnEksAokJiJZK-";
  const FIXED_PRICES = { 10: 85000, 30: 250000, 50: 450000, 100: 650000 };
  const CUSTOM_PRICE_PER_GB = 10000;
  const state = { volume: null, token: "", submitting: false };

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const form = $("#order-form"), nameInput = $("#customer-name"), phoneInput = $("#customer-phone");
  const submitBtn = $("#submit-btn"), resultCard = $("#result-card"), resultTitle = $("#result-title"), resultBody = $("#result-body");
  const customRange = $("#custom-volume"), customLabel = $("#custom-volume-label"), customPrice = $("#custom-price");
  const summaryVolume = $("#summary-volume"), summaryPrice = $("#summary-price");

  const fa = value => String(value).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  const money = value => fa(Number(value).toLocaleString("en-US"));
  const normalizeDigits = value => String(value)
    .replace(/[۰-۹]/g, d => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, d => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[ch]);

  function priceFor(gb) { return FIXED_PRICES[gb] ?? gb * CUSTOM_PRICE_PER_GB; }

  function setVolume(gb, selectedButton = null) {
    const n = Number(gb);
    if (!Number.isInteger(n) || n < 1 || n > 500) return;
    state.volume = n;
    $$(".plan-card").forEach(button => button.classList.toggle("selected", button === selectedButton));
    summaryVolume.textContent = `${fa(n)} گیگابایت`;
    summaryPrice.textContent = `${money(priceFor(n))} تومان`;
    updateSubmitState();
  }

  $$(".plan-card").forEach(button => button.addEventListener("click", () => setVolume(Number(button.dataset.gb), button)));
  function updateCustomDisplay() {
    const gb = Number(customRange.value);
    customLabel.textContent = `${fa(gb)} گیگابایت`;
    customPrice.textContent = `${money(priceFor(gb))} تومان`;
  }
  customRange.addEventListener("input", updateCustomDisplay);
  $("#choose-custom").addEventListener("click", () => setVolume(Number(customRange.value), null));
  $$(".quick-chips button").forEach(button => button.addEventListener("click", () => {
    customRange.value = button.dataset.volume;
    updateCustomDisplay();
    setVolume(Number(button.dataset.volume), null);
  }));
  updateCustomDisplay();

  function phoneValue() {
    return normalizeDigits(phoneInput.value).replace(/[\s-]/g, "");
  }
  function updateSubmitState() {
    const nameOk = nameInput.value.trim().length >= 2 && nameInput.value.trim().length <= 80;
    const phoneOk = /^09\d{9}$/.test(phoneValue());
    const volumeOk = Number.isInteger(state.volume) && state.volume >= 1 && state.volume <= 500;
    submitBtn.disabled = state.submitting || !(nameOk && phoneOk && volumeOk && state.token);
  }
  nameInput.addEventListener("input", updateSubmitState);
  phoneInput.addEventListener("input", () => {
    const normalized = normalizeDigits(phoneInput.value).replace(/[^\d\s-]/g, "").slice(0, 14);
    phoneInput.value = normalized;
    updateSubmitState();
  });

  function showResult(type, title, content) {
    resultCard.classList.remove("hidden", "error");
    if (type === "error") resultCard.classList.add("error");
    resultTitle.textContent = title;
    resultBody.innerHTML = content;
    resultCard.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  function setTurnstileToken(token) { state.token = token || ""; updateSubmitState(); }
  window.onTurnstileSuccess = setTurnstileToken;
  window.onTurnstileExpired = () => setTurnstileToken("");
  window.onTurnstileError = () => setTurnstileToken("");

  function resetTurnstile() {
    state.token = "";
    if (window.turnstile && typeof window.turnstile.reset === "function") {
      try { window.turnstile.reset(); } catch (_) {}
    }
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (state.submitting) return;
    const name = nameInput.value.trim();
    const phone = phoneValue();
    if (!state.volume || !state.token || name.length < 2 || !/^09\d{9}$/.test(phone)) {
      showResult("error", "اطلاعات ناقص است", "<p>پلن، نام، شماره موبایل و تأیید امنیتی را بررسی کنید.</p>");
      return;
    }

    state.submitting = true;
    submitBtn.textContent = "در حال ثبت سفارش...";
    updateSubmitState();

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: name,
          customer_phone: phone,
          volume_gb: state.volume,
          turnstile_token: state.token
        })
      });
      let data;
      try { data = await response.json(); }
      catch { throw new Error("پاسخ سرور قابل‌خواندن نیست."); }

      if (!response.ok || data?.ok !== true || !data.order) {
        const messages = {
          INVALID_NAME: "نام واردشده معتبر نیست.",
          INVALID_PHONE: "شماره موبایل را به شکل ۰۹xxxxxxxxx وارد کنید.",
          INVALID_VOLUME: "حجم انتخابی معتبر نیست.",
          VOLUME_OUT_OF_RANGE: "حجم انتخابی خارج از محدوده مجاز است.",
          MISSING_TURNSTILE: "تأیید امنیتی انجام نشده است.",
          TURNSTILE_FAILED: "تأیید امنیتی ناموفق بود. دوباره تلاش کنید.",
          TURNSTILE_VERIFY_FAILED: "ارتباط با سرویس تأیید امنیتی برقرار نشد.",
          ORIGIN_NOT_ALLOWED: "دامنه درخواست مجاز نیست.",
          DB_ERROR: "ثبت سفارش در پایگاه داده انجام نشد.",
          SERVER_MISCONFIG: "تنظیمات سرور کامل نیست."
        };
        const message = data?.message || messages[data?.error] || "ثبت سفارش انجام نشد. کمی بعد دوباره تلاش کنید.";
        showResult("error", "ثبت سفارش ناموفق بود", `<p>${escapeHtml(message)}</p><p>کد خطا: ${escapeHtml(data?.error || response.status)}</p>`);
        resetTurnstile();
        return;
      }

      const order = data.order;
      const orderVolume = order.volume_gb ?? order.config_volume;
      showResult("success", "سفارش ثبت شد", `
        <div class="result-row"><span>شماره سفارش</span><strong>${escapeHtml(order.order_number)}</strong></div>
        <div class="result-row"><span>حجم</span><strong>${fa(orderVolume)} گیگابایت</strong></div>
        <div class="result-row"><span>مبلغ</span><strong>${money(order.amount_toman)} تومان</strong></div>
        <div class="result-row"><span>وضعیت پرداخت</span><strong class="pending-badge">در انتظار پرداخت</strong></div>
        <p>شماره سفارش را برای پیگیری نگه دارید. این ثبت سفارش به معنی پرداخت یا فعال‌سازی اشتراک نیست.</p>
      `);

      form.reset();
      state.volume = null;
      $$(".plan-card").forEach(button => button.classList.remove("selected"));
      summaryVolume.textContent = "هنوز انتخاب نشده";
      summaryPrice.textContent = "-";
      resetTurnstile();
    } catch (error) {
      console.error("NOVA order error:", error);
      showResult("error", "خطای ارتباط", "<p>ارتباط با سرور برقرار نشد. اینترنت، آدرس تابع و تنظیمات CORS را بررسی کنید.</p>");
      resetTurnstile();
    } finally {
      state.submitting = false;
      submitBtn.textContent = "ثبت سفارش ←";
      updateSubmitState();
    }
  });

  const menuToggle = $("#menu-toggle"), nav = $("#nav-links");
  menuToggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    menuToggle.setAttribute("aria-expanded", String(open));
  });
  $$("a", nav).forEach(link => link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }));

  // Turnstile site key is public; server secret must never be placed in this file.
  if (!SITE_KEY || SITE_KEY === "YOUR_TURNSTILE_SITE_KEY_HERE") {
    console.warn("Configure the public Turnstile site key in the HTML.");
  }
})();
