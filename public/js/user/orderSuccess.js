// ===========================================================
// OG_CARS | Order Success – motion & interaction
// Staggered reveal, count-up total,
// progress tracker, copy order ID
// ===========================================================

document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const card = document.getElementById("os-card");
  const checkEl = document.getElementById("os-check");
  const totalEl = document.getElementById("os-total");
  const copyBtn = document.getElementById("os-copy-btn");
  const track = document.getElementById("os-track");
  let orderId = "";

  const notify = (msg, type = "success") => {
    if (typeof showToast === "function") showToast(msg, type);
  };

  const fmtINR = (n) =>
    "₹" +
    Number(n || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });


  // ---------- 0. Fill the page with order data ----------
  // Data sources (first one found wins):
  //   1. window.ORDER_DATA  (set it inline or from your own script)
  //   2. sessionStorage "og_last_order" (save it in checkout.js before redirecting)
  //   3. ?orderId=... in the URL (shows the ID only)
  function getOrder() {
    if (window.ORDER_DATA) return window.ORDER_DATA;
    try {
      const saved = JSON.parse(sessionStorage.getItem("og_last_order") || "null");
      if (saved) return saved;
    } catch (e) {}
    const qid = new URLSearchParams(location.search).get("orderId");
    return qid ? { orderId: qid } : {};
  }

  (function hydrate() {
    const o = getOrder();
    orderId = String(o.orderId || o._id || "");
    const total = Number(o.totalAmount || o.finalAmount || o.total || o.amount || 0);
    const method = String(o.paymentMethod || "").toLowerCase();
    const isCod = method === "cod";

    if (card) card.dataset.orderId = orderId;

    const idEl = document.getElementById("os-order-id");
    if (idEl) idEl.textContent = orderId ? "#" + orderId.slice(-8).toUpperCase() : "#—";
    if (copyBtn && orderId) {
      copyBtn.dataset.copy = orderId;
      copyBtn.hidden = false;
    }

    if (totalEl) {
      totalEl.dataset.value = total;
      totalEl.textContent = fmtINR(total);
    }

    const payEl = document.getElementById("os-payment");
    if (payEl) {
      payEl.textContent = isCod ? "Cash on Delivery" : method === "wallet" ? "OG Wallet" : method ? "Paid online" : "—";
    }

    const placed = o.createdAt ? new Date(o.createdAt) : new Date();
    const eta = new Date(placed.getTime() + 5 * 24 * 60 * 60 * 1000);
    const etaEl = document.getElementById("os-eta");
    if (etaEl) {
      etaEl.textContent = eta.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    }

    const subEl = document.getElementById("os-sub");
    if (subEl && isCod && total > 0) {
      subEl.textContent = "Thanks for your order. Keep " + fmtINR(total) + " ready when it arrives.";
    }

    const a = o.address || o.shippingAddress;
    const addrBox = document.getElementById("os-address");
    const addrText = document.getElementById("os-address-text");
    if (a && addrBox && addrText) {
      addrText.textContent = "";
      const strong = document.createElement("strong");
      strong.textContent = a.name || "";
      addrText.append("Delivering to ", strong, document.createElement("br"),
        [a.addressLine, a.city, a.state].filter(Boolean).join(", ") + (a.pincode ? " - " + a.pincode : ""));
      addrBox.hidden = false;
    }
  })();

  // ---------- 1. Staggered reveal ----------
  const revealItems = document.querySelectorAll("[data-reveal]");
  revealItems.forEach((el, i) => {
    const delay = reduceMotion ? 0 : 900 + i * 140;
    setTimeout(() => el.classList.add("is-in"), delay);
  });

  // ---------- 2. Count-up total ----------
  if (totalEl && !reduceMotion) {
    const target = Number(totalEl.dataset.value || 0);
    if (target > 0) {
      const duration = 1400;
      const startAt = performance.now() + 1100;
      totalEl.textContent = fmtINR(0);

      const tick = (now) => {
        if (now < startAt) return requestAnimationFrame(tick);
        const t = Math.min((now - startAt) / duration, 1);
        const eased = 1 - Math.pow(1 - t, 4); // easeOutQuart
        totalEl.textContent = fmtINR(target * eased);
        if (t < 1) requestAnimationFrame(tick);
        else totalEl.textContent = fmtINR(target);
      };
      requestAnimationFrame(tick);
    }
  }

  // ---------- 3. Progress tracker ----------
  if (track) {
    // "Placed" is complete -> fill the line up to step 1 of 4 (0 of 3 gaps),
    // then nudge a little toward "Packed" to show it's in motion.
    setTimeout(() => track.style.setProperty("--fill", "0.18"), reduceMotion ? 0 : 1700);
  }

  // ---------- 4. Copy order ID ----------
  copyBtn?.addEventListener("click", async () => {
    const value = copyBtn.dataset.copy || "";
    try {
      await navigator.clipboard.writeText(value);
    } catch (e) {
      // Fallback for older browsers / non-https
      const ta = document.createElement("textarea");
      ta.value = value;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); } catch (_) {}
      ta.remove();
    }

    const icon = copyBtn.querySelector(".material-symbols-outlined");
    copyBtn.classList.add("copied");
    if (icon) icon.textContent = "check";
    notify("Order ID copied!", "success");

    setTimeout(() => {
      copyBtn.classList.remove("copied");
      if (icon) icon.textContent = "content_copy";
    }, 1800);
  });
});