// ===========================================================
// HYPER_RC | Single Product Page — Gallery, Options, Cart
// ===========================================================

document.addEventListener("DOMContentLoaded", () => {
  // ---------- Gallery ----------
  const mainImg = document.getElementById("pdp-main-img");
  const thumbRow = document.getElementById("pdp-thumb-row");

  const zoomContainer = document.getElementById("pdp-zoom-container");
  const zoomBtn = document.getElementById("pdp-zoom-btn");
  let isZoomSelected = false;

  // ---------- Toast ----------
function showToast(message, type = "error", actionHTML = "") {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.setAttribute("role", "status");
    container.setAttribute("aria-live", "polite");
    document.body.appendChild(container);
  }

  const icons = { error: "error", success: "check_circle", info: "info", warning: "warning" };

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;

  const icon = document.createElement("span");
  icon.className = "material-symbols-outlined toast-icon";
  icon.textContent = icons[type] || "info";

  const text = document.createElement("span");
  text.className = "toast-text";
  text.textContent = message; // textContent = safe against XSS

  toast.append(icon, text);

  if (actionHTML) {
    const action = document.createElement("a");
    action.className = "toast-action";
    action.href = "/mainCart";
    action.textContent = "VIEW CART";
    toast.appendChild(action);
  }

  const close = document.createElement("button");
  close.className = "toast-close";
  close.setAttribute("aria-label", "Dismiss");
  close.innerHTML = '<span class="material-symbols-outlined">close</span>';
  close.addEventListener("click", () => dismiss());
  toast.appendChild(close);

  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("show"));

  const timer = setTimeout(dismiss, 4500);
  function dismiss() {
    clearTimeout(timer);
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 250);
  }
}

  function setZoomOrigin(clientX, clientY) {
    if (!zoomContainer || !mainImg) return;
    const rect = zoomContainer.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const xPercent = Math.min(100, Math.max(0, ((clientX - rect.left) / rect.width) * 100));
    const yPercent = Math.min(100, Math.max(0, ((clientY - rect.top) / rect.height) * 100));
    mainImg.style.transformOrigin = `${xPercent}% ${yPercent}%`;
  }

  function applyZoomState(active) {
    isZoomSelected = Boolean(active);
    zoomContainer?.classList.toggle("zoom-active", isZoomSelected);

    if (zoomBtn) {
      zoomBtn.classList.toggle("active", isZoomSelected);
      zoomBtn.setAttribute("aria-pressed", String(isZoomSelected));
      zoomBtn.setAttribute("aria-label", isZoomSelected ? "Exit zoom" : "Select zoom");

      const icon = zoomBtn.querySelector(".material-symbols-outlined");
      const label = zoomBtn.querySelector(".pdp-zoom-btn-text");
      if (icon) icon.textContent = isZoomSelected ? "zoom_out" : "zoom_in";
      if (label) label.textContent = isZoomSelected ? "Exit Zoom" : "Select Zoom";
    }

    if (mainImg) {
      if (isZoomSelected) {
        mainImg.style.transform = "scale(2)";
      } else {
        mainImg.style.transform = "scale(1)";
        mainImg.style.transformOrigin = "center center";
      }
    }
  }

  if (zoomContainer && mainImg) {
    zoomBtn?.addEventListener("click", (event) => {
      event.stopPropagation();
      applyZoomState(!isZoomSelected);
    });

    zoomContainer.addEventListener("mousemove", (event) => {
      if (!isZoomSelected) return;
      setZoomOrigin(event.clientX, event.clientY);
      mainImg.style.transform = "scale(2)";
    });

    zoomContainer.addEventListener(
      "touchmove",
      (event) => {
        if (!isZoomSelected || !event.touches[0]) return;
        setZoomOrigin(event.touches[0].clientX, event.touches[0].clientY);
        mainImg.style.transform = "scale(2)";
      },
      { passive: true },
    );

    zoomContainer.addEventListener("click", (event) => {
      if (event.target.closest("#pdp-zoom-btn")) return;
      if (isZoomSelected) {
        applyZoomState(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && isZoomSelected) {
        applyZoomState(false);
      }
    });
  }

  if (thumbRow && mainImg) {
    thumbRow.querySelectorAll(".pdp-thumb").forEach((thumb) => {
      thumb.addEventListener("click", () => {
        thumbRow
          .querySelectorAll(".pdp-thumb")
          .forEach((t) => t.classList.remove("active"));
        thumb.classList.add("active");

        mainImg.style.opacity = "0";
        setTimeout(() => {
          mainImg.src = thumb.dataset.img;
          mainImg.style.transformOrigin = "center center";
          mainImg.style.transform = isZoomSelected ? "scale(2)" : "scale(1)";
          mainImg.style.opacity = "1";
        }, 120);
      });
    });
  }

  // ---------- Variant & Stock Helpers ----------
  function getSelectedVariant() {
    const container = document.querySelector(".pdp-color-row");
    if (!container) return null;
    let variants = [];
    try {
      variants = JSON.parse(container.dataset.variants || "[]");
    } catch {
      variants = [];
    }

    const activeColorSwatch = document.querySelector(".pdp-color-swatch.active");
    const activeScalePill = document.querySelector(".pdp-pill[data-scale].active:not([hidden])") ||
                            document.querySelector(".pdp-pill[data-scale].active");

    const selectedColor = activeColorSwatch ? activeColorSwatch.dataset.color : null;
    const selectedScale = activeScalePill ? activeScalePill.dataset.scale : null;

    if (!variants.length) return null;

    return variants.find((v) => {
      const matchColor = !selectedColor || String(v.color || "").trim().toLowerCase() === String(selectedColor).trim().toLowerCase();
      const matchScale = !selectedScale || String(v.scale || "").trim().toLowerCase() === String(selectedScale).trim().toLowerCase();
      return matchColor && matchScale;
    }) || null;
  }

  function getVariantStock(variant) {
    if (!variant || variant.stock == null) return 0;
    const s = Number(variant.stock);
    return Number.isFinite(s) ? s : 0;
  }

  const stockMsgEl = document.getElementById("pdp-stock-msg");

  function setStockMessage(message, { isError = false, pulse = false } = {}) {
    if (!stockMsgEl) return;
    stockMsgEl.innerHTML = "";
    const icon = document.createElement("span");
    icon.className = "material-symbols-outlined";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = isError ? "error" : "info";
    const text = document.createElement("span");
    text.textContent = message;
    stockMsgEl.append(icon, text);
    stockMsgEl.classList.toggle("is-error", isError);
    stockMsgEl.hidden = false;
    if (pulse) {
      stockMsgEl.classList.remove("is-pulsing");
      void stockMsgEl.offsetWidth;
      stockMsgEl.classList.add("is-pulsing");
    }
  }

  function clearStockMessage() {
    if (!stockMsgEl) return;
    stockMsgEl.hidden = true;
    stockMsgEl.classList.remove("is-error", "is-pulsing");
    stockMsgEl.textContent = "";
  }

  function getMaxAllowedQty() {
    const selectedVariant = getSelectedVariant();
    const availableStock = selectedVariant ? getVariantStock(selectedVariant) : MAX_PRODUCT_QTY;
    return {
      availableStock,
      maxAllowed: availableStock > 0 ? Math.min(MAX_PRODUCT_QTY, availableStock) : 0,
    };
  }

  function syncQtyLimitState({ pulse = false, showLimitToast = false } = {}) {
    const { availableStock, maxAllowed } = getMaxAllowedQty();
    const qtyInputEl = document.getElementById("pdp-qty-input");
    const qtyMinusEl = document.getElementById("pdp-qty-minus");
    const qtyPlusEl = document.getElementById("pdp-qty-plus");
    if (!qtyInputEl || availableStock <= 0) {
      clearStockMessage();
      return;
    }

    const currentQty = Math.min(maxAllowed, Math.max(1, Number.parseInt(qtyInputEl.value, 10) || 1));
    const atLimit = currentQty >= maxAllowed;

    if (qtyMinusEl) {
      qtyMinusEl.disabled = currentQty <= 1;
    }
    if (qtyPlusEl) {
      qtyPlusEl.disabled = false;
      qtyPlusEl.classList.toggle("is-limit", atLimit);
      qtyPlusEl.setAttribute("aria-disabled", String(atLimit));
    }

    if (atLimit) {
      const msg =
        availableStock < MAX_PRODUCT_QTY
          ? `Only ${availableStock} available in stock`
          : `Maximum ${MAX_PRODUCT_QTY} quantity allowed per product`;
      setStockMessage(msg, { pulse });
      if (showLimitToast) {
        showToast(
          availableStock < MAX_PRODUCT_QTY
            ? `Only ${availableStock} available in stock.`
            : `You can select up to ${MAX_PRODUCT_QTY} of this product.`,
          "warning"
        );
      }
    } else {
      clearStockMessage();
    }
  }

  function updateStockUI() {
    const selectedVariant = getSelectedVariant();
    const stock = getVariantStock(selectedVariant);
    const isOutOfStock = !selectedVariant || stock <= 0;

    const addCartBtn = document.getElementById("pdp-add-cart");
    const buyNowBtn = document.getElementById("pdp-buy-now");
    const qtyBox = document.getElementById("pdp-qty-box") || document.querySelector(".pdp-qty-box");
    const qtyInput = document.getElementById("pdp-qty-input");
    const qtyMinus = document.getElementById("pdp-qty-minus");
    const qtyPlus = document.getElementById("pdp-qty-plus");

    if (addCartBtn) {
      const label = addCartBtn.querySelector(".btn-inner");
      if (isOutOfStock) {
        addCartBtn.disabled = true;
        addCartBtn.classList.add("out-of-stock", "stock-out");
        addCartBtn.setAttribute("aria-disabled", "true");
        if (label) {
          label.textContent = "OUT OF STOCK";
        }
      } else {
        addCartBtn.disabled = false;
        addCartBtn.classList.remove("out-of-stock", "stock-out");
        addCartBtn.removeAttribute("aria-disabled");
        if (label) {
          label.textContent = "ADD TO CART";
        }
      }
    }

    if (buyNowBtn) {
      buyNowBtn.disabled = isOutOfStock;
      if (isOutOfStock) {
        buyNowBtn.classList.add("out-of-stock", "stock-out");
        buyNowBtn.setAttribute("aria-disabled", "true");
      } else {
        buyNowBtn.classList.remove("out-of-stock", "stock-out");
        buyNowBtn.removeAttribute("aria-disabled");
      }
    }

    if (qtyBox) {
      if (isOutOfStock) {
        qtyBox.classList.add("disabled");
        if (qtyInput) qtyInput.disabled = true;
        if (qtyMinus) qtyMinus.disabled = true;
        if (qtyPlus) {
          qtyPlus.disabled = true;
          qtyPlus.classList.remove("is-limit");
        }
        clearStockMessage();
      } else {
        qtyBox.classList.remove("disabled");
        if (qtyInput) {
          qtyInput.disabled = false;
          const maxAllowed = Math.min(MAX_PRODUCT_QTY, Math.max(1, stock));
          qtyInput.max = maxAllowed;
          if (Number(qtyInput.value) > maxAllowed) {
            qtyInput.value = maxAllowed;
          }
        }
        if (qtyMinus) qtyMinus.disabled = false;
        if (qtyPlus) qtyPlus.disabled = false;
        syncQtyLimitState();
      }
    }
  }

  const qtyInput = document.getElementById("pdp-qty-input");
  const qtyMinus = document.getElementById("pdp-qty-minus");
  const qtyPlus = document.getElementById("pdp-qty-plus");
  const MAX_PRODUCT_QTY = 5;

  // ---------- Color Swatches ----------
  document.querySelectorAll(".pdp-color-swatch").forEach((swatch) => {
    swatch.addEventListener("click", () => {
      document
        .querySelectorAll(".pdp-color-swatch")
        .forEach((s) => s.classList.remove("active"));
      swatch.classList.add("active");

      const variants = JSON.parse(document.querySelector(".pdp-color-row")?.dataset.variants || "[]");
      const allowedScales = variants
        .filter((variant) => String(variant.color).trim().toLowerCase() === String(swatch.dataset.color).trim().toLowerCase())
        .map((variant) => variant.scale);

      const scaleButtons = document.querySelectorAll(".pdp-pill[data-scale]");
      scaleButtons.forEach((button) => {
        const isAllowed = allowedScales.includes(button.dataset.scale);
        button.hidden = !isAllowed;
        button.classList.remove("active");

        if (isAllowed) {
          const matchV = variants.find(
            (v) => String(v.color).trim().toLowerCase() === String(swatch.dataset.color).trim().toLowerCase() &&
                   String(v.scale).trim().toLowerCase() === String(button.dataset.scale).trim().toLowerCase()
          );
          const vStock = matchV && matchV.stock != null ? Number(matchV.stock) : 0;
          if (vStock <= 0) {
            button.classList.add("out-of-stock");
          } else {
            button.classList.remove("out-of-stock");
          }
        }
      });

      // Prefer first in-stock scale if available, else first visible scale
      const inStockScale = [...scaleButtons].find((b) => !b.hidden && !b.classList.contains("out-of-stock"));
      const firstAvailableScale = [...scaleButtons].find((button) => !button.hidden);
      const chosenScale = inStockScale || firstAvailableScale;
      chosenScale?.classList.add("active");

      updateStockUI();
    });
  });

  document.querySelector(".pdp-color-swatch.active")?.click();

  // ---------- Scale Pills ----------
  document.querySelectorAll(".pdp-pill[data-scale]").forEach((pill) => {
    pill.addEventListener("click", () => {
      document
        .querySelectorAll(".pdp-pill[data-scale]")
        .forEach((p) => p.classList.remove("active"));
      pill.classList.add("active");
      updateStockUI();
    });
  });

  // ---------- Quantity Stepper ----------

  function getQty() {
    if (!qtyInput) return 1;
    const { availableStock, maxAllowed } = getMaxAllowedQty();
    const limit = availableStock > 0 ? maxAllowed : MAX_PRODUCT_QTY;
    const parsedQty = Number.parseInt(qtyInput.value, 10);
    return Math.min(limit, Math.max(1, parsedQty || 1));
  }

  if (qtyMinus && qtyPlus && qtyInput) {
    qtyMinus.addEventListener("click", () => {
      qtyInput.value = Math.max(1, getQty() - 1);
      syncQtyLimitState();
    });
    qtyPlus.addEventListener("click", () => {
      const { availableStock, maxAllowed } = getMaxAllowedQty();
      if (availableStock <= 0) {
        showToast("This variant is currently out of stock.", "error");
        return;
      }
      const currentQty = getQty();
      if (currentQty >= maxAllowed) {
        qtyInput.value = maxAllowed;
        syncQtyLimitState({ pulse: true, showLimitToast: true });
        return;
      }
      qtyInput.value = currentQty + 1;
      syncQtyLimitState();
    });
    const normalizeQty = () => {
      const raw = Number.parseInt(qtyInput.value, 10);
      const { availableStock, maxAllowed } = getMaxAllowedQty();
      qtyInput.value = getQty();
      const exceeded = availableStock > 0 && Number.isFinite(raw) && raw > maxAllowed;
      syncQtyLimitState({ pulse: exceeded, showLimitToast: exceeded });
    };
    qtyInput.addEventListener("change", normalizeQty);
    qtyInput.addEventListener("input", () => {
      const digitsOnly = qtyInput.value.replace(/\D/g, "").slice(0, 2);
      if (qtyInput.value !== digitsOnly) qtyInput.value = digitsOnly;
      const { availableStock, maxAllowed } = getMaxAllowedQty();
      const numericVal = Number(digitsOnly);
      if (digitsOnly !== "" && availableStock > 0 && numericVal > maxAllowed) {
        qtyInput.value = maxAllowed;
        syncQtyLimitState({ pulse: true, showLimitToast: true });
      } else if (digitsOnly !== "" && numericVal >= 1) {
        syncQtyLimitState();
      }
    });
    qtyInput.addEventListener("blur", normalizeQty);
  }

  // Initial stock check
  updateStockUI();

  // ---------- Add to Cart / Buy Now ----------
  const addCartBtn = document.getElementById("pdp-add-cart");
  const buyNowBtn = document.getElementById("pdp-buy-now");
  const variantSelect = document.getElementById("pdp-variant-select");

  function getSelectedOptions() {
    const activeColor = document.querySelector(".pdp-color-swatch.active");
    const activeScale = document.querySelector("#scaleOptions .pdp-pill.active:not([hidden])") ||
                        document.querySelector("#scaleOptions .pdp-pill.active");

    return {
      quantity: qtyInput ? getQty() : 1,
      color: activeColor ? activeColor.dataset.color : null,
      scale: activeScale ? activeScale.dataset.scale : null,
      variant: variantSelect ? variantSelect.value : null,
    };
  }

  if (addCartBtn) {
    addCartBtn.addEventListener("click", async () => {
      const selectedVariant = getSelectedVariant();
      const stock = getVariantStock(selectedVariant);
      if (addCartBtn.disabled || stock <= 0 || addCartBtn.classList.contains("out-of-stock")) {
        showToast("This variant is currently out of stock.", "error");
        updateStockUI();
        return;
      }
      const productId = addCartBtn.dataset.productId;
      const options = getSelectedOptions();

      try {
        addCartBtn.disabled = true;
        const response = await fetch("/cart/add", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productId, ...options }),
        });
        
        const data = await response.json();
        console.log("cart/add response:", response.status, data);
        if (response.ok && data.success) {
          window.dispatchEvent(new CustomEvent("cart:updated"));
          addCartBtn.classList.add("added");
          const label = addCartBtn.querySelector(".btn-inner");
          const original = label.textContent;
          label.textContent = "ADDED ✓";
          setTimeout(() => {
            label.textContent = original;
            addCartBtn.classList.remove("added");
          }, 1500);

          // Open the cart drawer (defined in cart.js) so the user
          // immediately sees what they just added.
          if (window.HyperRCCart) {
            window.HyperRCCart.open();
          }
        } else {
          const msg = data.message || "Could not add to cart. Please try again.";
          setStockMessage(msg, { isError: true, pulse: true });
          showToast(
            msg,
            "error",
            data.code === "CART_LIMIT" ? "view-cart" : ""
          );
        }
      } catch (error) {
        console.log("add to cart failed:", error);
      } finally {
        updateStockUI();
      }
    });
  }

  // ---------- Wishlist Toggle (Main PDP + Related Products) ----------
  function syncWishlistButtonState(button, wishlisted) {
    button.classList.toggle("active", wishlisted);
    button.setAttribute("aria-pressed", String(wishlisted));
    button.setAttribute(
      "aria-label",
      wishlisted ? "Remove from wishlist" : "Add to wishlist",
    );

    const icon = button.querySelector(".material-symbols-outlined");
    if (icon) {
      icon.textContent = wishlisted ? "favorite" : "favorite_border";
    }

    const label = button.querySelector(".pdp-wishlist-label");
    if (label) {
      label.textContent = wishlisted ? "WISHLISTED" : "ADD TO WISHLIST";
    }
  }

  document.addEventListener("click", async (event) => {
    const wishlistBtn = event.target.closest(".pdp-wishlist-btn, .product-wishlist-btn");
    if (!wishlistBtn) return;

    const productId = wishlistBtn.dataset.productId;
    if (!productId) {
      showToast("Product ID is missing.", "error");
      return;
    }

    if (wishlistBtn.dataset.loading === "true") return;
    wishlistBtn.dataset.loading = "true";

    const isCurrentlyWishlisted = wishlistBtn.classList.contains("active");
    const url = isCurrentlyWishlisted
      ? `/wishlist/remove/${encodeURIComponent(productId)}`
      : "/wishlist/add";

    try {
      const response = await fetch(url, {
        method: isCurrentlyWishlisted ? "DELETE" : "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: isCurrentlyWishlisted ? undefined : JSON.stringify({ productId }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.success === false) {
        throw new Error(data.message || "Unable to update wishlist");
      }

      const nextWishlisted =
        typeof data.wishlisted === "boolean" ? data.wishlisted : !isCurrentlyWishlisted;

      document
        .querySelectorAll(".pdp-wishlist-btn, .product-wishlist-btn")
        .forEach((btn) => {
          if (btn.dataset.productId === productId) {
            syncWishlistButtonState(btn, nextWishlisted);
          }
        });

      window.dispatchEvent(
        new CustomEvent("wishlist:updated", {
          detail: Number.isFinite(Number(data.count)) ? { count: data.count } : undefined,
        }),
      );

      showToast(
        data.message ||
          (nextWishlisted ? "Product added to wishlist" : "Item removed from wishlist"),
        nextWishlisted ? "success" : "info",
      );
    } catch (error) {
      console.error("Wishlist toggle error:", error);
      showToast(error.message || "Unable to update wishlist", "error");
    } finally {
      wishlistBtn.dataset.loading = "false";
    }
  });

  if (buyNowBtn) {
    buyNowBtn.addEventListener("click", () => {
      const productId = buyNowBtn.dataset.productId;
      const options = getSelectedOptions();
      window.location.href = `/user/checkout?productId=${encodeURIComponent(
        productId,
      )}&qty=${options.quantity}`;
    });
  }
});
