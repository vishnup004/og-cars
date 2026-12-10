// ===========================================================
// OG_CARS | Cart Page — items, totals, suggestions
// ===========================================================
document.addEventListener("DOMContentLoaded", () => {
  // ---------- Element refs ----------
  const itemsEl = document.getElementById("cart-items");
  const emptyEl = document.getElementById("cart-empty");
  const tableHead = document.querySelector(".cart-table-head");
  const subtotalEl = document.getElementById("summary-subtotal");
  const shippingEl = document.getElementById("summary-shipping");
  const totalEl = document.getElementById("summary-total");
  const checkoutBtn = document.getElementById("checkout-btn");
  const navCartDot = document.getElementById("nav-cart-dot");
  const suggestGrid = document.getElementById("suggest-grid");

  const FREE_SHIPPING_ABOVE = 0; // set e.g. 5000 to charge shipping below that
  const SHIPPING_FEE = 0;
  const MAX_QTY = 5;

  function getTotalQuantity() {
  return cart.reduce(
    (total, item) => total + Number(item.quantity),
    0
  );
}

  // ---------- Helpers ----------
  const formatINR = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");

  function getItemPrice(item) {
    const regularPrice = Number(item.price);
    const discountPrice = Number(item.discountPrice);
    return item.offerStatus === "active"
      && item.discountPrice != null
      && Number.isFinite(discountPrice)
      && discountPrice >= 0
      && discountPrice < regularPrice
      ? discountPrice
      : regularPrice;
  }

  const escapeHTML = (str = "") =>
    String(str).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[c]);

  // ---------- State ----------
  let cart = [];

  function showToast(message, type = "warning") {
    if (typeof window.showToast === "function") {
      window.showToast(message, type);
      return;
    }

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
    text.textContent = message;

    const close = document.createElement("button");
    close.className = "toast-close";
    close.setAttribute("aria-label", "Dismiss");
    close.innerHTML = '<span class="material-symbols-outlined">close</span>';

    const dismiss = () => {
      clearTimeout(timer);
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 250);
    };
    close.addEventListener("click", dismiss);

    toast.append(icon, text, close);
    container.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add("show"));
    const timer = setTimeout(dismiss, 4500);
  }

  const DEMO_CART = [
    {
      _id: "demo-1",
      productId: "demo-p1",
      productName: "MJX 14210 V3 1/14 Hyper Go 4WD RTR",
      description: "Brushless High Speed RC Car | Indie",
      image: "",
      price: 24999,
      quantity: 1,
    },
    {
      _id: "demo-2",
      productId: "demo-p2",
      productName: "Turbo Racing C75 RTR 1/76",
      description: "2.4G RWD Mini Desktop Sports Car | Black",
      image: "",
      price: 12999,
      quantity: 1,
    },
  ];

  // ---------- Load cart ----------
  async function loadCart() {
    try {
      const res = await fetch("/cart", {
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      cart = data.items || [];
  } catch (err) {
      console.warn("Cart API unavailable:", err.message);
      cart = [];
    }
    renderCart();
  }

  // ---------- Render cart rows ----------
  function renderCart() {
    itemsEl.innerHTML = "";

    const isEmpty = cart.length === 0;
    emptyEl.hidden = !isEmpty;
    itemsEl.hidden = isEmpty;
    if (tableHead) tableHead.hidden = isEmpty;

    cart.forEach((item) => {
      const row = document.createElement("div");
      row.className = "cart-row";
      row.dataset.id = item._id;
      const itemPrice = getItemPrice(item);
      const oldPrice = itemPrice < Number(item.price) ? item.price : null;
      const stock = Number(item.stock ?? 0);
      const qty = Number(item.quantity || 0);
      const isOutOfStock = stock <= 0;
      const atStockLimit = !isOutOfStock && qty >= stock;
      const atLimit = isOutOfStock || atStockLimit || qty >= MAX_QTY;

      row.innerHTML = `
        <div class="cart-product">
          <div class="cart-thumb">
            <img src="${escapeHTML(item.image)}" alt="${escapeHTML(item.productName)}">
          </div>
          <div class="cart-info">
            <h3 class="cart-name">
              <a href="/product/${escapeHTML(item.productId)}">${escapeHTML(item.productName)}</a>
            </h3>
            ${item.description ? `<p class="cart-desc">${escapeHTML(item.description)}</p>` : ""}
          </div>
        </div>

        <div class="cart-price">
          ${oldPrice != null ? `<span class="cart-old-price">${formatINR(oldPrice)}</span>` : ""}
          ${formatINR(itemPrice)}
        </div>

        <div class="qty-wrap">
          <div class="qty-control" role="group" aria-label="Quantity">
    <button class="qty-btn" data-action="decrease" aria-label="Decrease quantity"
            ${item.quantity <= 1 ? "disabled" : ""}>
      <span class="material-symbols-outlined">remove</span>
    </button>
    <span class="qty-value" aria-live="polite">${item.quantity}</span>
    <button class="qty-btn${atLimit ? " is-limit" : ""}" data-action="increase" aria-label="Increase quantity"
            aria-disabled="${atLimit ? "true" : "false"}">
      <span class="material-symbols-outlined">add</span>
    </button>
  </div>
        </div>

        <div class="cart-line-total">${formatINR(itemPrice * Number(item.quantity))}</div>

        <button class="cart-remove" data-action="remove" aria-label="Remove ${escapeHTML(item.productName)} from cart">
          <span class="material-symbols-outlined">close</span>
        </button>
      `;

      // Hide broken images gracefully
      const img = row.querySelector("img");
      img.addEventListener("error", () => (img.style.visibility = "hidden"));

      itemsEl.appendChild(row);
    });

    updateSummary();
  }

  // ---------- Totals ----------
  function updateSummary() {
    const subtotal = cart.reduce((sum, item) => sum + getItemPrice(item) * Number(item.quantity), 0);
    const shipping =
      subtotal === 0 || subtotal >= FREE_SHIPPING_ABOVE ? 0 : SHIPPING_FEE;
    const total = subtotal + shipping;

    subtotalEl.textContent = formatINR(subtotal);
    shippingEl.textContent = shipping === 0 ? "Free" : formatINR(shipping);
    totalEl.textContent = formatINR(total);

    // Nav cart dot shows total quantity
    const count = getTotalQuantity();
    if (navCartDot) {
      navCartDot.textContent = count > 99 ? "99+" : String(count);
      navCartDot.hidden = false;
      navCartDot.style.display = "inline-flex";
    }
    window.dispatchEvent(new CustomEvent("cart:updated", { detail: { count } }));

    // Disable checkout on empty cart
    checkoutBtn.classList.toggle("disabled", cart.length === 0);
    checkoutBtn.setAttribute("aria-disabled", cart.length === 0);
  }

  // ---------- Server sync ----------
  async function syncRemove(id) {
    try {
      console.log("main cart page")
      await fetch(`/cart/remove/${id}`, {
        method: "DELETE",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
    } catch (err) {
      console.warn("Could not sync removal:", err.message);
    }
  }

  async function syncQuantity(id, quantity) {
  try {
    const res = await fetch(`/cart/update/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      },
      body: JSON.stringify({ quantity }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.success) {
      return { ok: false, message: data.message || `Quantity update failed (HTTP ${res.status})` };
    }
    return { ok: true };
  } catch (err) {
    console.warn("Could not sync quantity:", err.message);
    return { ok: false, message: err.message || "Unable to update quantity" };
  }
}

  // ---------- Row actions (event delegation) ----------
 itemsEl.addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;

  const row = btn.closest(".cart-row");
  const id = row.dataset.id;
  const action = btn.dataset.action;
  const item = cart.find((i) => i._id === id);
  if (!item) return;

  // ----- Remove -----
  if (action === "remove") {
    row.classList.add("removing");
    setTimeout(() => {
      cart = cart.filter((i) => i._id !== id);
      syncRemove(id);
      renderCart();
    }, 220);
    return;
  }

  // ----- Increase / Decrease -----
  if (action === "increase" || action === "decrease") {

  const previous = Number(item.quantity);
  const stock = Number(item.stock || 0);

  const next =
    action === "increase"
      ? previous + 1
      : previous - 1;

  // Quantity cannot become less than 1
  if (next < 1) return;

  if (action === "increase" && stock <= 0) {
    showToast("This item is currently out of stock.", "error");
    return;
  }

  if (action === "increase" && next > stock) {
    showToast(`Only ${stock} available in stock.`, "warning");
    return;
  }

  if (action === "increase" && next > MAX_QTY) {
    showToast(`Maximum ${MAX_QTY} quantity allowed per product.`, "warning");
    return;
  }

  // Optimistic update
  item.quantity = next;

  renderCart();

  const result = await syncQuantity(id, next);

  if (!result.ok) {
    item.quantity = previous;
    renderCart();
    showToast(result.message || "Unable to update quantity.", "error");
  }
}
});

  // ---------- Suggested products ----------
  // const DEMO_SUGGESTIONS = [
  //   { _id: "s1", productName: "FCX24 Smasher V2 - Monster RC Truck", price: 15990, images: [""] },
  //   { _id: "s2", productName: "2025 Yikong YK4106 PRO 1:10 RC Car", price: 41300, images: [""] },
  //   { _id: "s3", productName: "Rock Crawler 1:18 4WD RTR", price: 8990, images: [""] },
  // ];

  function buildProductCard(product) {
    const card = document.createElement("div");
    card.className = "product-card";
    card.dataset.name = product.productName || "";
    card.dataset.price = product.price || 0;
    card.dataset.category = product.category || "";

    card.innerHTML = `
      <div class="product-media">
        <img
          class="product-img"
          src="${escapeHTML(product.images[0] || "")}"
          alt="${escapeHTML(product.productName || "Product")}"
        >
      </div>

      <div class="product-body cat-product-body">
        <h3 class="product-name cat-product-name">
          ${escapeHTML(product.productName || "")}
        </h3>

        <div class="price-row">
          <span class="price">${formatINR(product.price)}</span>
        </div>

        <a class="btn btn-view-details" href="/product/${escapeHTML(product._id)}">
          VIEW DETAILS
        </a>
      </div>
    `;
    return card;
  }

  async function loadSuggestions() {
    let products = [];
    try {
      const res = await fetch("/cart/suggestions", {
        headers: { "X-Requested-With": "XMLHttpRequest" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      products = data.products || [];
    } catch (err) {
      console.warn("Suggestions API unavailable:", err.message);
      products = [];
    }

    // Skip anything already in the cart (compare against productId, not the line _id)
    const inCart = new Set(cart.map((i) => String(i.productId)));
    products = products.filter((p) => !inCart.has(String(p._id))).slice(0, 3);

    suggestGrid.innerHTML = "";
    if (products.length === 0) {
      suggestGrid.closest(".cart-suggest").hidden = true;
      return;
    }
    products.forEach((p) => suggestGrid.appendChild(buildProductCard(p)));
  }

  // ---------- Init ----------
  loadCart().then(loadSuggestions);
});
