/* Sample return records for the frontend-only admin Returns page. */

function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 2200);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

const cap = (s) => String(s || "")
  .replaceAll("_", " ")
  .replace(/\b\w/g, (char) => char.toUpperCase());
const money = (n) => n == null || n === "" || !Number.isFinite(Number(n))
  ? "—"
  : "₹" + Number(n).toLocaleString("en-IN");

function openOverlay(el) {
  el.classList.add("show");
  el.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}
function closeOverlay(el) {
  el.classList.remove("show");
  el.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

/* ===== SIDEBAR ===== */
function initSidebarToggle() {
  const btn = document.getElementById("menuBtn");
  const sidebar = document.getElementById("sidebar");
  if (!btn || !sidebar) return;
  btn.addEventListener("click", () => sidebar.classList.toggle("open"));
  document.addEventListener("click", (e) => {
    if (window.innerWidth > 760) return;
    if (!sidebar.contains(e.target) && !btn.contains(e.target)) sidebar.classList.remove("open");
  });
}

function initActiveSidebar() {
  const currentPath = window.location.pathname;
  document.querySelectorAll(".nav-link").forEach((link) => {
    link.classList.remove("active");
    const linkPath = new URL(link.href, window.location.origin).pathname;
    if (linkPath === currentPath) link.classList.add("active");
  });
}
let returnRequests = [];

function getReturnItems(order) {
  const orderItems = Array.isArray(order.items) ? order.items : [];
  const requestedItems = Array.isArray(order.returnRequest?.items)
    ? order.returnRequest.items
    : [];

  if (requestedItems.length === 0) {
    return order.returnRequest?.scope === "ORDER"
      ? orderItems.map((item) => ({
          ...item,
          requestedQuantity: Number(item.quantity) || 1,
        }))
      : [];
  }

  return requestedItems.map((requestedItem) => {
    const requestedItemId = String(requestedItem.orderItemId || "");
    const orderItem = orderItems.find((item) =>
      requestedItemId &&
      [item._id, item.id].some((id) => id && String(id) === requestedItemId),
    );

    return {
      ...(orderItem || {}),
      productName: orderItem?.productName || requestedItem.productName || "Product",
      requestedQuantity: Number(requestedItem.quantity) || 1,
    };
  });
}

function normalizeReturnOrder(order) {
  const request = order.returnRequest || {};
  const items = getReturnItems(order);
  const orderId = String(order._id || "");
  const itemAmount = items.reduce((total, item) => {
    const price = Number(item.price);
    const quantity = Number(item.requestedQuantity) || 1;
    return total + (Number.isFinite(price) ? price * quantity : 0);
  }, 0);

  return {
    _id: orderId,
    returnId: request.returnId || order.orderId || orderId.slice(-8).toUpperCase(),
    order,
    user: {
      name: order.shippingAddress?.name || "Guest",
      phone: order.shippingAddress?.phone || "",
      id: order.userId ? String(order.userId) : "",
    },
    products: items,
    amount: request.returnAmount != null && Number.isFinite(Number(request.returnAmount))
      ? Number(request.returnAmount)
      : items.some((item) => Number.isFinite(Number(item.price)))
        ? itemAmount
        : null,
    status: String(request.status || "REQUESTED").toUpperCase(),
    displayStatus: null,
    reason: request.reason || "",
    description: request.notes || "",
    createdAt: request.requestedAt || order.createdAt,
  };
}

function getReturnStatus(record) {
  return String(record.displayStatus || record.status || "REQUESTED").toUpperCase();
}

function getReturnStatusGroup(record) {
  const status = getReturnStatus(record);

  if (status === "REFUNDED") return "refunded";
  if (status === "REJECTED") return "rejected";
  if (["APPROVED", "ACCEPTED", "PICKUP_SCHEDULED", "IN_TRANSIT", "RECEIVED"].includes(status)) {
    return "approved";
  }
  return "pending";
}

function formatReturnDate(value, options = { day: "2-digit", month: "short", year: "numeric" }) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleString("en-IN", options);
}

