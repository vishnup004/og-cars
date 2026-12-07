// ===========================================================
// OG_CARS | Express Checkout Client Logic
// Contact Validation, Dynamic Address Management, Cart Sync,
// Coupons & Razorpay / COD Payment Handling
// ===========================================================

document.addEventListener("DOMContentLoaded", () => {
  // ---------- Element References ----------
  const contactInput = document.getElementById("co-contact");
  const contactError = document.getElementById("co-contact-error");
  const newsCheck = document.getElementById("co-news");
  const addressList = document.getElementById("co-address-list");
  const addressEmpty = document.getElementById("co-address-empty");
  const openAddAddrBtn = document.getElementById("co-open-add-addr-btn");
  const emptyAddBtn = document.getElementById("co-empty-add-btn");

  // Address Modal Refs
  const addressModalOverlay = document.getElementById("addressModalOverlay");
  const addressModalCloseBtn = document.getElementById("addressModalCloseBtn");
  const addressModalCancelBtn = document.getElementById(
    "addressModalCancelBtn",
  );
  const addressForm = document.getElementById("addressForm");
  const addressModalTitle = document.getElementById("addressModalTitle");
  const addressModalError = document.getElementById("addressModalError");
  const addressIdInput = document.getElementById("addressId");
  const addrFullName = document.getElementById("addrFullName");
  const addrPhone = document.getElementById("addrPhone");
  const addrLine1 = document.getElementById("addrLine1");
  const districtInput = document.getElementById("district");
  const addrCity = document.getElementById("addrCity");
  const addrState = document.getElementById("addrState");
  const addrPincode = document.getElementById("addrPincode");
  const addrLabel = document.getElementById("addrLabel");
  const addrIsDefault = document.getElementById("addrIsDefault");

  // Summary & Totals Refs
  const itemsContainer = document.getElementById("co-items");
  const itemsCountBadge = document.getElementById("co-items-count-badge");
  const discountInput = document.getElementById("discount-code");
  const applyBtn = document.getElementById("apply-coupon-btn");
  const viewCouponsBtn = document.getElementById("view-coupons-btn");
  const couponDrawerOverlay = document.getElementById("coupon-drawer-overlay");
  const couponDrawer = document.getElementById("coupon-drawer");
  const closeCouponDrawerBtn = document.getElementById("close-coupon-drawer");
  const couponList = document.getElementById("coupon-list");
  const subtotalEl = document.getElementById("co-subtotal");
  const shippingEl = document.getElementById("co-shipping");
  const taxEl = document.getElementById("co-tax");
  const finalTotalEl = document.querySelector(".co-total-amount");
  const discountRow = document.getElementById("co-discount-row");
  const discountAmountEl = document.getElementById("co-discount-amount");
  const discountLabelEl = document.getElementById("co-discount-code-label");
  const savingsBanner = document.getElementById("co-savings-banner");
  const savingsText = document.getElementById("co-savings-text");
  const payBtn = document.getElementById("pay-now-btn");
  const payBtnLabel = document.getElementById("pay-btn-label");

  // ---------- State ----------
  let cartItems = [];
  let subtotal = 0;
  let shippingFee = 0;
  const taxAmount = 10;
  let isPriorityShipping = false;
  let appliedCoupon = null;
  let discountAmount = 0;
  let selectedAddressId = null;
  let selectedPaymentMethod = "razorpay";

  // Number format helper
  const fmtINR = (n) =>
    "₹" +
    Number(n || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const notify = (msg, type = "success") => {
    if (typeof showToast === "function") {
      showToast(msg, type);
    } else {
      console.log(`[Toast ${type}]: ${msg}`);
    }
  };

  const escapeHTML = (str = "") =>
    String(str).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );

  // ---------- 1. Contact Validation ----------
  function validateContact() {
    if (!contactInput) return true;
    const value = contactInput.value.trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
    const phoneOk = /^(\+91[\s-]?)?[6-9]\d{9}$/.test(value.replace(/\s/g, ""));

    let msg = "";
    if (!value) {
      msg = "Please enter an email address or 10-digit mobile number";
    } else if (!emailOk && !phoneOk) {
      msg =
        "Please enter a valid email or a valid 10-digit Indian phone number";
    }

    if (contactError) {
      contactError.textContent = msg;
      contactError.hidden = !msg;
    }
    contactInput.classList.toggle("invalid", !!msg);
    return !msg;
  }

  contactInput?.addEventListener("blur", validateContact);
  contactInput?.addEventListener("input", () => {
    if (contactInput.classList.contains("invalid")) validateContact();
  });

  // ---------- 2. Cart Loading & Rendering ----------
  async function loadCartData() {
    try {
      const res = await fetch("/cart", {
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data && Array.isArray(data.items) && data.items.length > 0) {
        cartItems = data.items.map((item) => {
          const product =
            item.productId && typeof item.productId === "object"
              ? item.productId
              : null;
          const regularPrice = Number(product?.price ?? item.price ?? 0);
          const discountPriceValue = item.discountPrice ?? product?.discountPrice;
          const discountPrice = Number(discountPriceValue);
          const offerStatus = item.offerStatus ?? product?.offerStatus;
          const hasOffer = offerStatus === "active"
            && discountPriceValue != null
            && Number.isFinite(discountPrice)
            && discountPrice >= 0
            && discountPrice < regularPrice;

          return {
            cartItemId: item._id,
            productId: product ? product._id : item.productId,
            productName: product?.productName ?? item.productName,
            price: hasOffer ? discountPrice : regularPrice,
            originalPrice: hasOffer ? regularPrice : null,
            image: product?.images?.[0] ?? item.image,
            quantity: item.quantity,
            color: item.color,
            scale: item.scale,
          };
        });
      }
    } catch (err) {
      console.warn("Could not fetch cart from /cart endpoint:", err.message);
    }

    // Keep the server-rendered cart if the request failed.
    if (!cartItems.length) {
      const existingRows = itemsContainer?.querySelectorAll(".co-item-row");
      if (existingRows && existingRows.length > 0) {
        subtotal = Number(subtotalEl?.dataset.value || 10990);
        if (payBtn) payBtn.disabled = false;
        recalcTotals();
        return;
      }

      if (itemsContainer) {
        itemsContainer.innerHTML = '<p class="co-empty-cart">Your cart is empty.</p>';
      }
      subtotal = 0;
      if (subtotalEl) {
        subtotalEl.textContent = fmtINR(0);
        subtotalEl.dataset.value = "0";
      }
      if (itemsCountBadge) itemsCountBadge.textContent = "0 ITEMS";
      if (payBtn) payBtn.disabled = true;
      recalcTotals();
      return;
    }

    if (payBtn) payBtn.disabled = false;
    renderCartItems();
  }

  function renderCartItems() {
    if (!itemsContainer) return;
    itemsContainer.innerHTML = "";

    let calculatedSubtotal = 0;
    let totalQty = 0;

    cartItems.forEach((item) => {
      const itemPrice = Number(item.price || 0);
      const qty = Number(item.quantity || 1);
      const rowTotal = itemPrice * qty;
      const originalRowTotal = item.originalPrice != null
        ? Number(item.originalPrice) * qty
        : null;
      calculatedSubtotal += rowTotal;
      totalQty += qty;

      const imgSrc =
        item.image || item.images?.[0] || "/images/placeholder-product.jpg";

      const row = document.createElement("div");
      row.className = "co-item-row";
      row.dataset.id = item._id || item.productId;

      row.innerHTML = `
        <div class="co-item-thumb">
          <img src="${escapeHTML(imgSrc)}" alt="${escapeHTML(item.productName)}" onerror="this.src='https://placehold.co/100x100/191b23/adc6ff?text=RC+CAR'">
          ${qty > 1 ? `<span class="co-item-qty-badge">${qty}</span>` : ""}
        </div>
        <div class="co-item-details">
          <h3 class="co-item-title">${escapeHTML(item.productName)}</h3>
          <p class="co-item-sub">${escapeHTML(item.description || item.chassisMaterial || "Precision RC Model")}</p>
          <span class="co-item-tag">QTY: ${qty}</span>
        </div>
        <div class="co-item-pricing">
          ${originalRowTotal != null ? `<s class="co-item-original-price">${fmtINR(originalRowTotal)}</s>` : ""}
          <span class="co-item-final-price">${fmtINR(rowTotal)}</span>
        </div>
      `;

      itemsContainer.appendChild(row);
    });

    subtotal = calculatedSubtotal;
    if (subtotalEl) {
      subtotalEl.textContent = fmtINR(subtotal);
      subtotalEl.dataset.value = subtotal;
    }

    if (itemsCountBadge) {
      itemsCountBadge.textContent = `${totalQty} ${totalQty === 1 ? "ITEM" : "ITEMS"}`;
    }

    recalcTotals();
  }

  // ---------- 3. Shipping Method Handling ----------
  const shippingRadios = document.querySelectorAll(
    'input[name="shippingMethod"]',
  );
  shippingRadios.forEach((radio) => {
    radio.addEventListener("change", (e) => {
      document
        .querySelectorAll(".co-ship-option")
        .forEach((opt) => opt.classList.remove("active"));
      e.target.closest(".co-ship-option")?.classList.add("active");

      isPriorityShipping = e.target.value === "priority";
      if (isPriorityShipping) {
        shippingFee = appliedCoupon === "OGSPEED" ? 0 : 149;
      } else {
        shippingFee = 0;
      }

      recalcTotals();
    });
  });

  // ---------- 4. Payment Method Toggle ----------
  const paymentMethodBoxes = document.querySelectorAll(".co-pay-method");
  const paymentRadios = document.querySelectorAll('input[name="payment"]');

  paymentRadios.forEach((radio) => {
    radio.addEventListener("change", (e) => {
      selectedPaymentMethod = e.target.value;
      console.log("selected method :", selectedPaymentMethod)

      paymentMethodBoxes.forEach((box) => {
        const isCurrent = box.dataset.method === selectedPaymentMethod;
        box.classList.toggle("active", isCurrent);
        const body = box.querySelector(".co-pay-method-body");
        if (body) {
          body.style.display = isCurrent ? "block" : "none";
        }
      });

      updatePayButtonLabel();
    });
  });

  function getCheckoutCartItems() {
    return cartItems.map((item) => ({
      productId: item.productId,
      quantity: Number(item.quantity),
      color: item.color,
      scale: item.scale,
      stock : item.stock
    }));
  }

  async function postCheckoutOrder(payload) {
    const response = await fetch("/checkout/create-order", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: JSON.stringify(payload),
    });
    const data = await response.json();

    if (!response.ok || !data?.success) {
      throw new Error(data?.message || "Could not create order.");
    }

    return data;
  }

  async function createWalletCheckoutOrder(payload) {
    const data = await postCheckoutOrder({
      ...payload,
      paymentMethod: "wallet",
    });

    if (!data.redirect) {
      throw new Error("Wallet order response is missing a redirect.");
    }

    return data;
  }

  async function createRazorpayCheckoutOrder(payload) {
    const data = await postCheckoutOrder({
      ...payload,
      paymentMethod: "razorpay",
    });

    if (!data.orderId || !data.key || data.amount == null) {
      throw new Error("Razorpay order details are missing. Please try again.");
    }

    return data;
  }

  function updatePayButtonLabel() {
    if (!payBtnLabel) return;
    const finalTotal = getFinalTotal();

    if (selectedPaymentMethod === "razorpay") {
      payBtnLabel.textContent = `PROCEED TO PAY ${fmtINR(finalTotal)}`;
    } else if (selectedPaymentMethod === "cod") {
      payBtnLabel.textContent = `PLACE ORDER WITH COD (${fmtINR(finalTotal)})`;
    } else if (selectedPaymentMethod === "wallet") {
      payBtnLabel.textContent = `PAY FROM WALLET ${fmtINR(finalTotal)}`;
    }
  }

  // ---------- 5. Totals Calculation ----------
  function getFinalTotal() {
    return Math.max(subtotal + shippingFee - discountAmount + taxAmount, 0);
  }

  function recalcTotals() {
    if (finalTotalEl) {
      const finalTotal = getFinalTotal();
      finalTotalEl.textContent = fmtINR(finalTotal);
      finalTotalEl.dataset.value = finalTotal;
    }

    if (shippingEl) {
      if (shippingFee === 0) {
        shippingEl.innerHTML = '<span class="co-badge-free">FREE</span>';
      } else {
        shippingEl.textContent = fmtINR(shippingFee);
      }
      shippingEl.dataset.value = shippingFee;
    }

    if (taxEl) {
      taxEl.textContent = fmtINR(taxAmount);
      taxEl.dataset.value = taxAmount;
    }

    if (discountRow) {
      if (appliedCoupon && discountAmount > 0) {
        discountRow.hidden = false;
        if (discountAmountEl)
          discountAmountEl.textContent = "- " + fmtINR(discountAmount);
        if (discountLabelEl) discountLabelEl.textContent = `(${appliedCoupon})`;
      } else {
        discountRow.hidden = true;
      }
    }

    if (savingsBanner && savingsText) {
      const totalSavings =
        discountAmount +
        (isPriorityShipping && appliedCoupon === "OGSPEED" ? 149 : 0);
      if (totalSavings > 0) {
        savingsBanner.hidden = false;
        savingsText.textContent = fmtINR(totalSavings);
      } else {
        savingsBanner.hidden = true;
      }
    }

    updatePayButtonLabel();
  }

  // ---------- 6. Coupon System ----------
  function openCouponDrawer() {
    if (!couponDrawerOverlay) return;
    couponDrawerOverlay.classList.add("show");
    couponDrawerOverlay.setAttribute("aria-hidden", "false");
    viewCouponsBtn?.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    couponDrawer?.focus();
  }

  function closeCouponDrawer() {
    if (!couponDrawerOverlay) return;
    couponDrawerOverlay.classList.remove("show");
    couponDrawerOverlay.setAttribute("aria-hidden", "true");
    viewCouponsBtn?.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    viewCouponsBtn?.focus();
  }

  viewCouponsBtn?.addEventListener("click", openCouponDrawer);
  closeCouponDrawerBtn?.addEventListener("click", closeCouponDrawer);
  couponDrawerOverlay?.addEventListener("click", (event) => {
    if (event.target === couponDrawerOverlay) closeCouponDrawer();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && couponDrawerOverlay?.classList.contains("show")) {
      closeCouponDrawer();
    }
  });

  document
    .querySelectorAll(".co-quick-pill, .co-coupon-use-btn")
    .forEach((btn) => {
      btn.addEventListener("click", () => {
        const code = btn.dataset.code || btn.closest(".co-coupon-offer")?.dataset.code;
        if (code && discountInput) {
          discountInput.value = code;
          discountInput.dispatchEvent(new Event("input", { bubbles: true }));
          closeCouponDrawer();
          discountInput.focus();
        }
      });
    });

  discountInput?.addEventListener("input", () => {
    const enteredCode = discountInput.value.trim().toUpperCase();
    if (appliedCoupon && enteredCode !== appliedCoupon) {
      appliedCoupon = null;
      discountAmount = 0;
      if (isPriorityShipping) shippingFee = 149;
      recalcTotals();
    }
  });

  async function applyCoupon() {
    const code = discountInput?.value.trim().toUpperCase();
    if (!code) {
      notify("Please enter a coupon code", "error");
      return;
    }

    if (applyBtn) applyBtn.disabled = true;

    try {
      const offer = Array.from(
        couponList?.querySelectorAll(".co-coupon-offer") || [],
      ).find((item) => item.dataset.code?.trim().toUpperCase() === code);

      if (!offer) throw new Error("This coupon is not available for your order");

      const discountType = offer.dataset.discountType;
      const discountValue = Number(offer.dataset.discountValue);
      const minOrder = Number(offer.dataset.minOrder || 0);
      const maxOrder = Number(offer.dataset.maxOrder || Number.POSITIVE_INFINITY);

      if (!Number.isFinite(discountValue) || discountValue <= 0) {
        throw new Error("This coupon has an invalid discount");
      }
      if (subtotal < minOrder || (maxOrder > 0 && subtotal > maxOrder)) {
        throw new Error("Your order does not meet this coupon's requirements");
      }

      let calculatedDiscount;
      if (discountType === "percentage") {
        calculatedDiscount = (subtotal * discountValue) / 100;
      } else if (discountType === "fixed") {
        calculatedDiscount = discountValue;
      } else {
        throw new Error("This coupon has an unsupported discount type");
      }
      calculatedDiscount = Math.min(calculatedDiscount, subtotal);

      appliedCoupon = code;
      discountAmount = calculatedDiscount;
      recalcTotals();
      notify("Coupon applied successfully!", "success");
    } catch (err) {
      notify(err.message || "Unable to apply coupon", "error");
    } finally {
      if (applyBtn) applyBtn.disabled = false;
    }
  }

  applyBtn?.addEventListener("click", applyCoupon);
  discountInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      applyCoupon();
    }
  });

  // ---------- 7. Address Selection & Card Management ----------
  function initAddressSelection() {
    const cards = addressList?.querySelectorAll(".co-address-card");
    if (!cards || cards.length === 0) {
      if (addressEmpty) addressEmpty.hidden = false;
      return;
    }

    if (addressEmpty) addressEmpty.hidden = true;

    cards.forEach((card) => {
      card.addEventListener("click", (e) => {
        // Don't trigger if edit button was clicked
        if (e.target.closest(".co-addr-edit-btn")) return;

        cards.forEach((c) => {
          c.classList.remove("selected");
          const radio = c.querySelector('input[type="radio"]');
          if (radio) radio.checked = false;
        });

        card.classList.add("selected");
        const radio = card.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;

        selectedAddressId = card.dataset.addressId;
      });

      // Edit Button
      const editBtn = card.querySelector(".co-addr-edit-btn");
      editBtn?.addEventListener("click", (e) => {
        e.stopPropagation();
        openAddressModal("edit", {
          id: card.dataset.addressId,
          name: card.dataset.name,
          phoneNumber: card.dataset.phone,
          addressLine: card.dataset.addressLine,
          city: card.dataset.city,
          district: card.dataset.district,
          state: card.dataset.state,
          pincode: card.dataset.pincode,
          label: card.dataset.label,
          isDefault: card.dataset.isDefault === "true",
        });
      });
    });

    // Set initial selected address
    const activeCard =
      addressList.querySelector(".co-address-card.selected") || cards[0];
    if (activeCard) {
      activeCard.classList.add("selected");
      const radio = activeCard.querySelector('input[type="radio"]');
      if (radio) radio.checked = true;
      selectedAddressId = activeCard.dataset.addressId;
    }
  }

  // ---------- 8. Address Modal (Add / Edit) ----------
  function openAddressModal(mode = "add", data = null) {
    if (!addressModalOverlay) return;
    if (addressModalError) {
      addressModalError.textContent = "";
      addressModalError.hidden = true;
    }

    clearModalErrors();

    if (mode === "edit" && data) {
      if (addressModalTitle)
        addressModalTitle.textContent = "EDIT DELIVERY ADDRESS";
      if (addressIdInput) addressIdInput.value = data.id || "";
      if (addrFullName) addrFullName.value = data.name || "";
      if (addrPhone) addrPhone.value = data.phoneNumber || "";
      if (addrLine1) addrLine1.value = data.addressLine || "";
      if (districtInput) districtInput.value = data.district || "";
      if (addrCity) addrCity.value = data.city || "";
      if (addrState) addrState.value = data.state || "";
      if (addrPincode) addrPincode.value = data.pincode || "";
      if (addrLabel) addrLabel.value = data.label || "HOME";
      if (addrIsDefault) addrIsDefault.checked = Boolean(data.isDefault);
    } else {
      if (addressModalTitle)
        addressModalTitle.textContent = "ADD NEW DELIVERY ADDRESS";
      addressForm?.reset();
      if (addressIdInput) addressIdInput.value = "";
      if (addrIsDefault) addrIsDefault.checked = true;
    }

    addressModalOverlay.classList.add("show");
    document.body.style.overflow = "hidden";
    addrFullName?.focus();
  }

  function closeAddressModal() {
    if (!addressModalOverlay) return;
    addressModalOverlay.classList.remove("show");
    document.body.style.overflow = "";
  }

  function clearModalErrors() {
    if (!addressForm) return;
    addressForm
      .querySelectorAll(".field-error-msg")
      .forEach((el) => (el.textContent = ""));
    addressForm
      .querySelectorAll(".co-input")
      .forEach((el) => el.classList.remove("field-invalid"));
  }

  openAddAddrBtn?.addEventListener("click", () => openAddressModal("add"));
  emptyAddBtn?.addEventListener("click", () => openAddressModal("add"));
  addressModalCloseBtn?.addEventListener("click", closeAddressModal);
  addressModalCancelBtn?.addEventListener("click", closeAddressModal);

  addressModalOverlay?.addEventListener("click", (e) => {
    if (e.target === addressModalOverlay) closeAddressModal();
  });

  // Phone & Pincode restrict to digits
  addrPhone?.addEventListener("input", () => {
    addrPhone.value = addrPhone.value.replace(/\D/g, "").slice(0, 10);
  });
  addrPincode?.addEventListener("input", () => {
    addrPincode.value = addrPincode.value.replace(/\D/g, "").slice(0, 6);
  });

  // Modal Form Submission
  addressForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearModalErrors();

    const name = addrFullName?.value.trim();
    const phone = addrPhone?.value.trim();
    const line1 = addrLine1?.value.trim();
    const dist = districtInput?.value.trim();
    const city = addrCity?.value.trim();
    const state = addrState?.value.trim();
    const pin = addrPincode?.value.trim();
    const label = addrLabel?.value || "HOME";
    const editId = addressIdInput?.value.trim();

    let hasError = false;

    if (!name || name.length < 2) {
      document.getElementById("err-addrFullName").textContent =
        "Please enter full name";
      addrFullName?.classList.add("field-invalid");
      hasError = true;
    }

    if (!phone || !/^[6-9]\d{9}$/.test(phone)) {
      document.getElementById("err-addrPhone").textContent =
        "Please enter a valid 10-digit mobile number";
      addrPhone?.classList.add("field-invalid");
      hasError = true;
    }

    if (!line1 || line1.length < 5) {
      document.getElementById("err-addrLine1").textContent =
        "Address line must be at least 5 characters";
      addrLine1?.classList.add("field-invalid");
      hasError = true;
    }

    if (!dist) {
      document.getElementById("err-district").textContent =
        "Please enter district";
      districtInput?.classList.add("field-invalid");
      hasError = true;
    }

    if (!city) {
      document.getElementById("err-addrCity").textContent = "Please enter city";
      addrCity?.classList.add("field-invalid");
      hasError = true;
    }

    if (!state) {
      document.getElementById("err-addrState").textContent =
        "Please enter state";
      addrState?.classList.add("field-invalid");
      hasError = true;
    }

    if (!pin || !/^\d{6}$/.test(pin)) {
      document.getElementById("err-addrPincode").textContent =
        "Please enter a valid 6-digit pincode";
      addrPincode?.classList.add("field-invalid");
      hasError = true;
    }

    if (hasError) return;

    let savedAddress;
    try {
      const response = await fetch("/add/address", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: editId || undefined,
          name,
          phoneNumber: phone,
          addressLine: line1,
          district: dist,
          city,
          state,
          pincode: pin,
          label,
          isDefault: addrIsDefault?.checked || false,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success || !result.address) {
        throw new Error(result.message || "Unable to save address");
      }
      savedAddress = result.address;
    } catch (err) {
      if (addressModalError) {
        addressModalError.textContent =
          err.message || "Unable to save address. Please try again.";
        addressModalError.hidden = false;
      }
      notify(err.message || "Unable to save delivery address", "error");
      return;
    }

    const newAddrId = String(savedAddress._id);
    const savedIsDefault = Boolean(savedAddress.isDefault);
    if (savedIsDefault) {
      addressList?.querySelectorAll(".co-address-card").forEach((card) => {
        card.dataset.isDefault = "false";
      });
    }

    // Update or Insert in DOM
    if (editId) {
      const existingCard = addressList?.querySelector(
        `[data-address-id="${editId}"]`,
      );
      if (existingCard) {
        existingCard.dataset.name = name;
        existingCard.dataset.phone = phone;
        existingCard.dataset.addressLine = line1;
        existingCard.dataset.district = dist;
        existingCard.dataset.city = city;
        existingCard.dataset.state = state;
        existingCard.dataset.pincode = pin;
        existingCard.dataset.label = label;
        existingCard.dataset.isDefault = String(savedIsDefault);

        existingCard.querySelector(".co-addr-label-tag").textContent = label;
        existingCard.querySelector(".co-addr-name").textContent = name;
        existingCard.querySelector(".co-addr-text").textContent =
          `${line1}, ${city}, ${dist}, ${state} - ${pin}`;
        existingCard.querySelector(".co-addr-phone").innerHTML =
          `<span class="material-symbols-outlined">phone_iphone</span> +91 ${phone}`;
      }
    } else {
      // Uncheck all existing
      addressList?.querySelectorAll(".co-address-card").forEach((c) => {
        c.classList.remove("selected");
        const r = c.querySelector('input[type="radio"]');
        if (r) r.checked = false;
      });

      const newCard = document.createElement("div");
      newCard.className = "co-address-card selected";
      newCard.dataset.addressId = newAddrId;
      newCard.dataset.isDefault = String(savedIsDefault);
      newCard.dataset.name = name;
      newCard.dataset.phone = phone;
      newCard.dataset.addressLine = line1;
      newCard.dataset.district = dist;
      newCard.dataset.city = city;
      newCard.dataset.state = state;
      newCard.dataset.pincode = pin;
      newCard.dataset.label = label;

      newCard.innerHTML = `
        <div class="co-addr-top">
          <label class="co-addr-radio-label">
            <input type="radio" name="co-selected-address" value="${newAddrId}" checked>
            <span class="co-radio-dot"></span>
            <span class="co-addr-label-tag">${escapeHTML(label)}</span>
          </label>
          <button type="button" class="co-addr-edit-btn" data-edit-id="${newAddrId}" aria-label="Edit address">
            <span class="material-symbols-outlined">edit</span>
          </button>
        </div>
        <div class="co-addr-content">
          <p class="co-addr-name">${escapeHTML(name)}</p>
          <p class="co-addr-text">${escapeHTML(line1)}, ${escapeHTML(city)}, ${escapeHTML(dist)}, ${escapeHTML(state)} - ${escapeHTML(pin)}</p>
          <p class="co-addr-phone"><span class="material-symbols-outlined">phone_iphone</span> +91 ${escapeHTML(phone)}</p>
        </div>
      `;

      addressList?.appendChild(newCard);
      selectedAddressId = newAddrId;
    }

    closeAddressModal();
    initAddressSelection();
    notify("Delivery address saved!", "success");
  });

  console.log("selectedPaymentMethod : ", selectedPaymentMethod)

  // ---------- 9. Pay Now / Place Order Action ----------
  payBtn?.addEventListener("click", async () => {
    // 1. Validate Contact
    if (!validateContact()) {
      contactInput?.focus();
      notify("Please provide a valid contact email or phone number", "error");
      return;
    }

    // 2. Validate Selected Address
    const selectedCard = addressList?.querySelector(
      ".co-address-card.selected",
    );
    if (!selectedCard) {
      notify("Please select or add a delivery address", "error");
      openAddressModal("add");
      return;
    }
    const contactValue = contactInput?.value.trim() || selectedCard.dataset.phone || "";

    const originalText = payBtnLabel.textContent;

    payBtn.disabled = true;
    payBtnLabel.textContent = "PROCESSING ORDER...";

    try {
      // If Cash On Delivery
      if (selectedPaymentMethod === "cod") {
        try {
          const res = await fetch("/checkout/create-order", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Requested-With": "XMLHttpRequest",
            },
            body: JSON.stringify({
              addressId: selectedCard.dataset.addressId,
              paymentMethod: "cod",
              cartItems: getCheckoutCartItems(),
              coupon: appliedCoupon || null,
              amount: getFinalTotal(),
              totalAmount: getFinalTotal(),
              newsletter: newsCheck?.checked || false,
            }),
          });

          const data = await res.json()

          if (!res.ok || !data.success) {
            throw new Error(data.message || "Could not create order");
          };

          window.location.href = data.redirect;
          return 
        } catch (e) {
          notify(e.message || "Unable to place COD order", "error");
          resetPayBtn();
          return;
        }

        notify("Order placed successfully via Cash on Delivery!", "success");
        setTimeout(() => {
          window.location.href = "/home";
        }, 1500);
        return;
      }

      const checkoutPayload = {
        contact: contactValue,
        newsletter: newsCheck?.checked || false,
        addressId: selectedCard.dataset.addressId,
        cartItems: getCheckoutCartItems(),
        coupon: appliedCoupon || null,
        amount: getFinalTotal(),
        totalAmount: getFinalTotal(),
      };

      if (selectedPaymentMethod === "wallet") {
        const walletOrder = await createWalletCheckoutOrder(checkoutPayload);
        window.location.href = walletOrder.redirect;
        return;
      }

      const orderData = await createRazorpayCheckoutOrder(checkoutPayload);
      console.log("Razorpay Order Data:", orderData);

      // If Razorpay SDK is available and backend responded
      if (typeof Razorpay !== "undefined") {
        const rzp = new Razorpay({
          key: orderData.key,
          amount: orderData.amount,
          currency: orderData.currency || "INR",
          name: "OG_CARS PERFORMANCE",
          description: "High Performance RC Hardware Checkout",
          order_id: orderData.orderId,
          prefill: {
            email: contactValue.includes("@")
              ? contactValue
              : "",
            contact: !contactValue.includes("@")
              ? contactValue
              : "",
          },
          theme: { color: "#adc6ff" },
          handler: async (response) => {
            try {
              const verify = await fetch("/user/checkout/verify-payment", {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Requested-With": "XMLHttpRequest",
                },
                body: JSON.stringify({
                  orderId: orderData.orderId,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  addressId : orderData.addressId,
                  cartItems : orderData.cartItems,
                  paymentMethod : orderData.paymentMethod,
                  totalAmount : orderData.totalAmount,
                  cartId : orderData.cartId
                }),
              });
              const result = await verify.json();

              if(!verify.ok || !result.success) {
                if (result?.redirect) {
                  window.location.href = result.redirect;
                  return;
                }
                throw new Error(
                  result.message || "Payment verification failed. Please contact support."
                )
              }

              window.location.href = result.redirect;
            } catch (err) {
              notify("Payment verification could not be completed. Please contact support.", "error");
              resetPayBtn();
            }
          },
          modal: {
            ondismiss: () => {
              notify("Payment cancelled", "error");
              resetPayBtn();
            },
          },
        });

        rzp.on("payment.failed", async (resp) => {
          const failedOrderId = resp?.error?.metadata?.order_id || orderData.orderId;
          const failedPaymentId = resp?.error?.metadata?.payment_id || null;
          try {
            await fetch("/user/checkout/payment-failed", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Requested-With": "XMLHttpRequest",
              },
              body: JSON.stringify({
                orderId: orderData.orderId,
                razorpay_order_id: failedOrderId,
                razorpay_payment_id: failedPaymentId,
              }),
            });
          } catch (err) {
            console.error("Failed to record failed payment:", err);
          }
          window.location.href = `/user/paymentFailed?orderId=${encodeURIComponent(orderData.orderId)}`;
        });

        rzp.open();
      } else {
        throw new Error("Razorpay checkout could not be loaded. Please refresh and try again.");
      }
    } catch (err) {
      notify(err.message || "An error occurred during checkout", "error");
      resetPayBtn();
    }

    function resetPayBtn() {
      if (payBtn) payBtn.disabled = false;
      updatePayButtonLabel();
    }
  });

  // ---------- Initialize ----------
  loadCartData();
  initAddressSelection();
  recalcTotals();
});
