        // ===========================================================
        // HYPER_RC | Shopping Cart Drawer — open/close, render, totals
        // ===========================================================
        // Expects a backend with:
        //   GET  /cart          -> { items: [...], subtotal, total }
        //   POST /cart/update   -> { productId, quantity }
        //   POST /cart/remove   -> { productId }
        // Adjust the endpoint paths/shape in the fetch calls below to match your API.

        document.addEventListener("DOMContentLoaded", () => {
        const overlay = document.getElementById("cart-overlay");
        const drawer = document.getElementById("cart-drawer");
        const closeBtn = document.getElementById("cart-close");
        // const trigger = document.querySelector(".icon-btn-cart");

        const itemsList = document.getElementById("cart-items");
        const emptyState = document.getElementById("cart-empty");
        const upsellSection = document.getElementById("cart-upsell");
        const upsellTrack = document.getElementById("cart-upsell-track");
        const upsellPrev = document.getElementById("cart-upsell-prev");
        const upsellNext = document.getElementById("cart-upsell-next");
        const itemCountEl = document.getElementById("cart-item-count");
        const subtotalEl = document.getElementById("cart-subtotal");
        const totalEl = document.getElementById("cart-total");
        const checkoutBtn = document.getElementById("cart-checkout");
        const cartDot = document.querySelector(".cart-dot");
        const drawerAlertEl = document.getElementById("cart-drawer-alert");

        const MAX_QTY = 5;
        const MAX_CART_PRODUCTS = 5;
        
        let cartState = { items: [], subtotal: 0, total: 0, upsell: [] };
        let alertItemState = null; // { itemId, message, isError }
        let drawerAlertTimer = null;

        // ---------- Currency ----------
        function formatINR(amount) {
            return "₹" + Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
            });
        }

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

        // ---------- Open / Close ----------
        function openCart() {
            hideDrawerAlert();
            overlay.classList.add("active");
            drawer.classList.add("open");
            drawer.setAttribute("aria-hidden", "false");
            document.body.style.overflow = "hidden";
            loadCart();
        }

        function closeCart() {
            hideDrawerAlert();
            overlay.classList.remove("active");
            drawer.classList.remove("open");
            drawer.setAttribute("aria-hidden", "true");
            document.body.style.overflow = "";
        }

        // if (trigger) trigger.addEventListener("click", openCart);
        if (closeBtn) closeBtn.addEventListener("click", closeCart);
        if (overlay) overlay.addEventListener("click", closeCart);

        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && drawer.classList.contains("open")) closeCart();
        });

        // ---------- Render ----------
        function renderItems() {
            itemsList.innerHTML = "";

            if (!cartState.items.length) {
            itemsList.hidden = true;
            emptyState.hidden = false;
            itemCountEl.textContent = "0 items";
            return;
            }

            itemsList.hidden = false;
            emptyState.hidden = true;

            const count = cartState.items.reduce((sum, i) => sum + Number(i.quantity), 0);
            itemCountEl.textContent = `${count} item${count !== 1 ? "s" : ""}`;

            cartState.items.forEach((item) => {
            const li = document.createElement("li");
            li.className = "cart-item";
            li.dataset.itemId = item._id;
            const itemPrice = getItemPrice(item);
            const oldPrice = itemPrice < Number(item.price) ? item.price : null;
            const stock = Number(item.stock ?? 0);
            const qty = Number(item.quantity || 0);
            const isOutOfStock = stock <= 0;
            const atStockLimit = !isOutOfStock && qty >= stock;
            const isAlertTarget = alertItemState && alertItemState.itemId === item._id;

            let stockNoticeText = "";
            let stockNoticeError = false;
            if (isOutOfStock) {
                stockNoticeText = "Out of stock";
                stockNoticeError = true;
            } else if (isAlertTarget) {
                stockNoticeText = alertItemState.message;
                stockNoticeError = Boolean(alertItemState.isError);
            } else if (atStockLimit) {
                stockNoticeText = `Only ${stock} available in stock`;
            }

            li.innerHTML = `
                <div class="cart-item-media">
                <img src="${item.image}" alt="${item.productName}">
                </div>
                <div class="cart-item-info">
                <p class="cart-item-name">${item.productName}</p>
                
                <div class="cart-item-price-row">
                    <span class="cart-item-price">${formatINR(itemPrice)}</span>
                    ${
                    oldPrice != null
                        ? `<span class="cart-item-price-old">${formatINR(oldPrice)}</span>`
                        : ""
                    }
                </div>
                ${
                    stockNoticeText
                    ? `<p class="cart-item-stock-msg${stockNoticeError ? " is-error" : ""}${isAlertTarget ? " is-pulsing" : ""}" role="status">
                        <span class="material-symbols-outlined" aria-hidden="true">${stockNoticeError ? "error" : "info"}</span>
                        <span>${stockNoticeText}</span>
                    </p>`
                    : ""
                }
                </div>
                <div class="cart-item-actions">
                <button class="cart-item-remove" aria-label="Remove ${item.productName}">
                    <span class="material-symbols-outlined">delete</span>
                </button>
                <div class="cart-item-qty">
                    <button class="cart-item-qty-btn cart-item-qty-minus" aria-label="Decrease quantity">−</button>
                    <span class="cart-item-qty-value">${item.quantity}</span>
                    <button class="cart-item-qty-btn cart-item-qty-plus" aria-label="Increase quantity">+</button>
                </div>
                </div>
            `;

            itemsList.appendChild(li);
            });

            bindItemEvents();
        }

        function renderUpsell() {
            upsellTrack.innerHTML = "";

            if (!cartState.upsell || !cartState.upsell.length) {
            upsellSection.hidden = true;
            return;
            } 

            upsellSection.hidden = false;

            cartState.upsell.forEach((product) => {
            const card = document.createElement("div");
            card.className = "cart-upsell-card";
            card.innerHTML = `
                <div class="cart-upsell-media">
                <img src="${product.image}" alt="${product.productName}">
                </div>
                <div class="cart-upsell-info">
                <p class="cart-upsell-name">${product.productName}</p>
                <p class="cart-upsell-price">${formatINR(product.price)}</p>
                </div>
                <button class="cart-upsell-add" data-product-id="${product.productId}" aria-label="Add ${product.productName} to cart">
                <span class="material-symbols-outlined">add</span>
                </button>
            `;
            upsellTrack.appendChild(card);
            });

            upsellTrack.querySelectorAll(".cart-upsell-add").forEach((btn) => {
            btn.addEventListener("click", () => addUpsellItem(btn.dataset.productId));
            });
        }

        function renderTotals() {
            subtotalEl.textContent = formatINR(cartState.subtotal);
            totalEl.textContent = formatINR(cartState.total);
            checkoutBtn.disabled = cartState.items.length === 0;
            checkoutBtn.classList.toggle("is-disabled", cartState.items.length === 0);
        }

        function renderCartDot() {
            if (!cartDot) return;
            const count = cartState.items.reduce((sum, i) => sum + i.quantity, 0);
            cartDot.textContent = count > 99 ? "99+" : String(count);
            cartDot.hidden = false;
            window.dispatchEvent(new CustomEvent("cart:updated", { detail: { count } }));
        }

        function renderAll() {
            renderItems();
            renderUpsell();
            renderTotals();
            renderCartDot();
        }

        // ---------- Item interactions ----------
        function bindItemEvents() {

    itemsList.querySelectorAll(".cart-item").forEach((row) => {

        const itemId = row.dataset.itemId;

        const minus = row.querySelector(
            ".cart-item-qty-minus"
        );

        const plus = row.querySelector(
            ".cart-item-qty-plus"
        );
        const item = cartState.items.find((cartItem) => cartItem._id === itemId);

        const remove = row.querySelector(
            ".cart-item-remove"
        );

        minus.addEventListener("click", () => {
            changeQty(itemId, -1);
        });

        plus.addEventListener("click", () => {
            changeQty(itemId, 1);
        });

        remove.addEventListener("click", () => {
            removeItem(itemId);
        });

        const stock = Number(item?.stock || 0);
        const qty = Number(item?.quantity || 0);
        const atLimit = stock <= 0 || qty >= stock || qty >= MAX_QTY;
        plus.disabled = false;
        plus.classList.toggle("is-limit", atLimit);
        plus.setAttribute("aria-disabled", String(atLimit));
    });
}

        function triggerItemAlert(itemId, message, { isError = false } = {}) {
            alertItemState = { itemId, message, isError };
            showDrawerAlert(message, isError ? "error" : "warning");
            showCartLimitToast(message, isError ? "error" : "warning");
            renderItems();
        }

        function changeQty(itemId, delta) {

    const item = cartState.items.find(
        (i) => i._id === itemId
    );

    if (!item) return;

    const stock = Number(item.stock || 0);
    const newQty = Number(item.quantity) + delta;

    // Quantity cannot be less than 1
    if (newQty < 1) {
        alertItemState = null;
        hideDrawerAlert();
        removeItem(itemId);
        return;
    }

    if (delta > 0 && stock <= 0) {
        triggerItemAlert(itemId, "This item is currently out of stock.", { isError: true });
        return;
    }

    if (delta > 0 && newQty > stock) {
        triggerItemAlert(itemId, `Only ${stock} available in stock`);
        return;
    }

    // Only check per-product max when increasing
    if (delta > 0 && newQty > MAX_QTY) {
        triggerItemAlert(itemId, `Maximum ${MAX_QTY} quantity allowed per product`);
        return;
    }

    // Clear temporary alert on valid change
    alertItemState = null;
    hideDrawerAlert();

    // Update frontend state
    item.quantity = newQty;

    recalcTotals();
    renderAll();

    // Send to backend
    syncUpdate(itemId, newQty);
}

        function removeItem(itemId) {
            alertItemState = null;
            hideDrawerAlert();
            cartState.items = cartState.items.filter((i) => i._id !== itemId);
            recalcTotals();
            renderAll();
            syncRemove(itemId);
        }

        function addUpsellItem(productId) {

    const product = cartState.upsell.find(
        (p) => p.productId === productId
    );

    if (!product) return;

    const existing = cartState.items.find(
        (item) => item.productId === productId
    );

    if (existing) {
        const stock = Number(existing.stock ?? product.stock ?? 0);
        if (stock > 0 && Number(existing.quantity) + 1 > stock) {
            triggerItemAlert(existing._id, `Only ${stock} available in stock`);
            return;
        }
        if (Number(existing.quantity) >= MAX_QTY) {
            triggerItemAlert(existing._id, `Maximum ${MAX_QTY} quantity allowed per product`);
            return;
        }
        existing.quantity += 1;

    } else {
        if (cartState.items.length >= MAX_CART_PRODUCTS) {
            const msg = `Maximum ${MAX_CART_PRODUCTS} separate products allowed in cart`;
            showDrawerAlert(msg, "warning");
            showCartLimitToast(msg, "warning");
            return;
        }

        cartState.items.push({
            productId: product.productId,
            productName: product.productName,
            image: product.image,
            price: product.price,
            stock: product.stock ?? MAX_QTY,
            quantity: 1
        });
    }

    recalcTotals();
    renderAll();

    syncUpdate(
        productId,
        existing ? existing.quantity : 1
    );
}

        function recalcTotals() {
            cartState.subtotal = cartState.items.reduce(
            (sum, i) => sum + getItemPrice(i) * Number(i.quantity),
            0,
            );
            cartState.total = cartState.subtotal;
        }

        // ---------- Upsell scroll nav ----------
        if (upsellPrev && upsellNext) {
            upsellPrev.addEventListener("click", () => {
            upsellTrack.scrollBy({ left: -upsellTrack.clientWidth, behavior: "smooth" });
            });
            upsellNext.addEventListener("click", () => {
            upsellTrack.scrollBy({ left: upsellTrack.clientWidth, behavior: "smooth" });
            });
        }

        // ---------- Checkout ----------
        if (checkoutBtn) {
            checkoutBtn.addEventListener("click", () => {
            if (!cartState.items.length) return;
            window.location.href = "/user/checkout";
            });
        }

        // ---------- Backend sync ----------
        async function loadCart() {
            try {
                console.log("/cart")
            const res = await fetch("/cart", { headers: { Accept: "application/json" } });
            if (!res.ok) throw new Error("Failed to load cart");
            const data = await res.json();
            console.log("geting data on backend :", data);

            cartState = {
                items: data.items || [],
                subtotal: data.totalAmount ?? 0,
                total: data.totalAmount ?? data.totalAmount ?? 0,
                upsell: data.upsell || [],
            };

            renderAll();
            } catch (err) {
            console.log("cart load failed:", err);
            renderAll(); // render whatever local state we have
            }
        }

        async function syncUpdate(itemId, quantity) {
            try {

                console.log("/cartDrawer/update")
            const res = await fetch("/cartDrawer/update", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ itemId, quantity }),
            });
            
            const data = await res.json();

            if (!data.success) {

                showCartLimitToast(data.message || "Unable to update cart.", "error");
                showDrawerAlert(data.message || "Unable to update cart.", "error");

                // Get actual database state again
                loadCart();

                return;
            }} catch (err) {
            console.log("cart update failed:", err);
            loadCart();
            }
        }

    