async function fetchReturnRequests() {
    const list = document.getElementById("returnList");

    if (!list) return;

    try {
        list.setAttribute("aria-busy", "true");

        const response = await fetch("/admin/returns/list", {
            method: "GET",
            headers: {
                "Accept": "application/json"
            },
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error(`Request failed: ${response.status}`);
        }

        const data = await response.json();

        if (!data.success) {
            if (data.message === "Empty returns") {
                returnRequests = [];
                loadReturns();
                return;
            }
            throw new Error(data.message || "Unable to fetch returns");
        }

        if (!Array.isArray(data.returns)) {
            throw new Error("The returns response did not contain a valid returns list.");
        }
        returnRequests = data.returns
          .filter((order) => order && order.returnRequest)
          .map(normalizeReturnOrder);
        loadReturns();

    } catch (error) {
        console.error("Error fetching return requests:", error);

        list.innerHTML = `
            <div class="empty-row">
                Failed to load return requests. Please try again.
            </div>
        `;

        showToast("Failed to load return requests.");

    } finally {
        list.setAttribute("aria-busy", "false");
    }
}
const RETURN_PAGE_SIZE = 5;
const returnState = { search: "", status: "", page: 1 };

function getFilteredReturns() {
    const query = returnState.search.toLowerCase();

    return returnRequests.filter((item) => {
        const matchesStatus =
            !returnState.status ||
            getReturnStatusGroup(item) === returnState.status;

        const searchableText = [
            item.returnId,
            item.order?.orderId,
            item.user?.name,
            item.user?.phone,
            ...item.products.map((product) => product.productName),
            item.reason
        ].join(" ").toLowerCase();

        return matchesStatus &&
            (!query || searchableText.includes(query));
    });
}

function loadReturns() {
  const list = document.getElementById("returnList");
  if (!list) return;

  const filteredReturns = getFilteredReturns();
  const totalPages = Math.max(1, Math.ceil(filteredReturns.length / RETURN_PAGE_SIZE));
  returnState.page = Math.min(returnState.page, totalPages);
  const start = (returnState.page - 1) * RETURN_PAGE_SIZE;

  list.setAttribute("aria-busy", "true");
  renderReturns(filteredReturns.slice(start, start + RETURN_PAGE_SIZE));
  renderPagination(returnState.page, totalPages);
  renderSummary({
    total: returnRequests.length,

    pending: returnRequests.filter((item) => getReturnStatusGroup(item) === "pending").length,
    approved: returnRequests.filter((item) => getReturnStatusGroup(item) === "approved").length,
    refunded: returnRequests.filter((item) => getReturnStatusGroup(item) === "refunded").length,
    rejected: returnRequests.filter((item) => getReturnStatusGroup(item) === "rejected").length
});
  list.setAttribute("aria-busy", "false");
}

function renderSummary(s) {
  const set = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = String(v ?? 0);
  };
  set("totalReturnCount", s.total);
  set("pendingReturnCount", s.pending);
  set("approvedReturnCount", s.approved);
  set("refundedReturnCount", s.refunded);
  set("rejectedReturnCount", s.rejected);
}

