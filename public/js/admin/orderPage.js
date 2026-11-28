/* =========================================================
   Admin Orders page script  (/js/admin/order.js)
   - Toast helper (same as product.js)
   - Sidebar toggle + active link
   - Debounced search (submits the GET form, server renders)
   - Inline order status change via PATCH
========================================================= */

function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 2200);
}

/* ===== SIDEBAR TOGGLE ===== */
function initSidebarToggle() {
  const btn = document.getElementById("menuBtn");
  const sidebar = document.getElementById("sidebar");
  if (!btn || !sidebar) return;

  btn.addEventListener("click", () => sidebar.classList.toggle("open"));
  document.addEventListener("click", (e) => {
    if (window.innerWidth > 760) return;
    if (!sidebar.contains(e.target) && !btn.contains(e.target)) {
      sidebar.classList.remove("open");
    }
  });
}

/* ===== ACTIVE SIDEBAR LINK ===== */
function initActiveSidebar() {
  const currentPath = window.location.pathname;

  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.remove("active");
    const linkPath = new URL(link.href, window.location.origin).pathname;
    if (linkPath === currentPath) link.classList.add("active");
  });
}

async function fetchOrders(page = 1){
  try {
    const response = await fetch(`/admin/orders/list?page=${page}`, {
            method: "GET",
            headers: {
                "Accept": "application/json"
            }
        });

        
        const data = await response.json();
        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to fetch orders");
        }

        renderSummary(data.summary);

        // Render order rows
        renderOrders(data.orders);

        // Render pagination
        renderPagination(data.pagination);
  } catch (error) {
    console.error("Fetch orders error:", error);

        const tbody = document.getElementById("orderTableBody");
        const paginationInfo = document.getElementById("orderPaginationInfo");
        const paginationControls = document.getElementById("orderPaginationControls");

        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td class="order-load-error" colspan="7">Orders could not be loaded. Please refresh and try again.</td>
                </tr>
            `;
        }
        const emptyState = document.getElementById("orderEmptyState");
        if (emptyState) emptyState.style.display = "none";
        if (paginationInfo) paginationInfo.textContent = "Unable to load orders";
        if (paginationControls) paginationControls.innerHTML = "";
    }
  }

function renderSummary(summary) {
    if (!summary) return;

    const values = {
        totalOrdersValue: Number(summary.totalOrders || 0).toLocaleString("en-IN"),
        pendingOrdersValue: Number(summary.pendingOrders || 0).toLocaleString("en-IN"),
        totalRevenueValue: `₹${Number(summary.totalRevenue || 0).toLocaleString("en-IN")}`,
        returnCountValue: Number(summary.cancelledOrders || 0).toLocaleString("en-IN")
    };

    Object.entries(values).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    });
}

const ORDER_STATUS_FLOW = [
    "PENDING",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED"
];

function setStatusOptions(select, status) {
    const currentStatus = String(status || "PENDING").toUpperCase();
    const currentIndex = ORDER_STATUS_FLOW.indexOf(currentStatus);
    const nextStatus = currentIndex >= 0
        ? ORDER_STATUS_FLOW[currentIndex + 1]
        : null;
    const visibleStatuses = nextStatus
        ? [currentStatus, nextStatus]
        : [currentStatus];

    select.replaceChildren();
    visibleStatuses.forEach((value) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent =
            value.charAt(0) + value.slice(1).toLowerCase();
        option.selected = value === currentStatus;
        select.appendChild(option);
    });

    select.value = currentStatus;
    select.disabled = !nextStatus;
    select.title = nextStatus
        ? `Current: ${currentStatus}. Next available: ${nextStatus}.`
        : `Order status is final: ${currentStatus}.`;
}
  
  function renderOrders(orders) {
    const tbody = document.getElementById("orderTableBody");
    const emptyState = document.getElementById("orderEmptyState");

    if (!tbody) return;

    tbody.innerHTML = "";

    if (!orders || orders.length === 0) {
        if (emptyState) {
            emptyState.textContent = "No orders have been placed yet.";
            emptyState.style.display = "block";
        }

        return;
    }

    if (emptyState) {
        emptyState.style.display = "none";
    }

    orders.forEach((order) => {
        const primaryItem =
            (order.items || []).find((item) => item.productName) ||
            (order.items || [])[0] ||
            {};

        const date = order.createdAt
            ? new Date(order.createdAt)
            : null;

        const formattedDate =
            date && !Number.isNaN(date.getTime())
                ? date.toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric"
                  })
                : "N/A";

        const customerName = order.shippingAddress?.name || "Unknown";

        const status = (order.orderStatus || "pending").toLowerCase();

        const itemCount = (order.items || []).length;

        const extraItems = Math.max(itemCount - 1, 0);

        const totalAmount = Number(order.totalAmount || 0);

        const tr = document.createElement("tr");

        tr.className = "order-row";
        tr.dataset.orderId = order.orderId || "";
        tr.dataset.status = status;

        // Create cells without inserting database values as HTML.
        const orderIdCell = document.createElement("td");
        orderIdCell.dataset.label = "Order ID";

        const orderLink = document.createElement("a");
        orderLink.className = "order-id";
        orderLink.href =
            `/admin/orders/${encodeURIComponent(order.orderId || "")}`;
        orderLink.textContent = order.orderId || "N/A";

        orderIdCell.appendChild(orderLink);

        const dateCell = document.createElement("td");
        dateCell.dataset.label = "Date & Time";

        const dateSpan = document.createElement("span");
        dateSpan.className = "order-date";
        dateSpan.textContent = formattedDate;

        dateCell.appendChild(dateSpan);

        const customerCell = document.createElement("td");
        customerCell.dataset.label = "Customer";

        const customerWrapper = document.createElement("div");
        customerWrapper.className = "order-customer";

        const avatar = document.createElement("span");
        avatar.className = "order-avatar order-avatar-initials";
        avatar.textContent = customerName.trim().charAt(0).toUpperCase() || "?";

        const customerSpan = document.createElement("span");
        customerSpan.className = "order-customer-name";
        customerSpan.textContent = customerName;

        customerWrapper.append(avatar, customerSpan);
        customerCell.appendChild(customerWrapper);

        const productCell = document.createElement("td");
        productCell.dataset.label = "Product";

        const productWrapper = document.createElement("div");
        productWrapper.className = "order-product-details";

        if (primaryItem.image) {
            const image = document.createElement("img");
            image.className = "order-product-image";
            image.src = primaryItem.image;
            image.alt = primaryItem.productName || "Ordered product";
            image.loading = "lazy";

            productWrapper.appendChild(image);
        } else {
            const placeholder = document.createElement("span");
            placeholder.className =
                "order-product-image order-product-image-placeholder";
            placeholder.textContent = "🚗";

            productWrapper.appendChild(placeholder);
        }

        const productCopy = document.createElement("div");
        productCopy.className = "order-product-copy";

        const productName = document.createElement("span");
        productName.className = "order-product";
        productName.textContent =
            primaryItem.productName || "Product details unavailable";
        productName.title = productName.textContent;

        const productSub = document.createElement("span");
        productSub.className = "order-product-sub";
        productSub.textContent = extraItems
            ? `+ ${extraItems} more item(s)`
            : "Individual Unit";

        productCopy.append(productName, productSub);
        productWrapper.appendChild(productCopy);
        productCell.appendChild(productWrapper);

        const totalCell = document.createElement("td");
        totalCell.dataset.label = "Total";
        totalCell.className = "order-total";
        totalCell.textContent = `₹${totalAmount.toLocaleString("en-IN")}`;

        const statusCell = document.createElement("td");
        statusCell.dataset.label = "Status";

        const statusSelect = document.createElement("select");
        statusSelect.className = `status-select status-${status}`;
        statusSelect.dataset.id = order.orderId;
        statusSelect.dataset.current = status.toUpperCase();
        statusSelect.setAttribute("aria-label", "Order status");
        setStatusOptions(statusSelect, status);

        statusCell.appendChild(statusSelect);

        const actionsCell = document.createElement("td");
        actionsCell.className = "col-actions";
        actionsCell.dataset.label = "Actions";

        const viewLink = document.createElement("a");
        viewLink.className = "order-view";
        viewLink.href =
            `/admin/orders/viewLink/${encodeURIComponent(order.orderId || "")}`;
        viewLink.textContent = "View";
        viewLink.title = "View order";

        actionsCell.appendChild(viewLink);

        tr.append(
            orderIdCell,
            dateCell,
            customerCell,
            productCell,
            totalCell,
            statusCell,
            actionsCell
        );

        tbody.appendChild(tr);
    });

    applyOrderFilters();
}

function renderPagination(pagination) {
    const controls = document.getElementById("orderPaginationControls");
    const info = document.getElementById("orderPaginationInfo");

    if (!controls || !info) return;

    const { currentPage, totalPages, totalOrders, limit } = pagination;

    const start = totalOrders === 0
        ? 0
        : (currentPage - 1) * limit + 1;

    const end = Math.min(currentPage * limit, totalOrders);

    info.textContent =
        `Showing ${start.toLocaleString("en-IN")} to ${end.toLocaleString("en-IN")} of ${totalOrders.toLocaleString("en-IN")} orders`;

    controls.innerHTML = "";

    if (totalPages === 0) return;

    // Previous button
    const previous = document.createElement("button");

    previous.type = "button";
    previous.className = "page-btn";
    previous.textContent = "‹";
    previous.disabled = currentPage === 1;
    previous.setAttribute("aria-label", "Previous page");

    previous.addEventListener("click", () => {
        if (currentPage > 1) {
            fetchOrders(currentPage - 1);
        }
    });

    controls.appendChild(previous);

    const pages = new Set([1, totalPages]);
    for (
        let page = Math.max(2, currentPage - 1);
        page <= Math.min(totalPages - 1, currentPage + 1);
        page++
    ) {
        pages.add(page);
    }

    let previousPage = 0;
    [...pages].sort((a, b) => a - b).forEach((page) => {
        if (previousPage && page - previousPage > 1) {
            const ellipsis = document.createElement("span");
            ellipsis.className = "page-ellipsis";
            ellipsis.textContent = "…";
            controls.appendChild(ellipsis);
        }

        const button = document.createElement("button");

        button.type = "button";
        button.className =
            `page-btn ${page === currentPage ? "active" : ""}`;

        button.textContent = page.toLocaleString("en-IN");

        if (page === currentPage) {
            button.setAttribute("aria-current", "page");
        }

        button.addEventListener("click", () => {
            if (page !== currentPage) {
                fetchOrders(page);
            }
        });

        controls.appendChild(button);
        previousPage = page;
    });

    // Next button
    const next = document.createElement("button");

    next.type = "button";
    next.className = "page-btn";
    next.textContent = "›";
    next.disabled = currentPage === totalPages;
    next.setAttribute("aria-label", "Next page");

    next.addEventListener("click", () => {
        if (currentPage < totalPages) {
            fetchOrders(currentPage + 1);
        }
    });

    controls.appendChild(next);
}

/* Tabs and search filter the orders on the current page. */
let activeOrderFilter = "all";

function applyOrderFilters() {
  const rows = document.querySelectorAll("#orderTableBody .order-row");
  const searchInput = document.getElementById("orderSearchInput");
  const emptyState = document.getElementById("orderEmptyState");
  const term = (searchInput?.value || "").trim().toLowerCase();
  let visible = 0;

  rows.forEach((row) => {
    const matchesTab =
      activeOrderFilter === "all" || row.dataset.status === activeOrderFilter;
    const matchesSearch = !term || row.textContent.toLowerCase().includes(term);
    const show = matchesTab && matchesSearch;
    row.style.display = show ? "" : "none";
    if (show) visible++;
  });

  if (emptyState && rows.length > 0) {
    emptyState.textContent = "No orders match your filters on this page.";
    emptyState.style.display = visible === 0 ? "block" : "none";
  }
}

function initOrderFilters() {
  const tabs = document.querySelectorAll(".order-tab[data-filter]");
  const searchInput = document.getElementById("orderSearchInput");

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activeOrderFilter = tab.dataset.filter || "all";
      tabs.forEach((item) => {
        const isActive = item === tab;
        item.classList.toggle("active", isActive);
        item.setAttribute("aria-selected", String(isActive));
      });
      applyOrderFilters();
    });
  });

  searchInput?.addEventListener("input", applyOrderFilters);
}

/* ===== STATUS CHANGE ===== */
function initStatusChange() {
  const STATUS_CLASSES = [
    "status-pending",
    "status-processing",
    "status-shipped",
    "status-delivered",
    "status-cancelled",
  ];

  const modal = document.getElementById("statusConfirmModal");
  const confirmMessage = document.getElementById("confirmMessage");
  const confirmBtn = document.getElementById("confirmStatusBtn");
  const cancelBtn = document.getElementById("cancelStatusBtn");

  let pendingChange = null;

  function closeModal(restoreStatus = true) {
    if (restoreStatus && pendingChange) {
      pendingChange.select.value = pendingChange.previous;
    }

    modal?.classList.remove("show");
    modal?.setAttribute("aria-hidden", "true");

    pendingChange = null;

    if (confirmBtn) {
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Confirm";
    }
  }

  function openModal(select, previous, next) {
    pendingChange = { select, previous, next };

    if (confirmMessage) {
      confirmMessage.textContent =
        `Are you sure you want to mark this order as ${next.toLowerCase()}? This action cannot be undone.`;
    }

    if (confirmBtn) {
      confirmBtn.textContent =
        next === "DELIVERED" ? "Confirm Delivery" : "Confirm Cancellation";
    }

    modal?.classList.add("show");
    modal?.setAttribute("aria-hidden", "false");

    cancelBtn?.focus();
  }

  document.addEventListener("change", async (e) => {
    const select = e.target.closest(".status-select");
    if (!select) return;

    const orderId = select.dataset.id;
    const previous = select.dataset.current;
    const next = select.value;

    if (!orderId || next === previous) return;

    if (next === "DELIVERED" || next === "CANCELLED") {
      openModal(select, previous, next);
      return;
    }

    await updateStatus(select, previous, next);
  });

  cancelBtn?.addEventListener("click", () => {
    closeModal(true);
  });

  modal?.addEventListener("click", (e) => {
    if (e.target === modal) {
      closeModal(true);
    }
  });

  confirmBtn?.addEventListener("click", async () => {
    if (!pendingChange) return;

    const { select, previous, next } = pendingChange;

    confirmBtn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;
    confirmBtn.textContent = "Updating...";

    const success = await updateStatus(select, previous, next);

    if (cancelBtn) cancelBtn.disabled = false;

    if (success) {
      closeModal(false);
    } else {
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Try Again";
    }
  });

  async function updateStatus(select, previous, next) {
    const orderId = select.dataset.id;

    try {
        select.disabled = true;

        const response = await fetch(
            `/admin/orders/status/${encodeURIComponent(orderId)}`,
            {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json"
                },
                body: JSON.stringify({ status: next })
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to update status");
        }

        select.classList.remove(...STATUS_CLASSES);
        select.classList.add(`status-${next.toLowerCase()}`);

        select.dataset.current = next;

        setStatusOptions(select, next);

        const row = select.closest(".order-row");

        if (row) {
            row.dataset.status = next.toLowerCase();
        }

        showToast(`Order marked as ${next.toLowerCase()}.`);

        if (next === "DELIVERED" || next === "CANCELLED") {
            select.disabled = true;
        } else {
            select.disabled = false;
        }

        return true;

    } catch (error) {
        console.error("Order status error:", error);

        select.value = previous;
        select.disabled = false;

        showToast(error.message || "Something went wrong.");

        return false;
    }
  }
}

/* ===== TOAST FROM URL (optional) ===== */
function initStatusToast() {
  const params = new URLSearchParams(window.location.search);
  const updated = params.get("updated");
  if (updated === "status") showToast("Order status updated.");
}

document.addEventListener("DOMContentLoaded", () => {
  initSidebarToggle();
  initActiveSidebar();
  initOrderFilters();
  initStatusChange();
  initStatusToast();
  fetchOrders(1);
});