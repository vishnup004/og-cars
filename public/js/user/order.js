
// ===========================================================
// OG_CARS | Order History
// Backend search + status filtering + empty states
// ===========================================================

document.addEventListener("DOMContentLoaded", () => {

    const list = document.getElementById("ord-list");
    const searchInput = document.getElementById("ord-search-input");

    const emptyBox = document.getElementById("ord-empty");
    const emptyTitle = document.getElementById("ord-empty-title");
    const emptyDesc = document.getElementById("ord-empty-desc");

    if (!list || !searchInput) return;

    const filtersWrap = document.getElementById("ord-filters");

    const emptyCta = emptyBox?.querySelector("a.btn");

    let activeFilter = "all";
    let searchTimer;
    let searchController;

    // Keep the initial server-rendered orders available for reset.
    const initialOrders = Array.from(list.querySelectorAll(".ord-card"));

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, (char) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function formatAmount(amount) {
        return Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function formatDate(date) {
        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Date unavailable";
        }

        return parsedDate.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    function getStatus(order) {
        if (
            String(order.paymentStatus || "").toUpperCase() === "FAILED" ||
            String(order.orderStatus || "").toUpperCase() === "FAILED"
        ) {
            return {
                key: "failed",
                label: "FAILED"
            };
        }

        if (order.returnRequest?.status && order.returnRequest.status !== "NONE") {
            return {
                key: "returned",
                label: order.returnRequest.status.replace(/_/g, " ").toUpperCase()
            };
        }

        const statusMap = {
            pending: {
                key: "preparing",
                label: "PREPARING"
            },
            processing: {
                key: "preparing",
                label: "PREPARING"
            },
            confirmed: {
                key: "preparing",
                label: "PREPARING"
            },
            shipped: {
                key: "transit",
                label: "IN TRANSIT"
            },
            "out for delivery": {
                key: "transit",
                label: "IN TRANSIT"
            },
            delivered: {
                key: "delivered",
                label: "DELIVERED"
            },
            returned: {
                key: "returned",
                label: "RETURNED"
            },
            cancelled: {
                key: "returned",
                label: "CANCELLED"
            },
            failed: {
                key: "failed",
                label: "FAILED"
            }
        };

        const normalized = String(order.orderStatus || "pending").toLowerCase();

        return statusMap[normalized] || {
            key: "preparing",
            label: normalized.toUpperCase()
        };
    }

    function renderOrder(order) {

        const first = order.items?.[0] || {};

        const name = first.productName || order.productName || "RC Product";

        const image = first.image || first.images?.[0] || "";

        const extra = Math.max((order.items?.length || 0) - 1, 0);

        const shortId = order.orderId ||
            String(order._id || "").slice(-8).toUpperCase();

        const status = getStatus(order);

        const card = document.createElement("article");

        card.className = `ord-card glass-card ${
            status.key === "returned" || status.key === "failed" ? "is-muted" : ""
        }`;

        card.dataset.status = status.key;

        card.dataset.search = `${shortId} ${name}`.toLowerCase();

        const imageHTML = image
            ? `
                <img
                    src="${escapeHTML(image)}"
                    alt="${escapeHTML(name)}"
                    loading="lazy"
                >
            `
            : `
                <span class="material-symbols-outlined ord-thumb-ph">
                    image
                </span>
            `;

        card.innerHTML = `
            <div class="ord-thumb">
                ${imageHTML}

                ${
                    extra > 0
                        ? `<span class="ord-more-badge">+${extra} MORE</span>`
                        : ""
                }
            </div>

            <div class="ord-info">
                <p class="ord-id">ORDER #${escapeHTML(shortId)}</p>

                <h2 class="ord-name">${escapeHTML(name)}</h2>

                <p class="ord-date">
                    ${escapeHTML(formatDate(order.createdAt))}
                </p>
            </div>

            <div class="ord-status">
                <span class="ord-label">STATUS PROFILE</span>

                <span class="ord-pill ord-pill-${status.key}">
                    <span class="ord-dot"></span>
                    ${escapeHTML(status.label)}
                </span>
            </div>

            <div class="ord-value">
                <span class="ord-label">CONTRACT VALUE</span>

                <strong class="ord-amount">
                    Rs. ${formatAmount(order.totalAmount ?? order.total)}
                </strong>
            </div>

            <a
                class="ord-action"
                href="/user/trackOrder/${encodeURIComponent(shortId)}"
                aria-label="View order details"
            >
                <span class="material-symbols-outlined">query_stats</span>
                <span>VIEW DETAILS</span>
            </a>
        `;

        const img = card.querySelector(".ord-thumb img");

        if (img) {
            img.addEventListener("error", () => {
                const thumb = img.parentElement;

                img.remove();

                if (thumb) {
                    thumb.classList.add("no-img");

                    const placeholder = document.createElement("span");

                    placeholder.className =
                        "material-symbols-outlined ord-thumb-ph";

                    placeholder.textContent = "image";

                    thumb.prepend(placeholder);
                }
            }, { once: true });
        }

        return card;
    }

    function updateEmptyState(visible) {

        if (!emptyBox) return;

        if (visible > 0) {
            emptyBox.hidden = true;
            return;
        }

        emptyBox.hidden = false;

        emptyTitle.textContent = "No matching orders";

        emptyDesc.textContent =
            "Try searching with a different order ID or product name.";

        if (emptyCta) {
            emptyCta.hidden = true;
        }
    }

    function applyStatusFilter() {

        const cards = Array.from(list.querySelectorAll(".ord-card"));

        let visible = 0;

        cards.forEach((card) => {

            const matchesStatus =
                activeFilter === "all" ||
                card.dataset.status === activeFilter;

            card.hidden = !matchesStatus;

            if (matchesStatus) visible++;
        });

        updateEmptyState(visible);
    }

    async function searchOrders(search) {

        // Cancel the previous request if it is still running.
        if (searchController) {
            searchController.abort();
        }

        searchController = new AbortController();

        try {

            const response = await fetch(
                `/order/search?search=${encodeURIComponent(search)}`,
                {
                    method: "GET",
                    headers: {
                        "Accept": "application/json"
                    },
                    signal: searchController.signal
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to search orders.");
            }

            // Remove the existing cards.
            list.replaceChildren();

            // Render matching orders returned by the backend.
            data.orders.forEach((order) => {
                list.appendChild(renderOrder(order));
            });

            applyStatusFilter();

        } catch (error) {

            if (error.name === "AbortError") {
                return;
            }

            console.error("Order search failed:", error);

            if (typeof window.showToast === "function") {
                window.showToast("Unable to search orders. Please try again.");
            }

        }
    }

    

    // Search when the user types.
    searchInput.addEventListener("input", () => {

        clearTimeout(searchTimer);

        const search = searchInput.value.trim();

        searchTimer = setTimeout(() => {
            searchOrders(search);
        }, 300);

    });

    // Status filters, if you enable the filter chips in your HTML.
    filtersWrap?.addEventListener("click", (event) => {

        const chip = event.target.closest(".ord-chip");

        if (!chip) return;

        filtersWrap.querySelectorAll(".ord-chip").forEach((item) => {
            item.classList.remove("active");
        });

        chip.classList.add("active");

        activeFilter = chip.dataset.filter || "all";

        applyStatusFilter();

    });

    // Initial state.
    applyStatusFilter();

});