function renderReturns(returns) {
  const list = document.getElementById("returnList");
  list.innerHTML = "";

  if (!returns || returns.length === 0) {
    list.innerHTML = '<div class="empty-row">No return requests found.</div>';
    return;
  }

  returns.forEach((r) => {
    const st = getReturnStatusGroup(r);
    const statusLabel = cap(getReturnStatus(r));
    const shortId = r.returnId || String(r._id).slice(-8).toUpperCase();
    const orderId = r.order?.orderId || "";
    const date = formatReturnDate(r.createdAt);
    const product = r.products[0];
    const productName = product?.productName || "Product";
    const additionalItems = r.products.length > 1
      ? ` + ${r.products.length - 1} more`
      : "";

    let actions = "";
    if (st === "pending") {
      actions += `
        <button class="icon-btn approve-btn" type="button" title="Approve return" aria-label="Approve return ${escapeHtml(shortId)}" data-id="${escapeHtml(r._id)}" data-id-label="${escapeHtml(shortId)}"><span class="material-symbols-outlined" aria-hidden="true">check</span></button>
        <button class="icon-btn reject-btn" type="button" title="Reject return" aria-label="Reject return ${escapeHtml(shortId)}" data-id="${escapeHtml(r._id)}"><span class="material-symbols-outlined" aria-hidden="true">close</span></button>`;
    }
    actions += `<a href="/admin/return/view?orderId=${encodeURIComponent(orderId)}" class="view-btn" title="View return details for ${escapeHtml(shortId)}"><span class="material-symbols-outlined" aria-hidden="true">visibility</span>View</a>`;

    const orderLabel = (orderId && orderId !== shortId) ? ` · Order #${escapeHtml(orderId)}` : "";
    const row = document.createElement("div");
    row.className = "return-row";
    row.innerHTML = `
      <div class="cat-cell">
        ${product?.image
          ? `<img class="cat-thumb" src="${escapeHtml(product.image)}" alt="" loading="lazy">`
          : '<span class="cat-thumb cat-thumb-fallback material-symbols-outlined" aria-hidden="true">assignment_return</span>'}
        <div>
          <span class="cat-name">${escapeHtml(productName + additionalItems)}</span>
          <span class="cell-desc">#${escapeHtml(shortId)}${orderLabel} · ${escapeHtml(r.user?.name || "Guest")}</span>
        </div>
      </div>

      <div class="row-products row-date">
        <span class="row-products-label">Requested</span>
        <span class="row-products-count order-date">${escapeHtml(date)}</span>
      </div>

      <div class="row-products row-reason">
        <span class="row-products-label">Reason</span>
        <span class="row-products-count" title="${escapeHtml(r.reason || "")}">${escapeHtml(r.reason || "—")}</span>
      </div>

      <div class="row-products row-amount">
        <span class="row-products-label">Return amount</span>
        <span class="row-products-count">${r.amount == null ? "—" : money(r.amount)}</span>
      </div>

      <span class="status-badge order-status status-${escapeHtml(st)}" aria-live="polite">${escapeHtml(statusLabel)}</span>

      <div class="actions-cell">${actions}</div>`;
    list.appendChild(row);
  });
}

function renderPagination(currentPage, totalPages) {
  const info = document.getElementById("paginationInfo");
  const controls = document.getElementById("paginationControls");
  if (!controls) return;

  currentPage = Number(currentPage) || 1;
  totalPages = Number(totalPages) || 1;
  if (info) info.textContent = `Page ${currentPage} of ${totalPages}`;

  const btn = (label, page, { active = false, disabled = false } = {}) =>
    `<a href="#" class="page-btn ${active ? "active" : ""} ${disabled ? "disabled" : ""}" data-page="${page}" ${active ? 'aria-current="page"' : ""}>${label}</a>`;

  let html = btn("‹", currentPage - 1, { disabled: currentPage <= 1 });
  for (let i = 1; i <= totalPages; i++) html += btn(i, i, { active: i === currentPage });
  html += btn("›", currentPage + 1, { disabled: currentPage >= totalPages });
  controls.innerHTML = html;
}

/* ===== SEARCH + FILTER + PAGING ===== */
function initSearch() {
  const form = document.getElementById("searchForm");
  const input = document.getElementById("searchInput");
  const clearBtn = document.getElementById("clearSearchBtn");
  const statusFilter = document.getElementById("statusFilter");
  const controls = document.getElementById("paginationControls");
  if (!form || !input) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    returnState.search = input.value.trim();
    returnState.status = statusFilter?.value || "";
    returnState.page = 1;
    loadReturns();
  });

  statusFilter?.addEventListener("change", () => {
    returnState.status = statusFilter.value;
    returnState.page = 1;
    loadReturns();
  });

  clearBtn?.addEventListener("click", () => {
    input.value = "";
    if (statusFilter) statusFilter.value = "";
    returnState.search = "";
    returnState.status = "";
    returnState.page = 1;
    loadReturns();
  });

  controls?.addEventListener("click", (e) => {
    const link = e.target.closest(".page-btn");
    if (!link) return;
    e.preventDefault();
    if (link.classList.contains("disabled") || link.classList.contains("active")) return;
    returnState.page = Number(link.dataset.page) || 1;
    loadReturns();
  });

  loadReturns();
}