function showDrawerAlert(message, type = "warning") {
    if (!drawerAlertEl) return;
    clearTimeout(drawerAlertTimer);
    drawerAlertEl.innerHTML = "";
    const icon = document.createElement("span");
    icon.className = "material-symbols-outlined";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = type === "error" ? "error" : "info";
    const text = document.createElement("span");
    text.textContent = message;
    drawerAlertEl.append(icon, text);
    drawerAlertEl.classList.toggle("is-error", type === "error");
    drawerAlertEl.hidden = false;
    drawerAlertEl.classList.remove("is-pulsing");
    void drawerAlertEl.offsetWidth;
    drawerAlertEl.classList.add("is-pulsing");
    drawerAlertTimer = setTimeout(hideDrawerAlert, 4000);
}

function hideDrawerAlert() {
    if (!drawerAlertEl) return;
    clearTimeout(drawerAlertTimer);
    drawerAlertEl.hidden = true;
    drawerAlertEl.classList.remove("is-error", "is-pulsing");
    drawerAlertEl.textContent = "";
}

function showCartLimitToast(message, type = "warning") {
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

        async function syncRemove(itemId) {
            try {
                console.log("/cartDrawer")
            const res = await fetch("/cartDrawer", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ itemId }),
            });
            if (!res.ok || !(await res.json()).success) throw new Error("Cart removal was rejected");
            } catch (err) {
            console.log("cart remove failed:", err);
            loadCart();
            }
        }

        // Expose openCart globally in case other scripts (e.g. product.js add-to-cart) want to open the drawer after adding
        window.HyperRCCart = { open: openCart, close: closeCart, reload: loadCart };
        });
