// ===========================================================
// OG_CARS | Order Canceled – data fill & motion
// Staggered reveal, refund count-up, tracker, copy order ID
// ===========================================================

document.addEventListener("DOMContentLoaded", () => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const card = document.getElementById("os-card");
  const track = document.getElementById("os-track");
  const copyBtn = document.getElementById("os-copy-btn");
  const refundEl = document.getElementById("os-refund");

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
  //   1. window.ORDER_DATA
  //   2. sessionStorage "og_canceled_order"  (save it before redirecting)
  //   3. sessionStorage "og_last_order" (the most recent order)
  //   4. ?orderId=... in the URL (shows the ID only)
  // Expected fields: orderId, totalAmount, paymentMethod ("cod"|"razorpay"|"wallet"),
  //                  refundAmount (optional), canceledAt (optional), reason (optional)
  function getOrder() {
    if (window.ORDER_DATA) return window.ORDER_DATA;
    if (card?.dataset.orderId) {
      return {
        orderId: card.dataset.orderId,
        totalAmount: card.dataset.totalAmount,
        paymentMethod: card.dataset.paymentMethod,
      };
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem("og_canceled_order") || "null");
      if (saved) return saved;
    } catch (e) {}
    try {
      const saved = JSON.parse(sessionStorage.getItem("og_last_order") || "null");
      if (saved) return saved;
    } catch (e) {}
    const qid = new URLSearchParams(location.search).get("orderId");
    return qid ? { orderId: qid } : {};
  }

  let refundTarget = 0;
  let isCod = false;

  (function hydrate() {
    const o = getOrder();
    const orderId = String(o.orderId || o._id || "");
    const total = Number(o.totalAmount || o.finalAmount || o.total || o.amount || 0);
    const method = String(o.paymentMethod || "").toLowerCase();
    isCod = method === "cod";
    refundTarget = isCod ? 0 : Number(o.refundAmount != null ? o.refundAmount : total);

    const idEl = document.getElementById("os-order-id");
    if (idEl) idEl.textContent = orderId ? "#" + orderId.slice(-8).toUpperCase() : "#—";
    if (copyBtn && orderId) {
      copyBtn.dataset.copy = orderId;
      copyBtn.hidden = false;
    }

    const totalEl = document.getElementById("os-total");
    if (totalEl) totalEl.textContent = fmtINR(total);

    const paymentEl = document.getElementById("os-payment");
    if (paymentEl) {
      paymentEl.textContent = isCod
        ? "Cash on Delivery"
        : method === "wallet"
          ? "OG Wallet"
          : method
            ? "Paid online"
            : "—";
    }

    const date = o.canceledAt || o.cancelledAt ? new Date(o.canceledAt || o.cancelledAt) : new Date();
    const dateEl = document.getElementById("os-date");
    if (dateEl) {
      dateEl.textContent = date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    }

    // Refund cell + subtitle + tracker, depending on how it was paid
    const subEl = document.getElementById("os-sub");
    const refundStep = document.getElementById("os-refund-step");
    const refundIcon = document.getElementById("os-refund-icon");
    const refundLabel = document.getElementById("os-refund-label");

    if (isCod) {
      if (refundEl) {
        refundEl.textContent = "No charge";
        refundEl.classList.add("os-refund-ok");
      }
      if (subEl) subEl.textContent = "Nothing was charged, so there's nothing to refund.";
      if (refundStep) refundStep.classList.add("refund-done");
      if (refundIcon) refundIcon.textContent = "check";
      if (refundLabel) refundLabel.textContent = "No charge";
    } else {
      if (refundEl) {
        refundEl.dataset.value = refundTarget;
        refundEl.textContent = refundTarget > 0 ? fmtINR(refundTarget) : "—";
      }
      if (subEl && refundTarget > 0) {
        subEl.textContent =
          "Your refund of " + fmtINR(refundTarget) + " is on its way. It usually reaches you in 5–7 business days.";
      }
      if (refundStep) refundStep.classList.add("refund-pending");
      if (refundLabel) refundLabel.textContent = "Refund";
    }

    const reasonBox = document.getElementById("os-reason");
    const reasonText = document.getElementById("os-reason-text");
    if (o.reason && reasonBox && reasonText) {
      reasonText.textContent = "";
      const strong = document.createElement("strong");
      strong.textContent = "Reason: ";
      reasonText.append(strong, String(o.reason));
      reasonBox.hidden = false;
    }

    const address = o.address || o.shippingAddress;
    const addressBox = document.getElementById("os-address");
    const addressText = document.getElementById("os-address-text");
    if (address && addressBox && addressText) {
      addressText.textContent = "";
      const strong = document.createElement("strong");
      strong.textContent = address.name || "";
      addressText.append(
        "Canceled order for ",
        strong,
        document.createElement("br"),
        [address.addressLine, address.city, address.state].filter(Boolean).join(", ") +
          (address.pincode ? " - " + address.pincode : "")
      );
      addressBox.hidden = false;
    }
  })();

  // ---------- 1. Staggered reveal ----------
  document.querySelectorAll("[data-reveal]").forEach((el, i) => {
    setTimeout(() => el.classList.add("is-in"), reduceMotion ? 0 : 900 + i * 140);
  });

  // ---------- 2. Refund count-up ----------
  if (refundEl && !reduceMotion && refundTarget > 0 && !isCod) {
    const duration = 1400;
    const startAt = performance.now() + 1100;
    refundEl.textContent = fmtINR(0);

    const tick = (now) => {
      if (now < startAt) return requestAnimationFrame(tick);
      const t = Math.min((now - startAt) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 4);
      refundEl.textContent = fmtINR(refundTarget * eased);
      if (t < 1) requestAnimationFrame(tick);
      else refundEl.textContent = fmtINR(refundTarget);
    };
    requestAnimationFrame(tick);
  }

  // ---------- 3. Tracker fill ----------
  // Placed -> Canceled is complete (0.5). COD has nothing to refund, so fill to the end.
  if (track) {
    setTimeout(
      () => track.style.setProperty("--fill", isCod ? "1" : "0.5"),
      reduceMotion ? 0 : 1700
    );
  }

  // ---------- 4. Copy order ID ----------
  copyBtn?.addEventListener("click", async () => {
    const value = copyBtn.dataset.copy || "";
    try {
      await navigator.clipboard.writeText(value);
    } catch (e) {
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