/* ===== APPROVE / REFUND (confirm modal) ===== */
function initConfirmActions() {
  const overlay = document.getElementById("confirmModalOverlay");
  const title = document.getElementById("confirmTitle");
  const text = document.getElementById("confirmText");
  const confirmBtn = document.getElementById("confirmActionBtn");
  const cancelBtn = document.getElementById("cancelConfirmBtn");
  const closeBtn = document.getElementById("closeConfirmModalBtn");
  if (!overlay || !confirmBtn) return;

  let pending = null; // { action, id }

  const close = () => {
    closeOverlay(overlay);
    pending = null;
  };

  document.addEventListener("click", (e) => {
    const approve = e.target.closest(".approve-btn");
    const refund = e.target.closest(".refund-btn");
    const btn = approve || refund;
    if (!btn) return;

    const action = approve ? "approve" : "refund";
    pending = { action, id: btn.dataset.id };
    title.textContent = approve ? "Approve Return" : "Mark as Refunded";
    text.textContent = approve
      ? `Approve return request #${btn.dataset.idLabel}? This change will only apply on this page.`
      : `Mark return request #${btn.dataset.idLabel} as refunded? This change will only apply on this page.`;
    confirmBtn.textContent = approve ? "Approve" : "Confirm";
    openOverlay(overlay);
  });

  cancelBtn.addEventListener("click", close);
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

  confirmBtn.addEventListener("click", async () => {
    if (!pending) return;

    const { action, id } = pending;

    const endpoints = {
        approve: `/admin/returns/approve/${id}`,
        refund: `/admin/returns/refund/${id}`
    };

    try {
        confirmBtn.disabled = true;

        const response = await fetch(endpoints[action], {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Action failed");
        }

        close();

        showToast(data.message || "Action completed successfully");

        // Refresh data from database
        await fetchReturnRequests();

    } catch (error) {
        showToast(error.message || "Something went wrong");
    } finally {
        confirmBtn.disabled = false;
    }
});
}

/* ===== REJECT (reason required) ===== */
function initReject() {
  const overlay = document.getElementById("rejectModalOverlay");
  const form = document.getElementById("rejectForm");
  const reason = document.getElementById("rejectReason");
  const error = document.getElementById("rejectError");
  const cancelBtn = document.getElementById("cancelRejectBtn");
  const closeBtn = document.getElementById("closeRejectModalBtn");
  if (!overlay || !form) return;

  let currentId = null;

  const close = () => {
    closeOverlay(overlay);
    form.reset();
    error.textContent = "";
    currentId = null;
  };

  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".reject-btn");
    if (!btn) return;
    currentId = btn.dataset.id;
    openOverlay(overlay);
    reason.focus();
  });

  cancelBtn.addEventListener("click", close);
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => { if (e.target === overlay) close(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const text = reason.value.trim();

    // Validate rejection reason
    if (text.length < 5) {
        error.textContent = "Please enter a reason (at least 5 characters).";
        return;
    }

    error.textContent = "";

    if (!currentId) {
        showToast("Return request was not found.");
        return;
    }

    try {
        const response = await fetch(`/admin/returns/reject/${currentId}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "same-origin",
            body: JSON.stringify({
                adminNote: text
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Failed to reject return.");
        }

        close();

        showToast(data.message || "Return rejected successfully.");

        // Get updated data from database
        await fetchReturnRequests();

    } catch (err) {
        error.textContent = err.message || "Something went wrong.";
    }
});
}

/* Escape closes whichever modal is open */
function initEscape() {
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    document.querySelectorAll(".modal-overlay.show").forEach((o) => closeOverlay(o));
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initSidebarToggle();
  initActiveSidebar();
  initSearch();
  initConfirmActions();
  initReject();
  initEscape();

  fetchReturnRequests();
});