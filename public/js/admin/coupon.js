/* =====================================================================
   COUPON MANAGEMENT (admin)
   Same structure as offer.js: one init function per feature, all called
   from DOMContentLoaded, each one verifying its elements first.

   Search and pagination are applied to the coupon rows rendered by the page.

   Coupon fields used: code, discountType ("percentage" | "fixed" |
   "free_shipping"), discountValue, usageLimit, usedCount, startDate,
   endDate, status (boolean on/off flag).
   ===================================================================== */

const ROUTES = {
  add: "/admin/coupon/add",
  edit: (id) => `/admin/coupon/edit/${id}`,
  remove: (id) => `/admin/coupon/delete/${id}`,
  activate: (id) => `/admin/coupon/list/${id}`,
  deactivate: (id) => `/admin/coupon/unlist/${id}`,
};

/* ===== SHARED HELPERS ===== */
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

function formatDate(value) {
  if (!value) return "No expiry";
  const d = new Date(value);
  if (isNaN(d)) return "No expiry";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toDateInputValue(value) {
  if (!value) return "";
  const d = new Date(value);
  return isNaN(d) ? "" : d.toISOString().slice(0, 10);
}

function getTodayDateInputValue() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

/* Display state from dates, usage and the on/off flag.
   Expired (date passed or usage used up) and scheduled win over the toggle. */
function getCouponState(coupon) {
  const now = new Date();
  const start = coupon.startDate ? new Date(coupon.startDate) : null;
  const end = coupon.endDate ? new Date(coupon.endDate) : null;
  const usedCount = Number(coupon.couponUsedCount ?? coupon.usedCount) || 0;
  const usedUp = coupon.usageLimit && usedCount >= coupon.usageLimit;

  if ((end && end < now) || usedUp) return "expired";
  if (start && start > now) return "scheduled";
  return coupon.status === true || coupon.status === "active" ? "active" : "inactive";
}

const STATE_LABELS = {
  active: "Listed",
  scheduled: "Scheduled",
  expired: "Expired",
  inactive: "Unlisted",
};

const TYPE_LABELS = {
  percentage: "Percentage",
  fixed: "Fixed amount",
  free_shipping: "Free shipping",
};

const TYPE_ICONS = {
  percentage: "%",
  fixed: "₹",
  free_shipping: "🚚",
};

function getValueLabel(coupon) {
  if (coupon.discountType === "percentage") return `${coupon.discountValue}% OFF`;
  if (coupon.discountType === "fixed") return `₹${Number(coupon.discountValue).toFixed(2)}`;
  return "FREE SHIP";
}

/* ===== CLIENT-SIDE SEARCH + TYPE FILTER + PAGINATION ===== */
let currentSearchState = { search: "", discountType: "", page: 1 };

function initSearchAndFilter() {
  const searchInput = document.getElementById("searchInput");
  const pageInput = document.getElementById("pageInput");
  const clearBtn = document.getElementById("clearSearchBtn");
  const searchBtn = document.getElementById("searchSubmitBtn");
  const typeFilter = document.getElementById("typeFilter");
  const couponList = document.getElementById("couponList");

  if (!searchInput || !pageInput || !typeFilter || !couponList) {
    console.warn("[coupon search] Missing elements — search is disabled.");
    return;
  }

  const rows = Array.from(couponList.querySelectorAll(".coupon-row"));
  const pageSize = 10;

  function runSearch(page = 1) {
    currentSearchState = {
      search: searchInput.value.trim(),
      discountType: typeFilter.value,
      page,
    };
    pageInput.value = String(page);

    const filteredRows = rows.filter((row) => {
      const code = row.querySelector(".code-chip")?.textContent.trim().toLowerCase() || "";
      const couponType = row.querySelector(".edit-btn")?.dataset.discountType || "";
      return code.includes(currentSearchState.search.toLowerCase()) &&
        (!currentSearchState.discountType || couponType === currentSearchState.discountType);
    });

    const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
    currentSearchState.page = Math.min(currentSearchState.page, totalPages);
    pageInput.value = String(currentSearchState.page);

    const firstRow = (currentSearchState.page - 1) * pageSize;
    const visibleRows = new Set(filteredRows.slice(firstRow, firstRow + pageSize));
    rows.forEach((row) => {
      row.style.display = visibleRows.has(row) ? "" : "none";
    });

    let emptyRow = couponList.querySelector(".empty-row");
    if (filteredRows.length === 0) {
      if (!emptyRow) {
        emptyRow = document.createElement("div");
        emptyRow.className = "empty-row";
        couponList.appendChild(emptyRow);
      }
      emptyRow.textContent = rows.length
        ? "No coupons match your search."
        : "No coupons found. Create a coupon to get started.";
    } else {
      emptyRow?.remove();
    }

    renderPagination({
      totalCount: filteredRows.length,
      totalPage: totalPages,
      currentPage: currentSearchState.page,
      limit: pageSize,
    });
  }

  // A fresh search or filter change always starts on page 1.
  searchBtn?.addEventListener("click", () => runSearch(1));
  typeFilter.addEventListener("change", () => runSearch(1));

  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runSearch(1);
    }
  });

  clearBtn?.addEventListener("click", () => {
    searchInput.value = "";
    runSearch(1);
  });

  // Pagination links are delegated so they keep working after re-render.
  document.addEventListener("click", (e) => {
    const link = e.target.closest("#paginationControls .page-btn");
    if (!link) return;
    e.preventDefault();
    if (link.classList.contains("disabled") || link.classList.contains("active")) return;

    const page = Number(link.dataset.page);
    if (page) runSearch(page);
  });

  window.refreshCoupons = () => window.location.reload();
}

function renderCoupons(coupons, showDemoCoupon = false) {
  const couponList = document.getElementById("couponList");
  couponList.innerHTML = "";

  if (!coupons || coupons.length === 0) {
    if (showDemoCoupon) {
      couponList.innerHTML = `
        <div class="coupon-row demo-coupon-row" data-coupon-id="demo-coupon" aria-label="Demo coupon preview">
          <div class="col-code">
            <span class="code-chip">WELCOME10</span>
          </div>
          <div class="col-type">
            <span class="type-icon">%</span>
            <span class="type-label">Percentage</span>
          </div>
          <div class="col-value">10% OFF</div>
          <div class="col-usage">
            <div class="usage-meta">
              <span>0 / 100</span>
              <span class="usage-pct">0%</span>
            </div>
            <div class="usage-track"><div class="usage-fill" style="width:0%"></div></div>
          </div>
          <div class="col-expiry">
            <span class="expiry-date">31 Dec 2026</span>
          </div>
          <div class="col-status">
            <span class="status-badge status-active">Listed</span>
          </div>
          <div class="col-actions actions-cell demo-coupon-actions">
            <button class="icon-btn edit-btn" type="button" title="Edit demo coupon"
              data-demo="true" data-id="demo-coupon" data-code="WELCOME10"
              data-discount-type="percentage" data-discount-value="10"
              data-min-order-limit="0" data-max-order-limit=""
              data-usage-limit="100" data-start="2026-01-01" data-end="2026-12-31">✏️</button>
            <button class="block-btn demo-toggle-btn" type="button" title="Unlist demo coupon"
              aria-label="Unlist demo coupon" data-demo="true" data-id="demo-coupon"></button>
            <button class="icon-btn delete-btn" type="button" title="Delete demo coupon"
              data-demo="true" data-id="demo-coupon" data-name="WELCOME10">🗑️</button>
          </div>
        </div>`;
      return;
    }

    couponList.innerHTML = `<div class="empty-row">No coupons found. Try a different search or create one.</div>`;
    return;
  }

  coupons.forEach((coupon) => {
    const state = getCouponState(coupon);
    const limit = Number(coupon.usageLimit) || 0;
    const used = Math.max(0, Number(coupon.couponUsedCount ?? coupon.usedCount) || 0);
    const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;

    const row = document.createElement("div");
    row.className = `coupon-row${state === "expired" ? " is-expired" : ""}`;
    row.dataset.couponId = coupon._id;

    row.innerHTML = `
      <div class="col-code">
        <span class="code-chip">${escapeHtml(coupon.code)}</span>
      </div>

      <div class="col-type">
        <span class="type-icon">${TYPE_ICONS[coupon.discountType] || ""}</span>
        <span class="type-label">${escapeHtml(TYPE_LABELS[coupon.discountType] || coupon.discountType)}</span>
      </div>

      <div class="col-value">${escapeHtml(getValueLabel(coupon))}</div>

      <div class="col-usage">
        <div class="usage-meta">
          <span>${used.toLocaleString("en-IN")} / ${limit.toLocaleString("en-IN")}</span>
          <span class="usage-pct">${pct}%</span>
        </div>
        <div class="usage-track"><div class="usage-fill${pct >= 100 ? " is-full" : ""}" style="width:${pct}%"></div></div>
      </div>

      <div class="col-expiry">
        <span class="expiry-date">${formatDate(coupon.endDate)}</span>
      </div>

      <div class="col-status">
        <span class="status-badge status-${state}" data-status-id="${coupon._id}">${STATE_LABELS[state]}</span>
      </div>

      <div class="col-actions actions-cell">
        <button class="icon-btn edit-btn" title="Edit"
          data-id="${coupon._id}"
          data-code="${escapeHtml(coupon.code)}"
          data-discount-type="${escapeHtml(coupon.discountType)}"
          data-discount-value="${escapeHtml(coupon.discountValue ?? "")}"
          data-min-order-limit="${escapeHtml(coupon.minOrderLimit ?? "")}"
          data-max-order-limit="${escapeHtml(coupon.maxOrderLimit ?? "")}"
          data-usage-limit="${limit || ""}"
          data-start="${toDateInputValue(coupon.startDate)}"
          data-end="${toDateInputValue(coupon.endDate)}">✏️</button>

        <button class="icon-btn delete-btn" title="Delete"
          data-id="${coupon._id}"
          data-name="${escapeHtml(coupon.code)}">🗑️</button>

        ${
          coupon.status
            ? `<button class="block-btn" title="Deactivate coupon" data-id="${coupon._id}"></button>`
            : `<button class="unblock-btn" title="Activate coupon" data-id="${coupon._id}"></button>`
        }
      </div>`;

    couponList.appendChild(row);
  });
}

function renderPagination({ totalCount = 0, totalPage = 1, currentPage = 1, limit = 10 }) {
  const info = document.getElementById("paginationInfo");
  const controls = document.getElementById("paginationControls");
  if (!info || !controls) return;

  const from = totalCount === 0 ? 0 : (currentPage - 1) * limit + 1;
  const to = Math.min(currentPage * limit, totalCount);
  info.textContent = `Showing ${from}–${to} of ${totalCount} coupons`;

  const prev = Math.max(1, currentPage - 1);
  const next = Math.min(totalPage, currentPage + 1);

  let html = `<a class="page-btn ${currentPage <= 1 ? "disabled" : ""}" href="#" data-page="${prev}">‹</a>`;
  for (let i = 1; i <= totalPage; i++) {
    html += `<a class="page-btn ${i === currentPage ? "active" : ""}" href="#" data-page="${i}">${i}</a>`;
  }
  html += `<a class="page-btn ${currentPage >= totalPage ? "disabled" : ""}" href="#" data-page="${next}">›</a>`;

  controls.innerHTML = html;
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

/* ===== ACTIVATE / DEACTIVATE TOGGLE ===== */
function initToggle() {
  document.addEventListener("click", async (e) => {
    const button = e.target.closest(".block-btn, .unblock-btn");
    if (!button) return;

    if (button.dataset.demo === "true") {
      const isListed = button.classList.contains("block-btn");
      button.classList.toggle("block-btn", !isListed);
      button.classList.toggle("unblock-btn", isListed);
      button.title = isListed ? "List demo coupon" : "Unlist demo coupon";
      button.setAttribute("aria-label", button.title);

      const badge = button.closest(".coupon-row")?.querySelector(".status-badge");
      if (badge) {
        badge.className = `status-badge status-${isListed ? "inactive" : "active"}`;
        badge.textContent = isListed ? "Unlisted" : "Listed";
      }
      return;
    }

    const couponId = button.dataset.id;
    if (!couponId) {
      showToast("Coupon ID is missing.");
      return;
    }

    // block-btn = currently on, unblock-btn = currently off
    const isCurrentlyOn = button.classList.contains("block-btn");
    const url = isCurrentlyOn ? ROUTES.deactivate(couponId) : ROUTES.activate(couponId);

    try {
      button.disabled = true;

      const response = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update coupon");
      }

      // Update the toggle in place
      button.classList.toggle("block-btn", !isCurrentlyOn);
      button.classList.toggle("unblock-btn", isCurrentlyOn);
      button.title = isCurrentlyOn ? "Activate coupon" : "Deactivate coupon";

      // Dates / usage can still override the toggle (an expired coupon
      // stays "Expired" when switched on), so prefer the server's row.
      const row = button.closest(".coupon-row");
      const badge = row?.querySelector(".status-badge");
      if (badge) {
        const state = data.coupon
          ? getCouponState(data.coupon)
          : badge.classList.contains("status-expired")
            ? "expired"
            : badge.classList.contains("status-scheduled")
              ? "scheduled"
              : isCurrentlyOn
                ? "inactive"
                : "active";

        badge.className = `status-badge status-${state}`;
        badge.textContent = STATE_LABELS[state];
      }

      showToast(isCurrentlyOn ? "Coupon deactivated." : "Coupon activated.");
    } catch (error) {
      console.error("Toggle error:", error);
      showToast(error.message || "Something went wrong.");
    } finally {
      button.disabled = false;
    }
  });
}

/* ===== DELETE ===== */
function initDeleteButtons() {
  const overlay = document.getElementById("deleteModalOverlay");
  const closeBtn = document.getElementById("closeDeleteModalBtn");
  const cancelBtn = document.getElementById("cancelDeleteBtn");
  const confirmBtn = document.getElementById("confirmDeleteBtn");
  const idInput = document.getElementById("deleteCouponId");
  const nameEl = document.getElementById("deleteCouponName");

  if (!overlay || !closeBtn || !cancelBtn || !confirmBtn || !idInput || !nameEl) {
    console.warn("[coupon delete] Missing delete modal elements.");
    return;
  }

  function closeDeleteModal() {
    overlay.classList.remove("show");
    document.body.style.overflow = "";
    idInput.value = "";
    nameEl.textContent = "";
  }

  document.addEventListener("click", (e) => {
    const deleteBtn = e.target.closest(".delete-btn");
    if (!deleteBtn) return;

    idInput.value = deleteBtn.dataset.id;
    nameEl.textContent = deleteBtn.dataset.name || "";
    overlay.classList.add("show");
    document.body.style.overflow = "hidden";
  });

  closeBtn.addEventListener("click", closeDeleteModal);
  cancelBtn.addEventListener("click", closeDeleteModal);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeDeleteModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && overlay.classList.contains("show")) closeDeleteModal();
  });

  confirmBtn.addEventListener("click", async () => {
    const couponId = idInput.value;
    if (!couponId) {
      showToast("Coupon ID is missing.");
      return;
    }

    if (couponId === "demo-coupon") {
      closeDeleteModal();
      document.querySelector('[data-coupon-id="demo-coupon"]')?.remove();
      renderPagination({ totalCount: 0 });
      showToast("Demo coupon removed from this preview.");
      return;
    }

    try {
      confirmBtn.disabled = true;
      confirmBtn.textContent = "Deleting...";

      const response = await fetch(ROUTES.remove(couponId), { method: "DELETE" });
      const data = await response.json();

      if (data.success) {
        closeDeleteModal();
        showToast("Coupon deleted.");
        window.refreshCoupons?.();
      } else {
        showToast(data.message || "Failed to delete coupon.");
      }
    } catch (error) {
      console.error("Delete coupon error:", error);
      showToast("Something went wrong.");
    } finally {
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Delete";
    }
  });
}

/* ===== CREATE / EDIT MODAL ===== */
function initCouponModal() {
  const overlay = document.getElementById("couponModalOverlay");
  const modalTitle = document.getElementById("modalTitle");
  const openAddBtn = document.getElementById("openAddModalBtn");
  const closeBtn = document.getElementById("closeModalBtn");
  const cancelBtn = document.getElementById("cancelModalBtn");
  const form = document.getElementById("couponForm");
  const saveBtn = document.getElementById("saveCouponBtn");

  const idInput = document.getElementById("couponId");
  const codeInput = document.getElementById("couponCode");
  const discountTypeSelect = document.getElementById("discountType");
  const discountValueGroup = document.getElementById("discountValueGroup");
  const discountValueInput = document.getElementById("discountValue");
  const discountValueLabel = document.getElementById("discountValueLabel");
  const minOrderLimitInput = document.getElementById("minOrderLimit");
  const maxOrderLimitInput = document.getElementById("maxOrderLimit");
  const usageLimitInput = document.getElementById("usageLimit");
  const startInput = document.getElementById("startDate");
  const endInput = document.getElementById("endDate");

  const errorEls = {
    code: document.getElementById("codeError"),
    discountType: document.getElementById("discountTypeError"),
    discountValue: document.getElementById("discountValueError"),
    minOrderLimit: document.getElementById("minOrderLimitError"),
    maxOrderLimit: document.getElementById("maxOrderLimitError"),
    usageLimit: document.getElementById("usageLimitError"),
    startDate: document.getElementById("startDateError"),
    endDate: document.getElementById("endDateError"),
  };

  const required = {
    couponModalOverlay: overlay,
    modalTitle,
    openAddModalBtn: openAddBtn,
    closeModalBtn: closeBtn,
    cancelModalBtn: cancelBtn,
    couponForm: form,
    saveCouponBtn: saveBtn,
    couponId: idInput,
    couponCode: codeInput,
    discountType: discountTypeSelect,
    discountValueGroup,
    discountValue: discountValueInput,
    minOrderLimit: minOrderLimitInput,
    maxOrderLimit: maxOrderLimitInput,
    usageLimit: usageLimitInput,
    startDate: startInput,
    endDate: endInput,
  };

  const missing = Object.entries(required)
    .filter(([, el]) => !el)
    .map(([id]) => id);

  if (missing.length) {
    console.warn("[coupon modal] Could not initialize — missing elements:", missing.join(", "));
    return;
  }

  function clearErrors() {
    Object.values(errorEls).forEach((el) => el && (el.textContent = ""));
  }

  /* Label, placeholder and visibility of the value field follow the type. */
  function syncDiscountField() {
    const type = discountTypeSelect.value;
    const isPercent = type === "percentage";
    const isFree = type === "free_shipping";

    discountValueGroup.hidden = isFree;
    discountValueLabel.textContent = isPercent ? "Discount (%)" : "Discount (₹)";
    discountValueInput.placeholder = isPercent ? "e.g. 20" : "e.g. 500";

    if (isPercent) discountValueInput.max = "90";
    else discountValueInput.removeAttribute("max");

    if (isFree) discountValueInput.value = "";
  }

  function resetForm() {
    form.reset();
    idInput.value = "";
    clearErrors();
    syncDiscountField();
  }

  function syncEndDateMinimum() {
    const today = getTodayDateInputValue();
    const minEndDate = startInput.value > today ? startInput.value : today;
    endInput.min = minEndDate;

    if (!idInput.value && endInput.value && endInput.value < minEndDate) {
      endInput.value = minEndDate;
    }
  }

  function openModal(mode, data) {
    resetForm();
    clearErrors();
    const today = getTodayDateInputValue();
    startInput.min = today;

    if (mode === "edit" && data) {
      modalTitle.textContent = "Edit Coupon";
      idInput.value = data.id;
      codeInput.value = data.code || "";
      discountTypeSelect.value = data.discountType || "percentage";
      syncDiscountField();
      discountValueInput.value = data.discountValue || "";
      minOrderLimitInput.value = data.minOrderLimit || "";
      maxOrderLimitInput.value = data.maxOrderLimit || "";
      usageLimitInput.value = data.usageLimit || "";
      startInput.value = toDateInputValue(data.start);
      endInput.value = toDateInputValue(data.end);
    } else {
      modalTitle.textContent = "Create Coupon";
      startInput.value = today;
      endInput.value = today;
    }

    syncEndDateMinimum();
    overlay.classList.add("show");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    overlay.classList.remove("show");
    document.body.style.overflow = "";
    setTimeout(resetForm, 180);
  }

  openAddBtn.addEventListener("click", () => openModal("add"));
  closeBtn.addEventListener("click", closeModal);
  cancelBtn.addEventListener("click", closeModal);

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && overlay.classList.contains("show")) closeModal();
  });

  discountTypeSelect.addEventListener("change", syncDiscountField);
  startInput.addEventListener("change", syncEndDateMinimum);

  // Codes are always stored uppercase with no spaces.
  codeInput.addEventListener("input", () => {
    codeInput.value = codeInput.value.toUpperCase().replace(/\s+/g, "");
  });

  // Delegated so rows added by AJAX still open the edit modal.
  document.addEventListener("click", (e) => {
    const editBtn = e.target.closest(".edit-btn");
    if (!editBtn) return;

    openModal("edit", {
      id: editBtn.dataset.id,
      code: editBtn.dataset.code,
      discountType: editBtn.dataset.discountType,
      discountValue: editBtn.dataset.discountValue,
      minOrderLimit: editBtn.dataset.minOrderLimit,
      maxOrderLimit: editBtn.dataset.maxOrderLimit,
      usageLimit: editBtn.dataset.usageLimit,
      start: editBtn.dataset.start,
      end: editBtn.dataset.end,
    });
  });

  function validateForm() {
    clearErrors();
    let valid = true;
    const fail = (key, msg) => {
      if (errorEls[key]) errorEls[key].textContent = msg;
      valid = false;
    };

    const code = codeInput.value.trim();
    if (!code) fail("code", "Coupon code is required.");
    else if (!/^[A-Z0-9_-]{4,20}$/.test(code)) {
      fail("code", "Use 4–20 letters, numbers, - or _.");
    }

    if (discountTypeSelect.value !== "free_shipping") {
      const value = Number(discountValueInput.value);
      if (!discountValueInput.value) {
        fail("discountValue", "Discount value is required.");
      } else if (!Number.isFinite(value) || value <= 0) {
        fail("discountValue", "Enter a value greater than 0.");
      } else if (discountTypeSelect.value === "percentage" && value > 90) {
        fail("discountValue", "Percentage cannot be more than 90.");
      }
    }

    const minOrderVal = minOrderLimitInput.value.trim();
    const maxOrderVal = maxOrderLimitInput.value.trim();

    if (minOrderVal !== "") {
      const minLimit = Number(minOrderVal);
      if (!Number.isFinite(minLimit) || minLimit < 0) {
        fail("minOrderLimit", "Enter a valid minimum order limit (0 or more).");
      }
    }

    if (maxOrderVal !== "") {
      const maxLimit = Number(maxOrderVal);
      if (!Number.isFinite(maxLimit) || maxLimit <= 0) {
        fail("maxOrderLimit", "Enter a valid maximum order limit greater than 0.");
      }
    }

    if (minOrderVal !== "" && maxOrderVal !== "") {
      if (Number(maxOrderVal) < Number(minOrderVal)) {
        fail("maxOrderLimit", "Maximum order limit must be greater than or equal to minimum order limit.");
      }
    }

    const limit = Number(usageLimitInput.value);
    if (!usageLimitInput.value) {
      fail("usageLimit", "Usage limit is required.");
    } else if (!Number.isInteger(limit) || limit < 1) {
      fail("usageLimit", "Enter a whole number of 1 or more.");
    }

    if (!startInput.value) fail("startDate", "Start date is required.");
    if (!endInput.value) fail("endDate", "Expiry date is required.");

    if (startInput.value && endInput.value) {
      if (new Date(endInput.value) < new Date(startInput.value)) {
        fail("endDate", "Expiry date must be on or after the start date.");
      }
    }

    return valid;
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    const isEdit = !!idInput.value;
    const url = isEdit ? ROUTES.edit(idInput.value) : ROUTES.add;
    const isFree = discountTypeSelect.value === "free_shipping";

    const payload = {
      code: codeInput.value.trim(),
      discountType: discountTypeSelect.value,
      discountValue: isFree ? 0 : Number(discountValueInput.value),
      minOrderLimit: minOrderLimitInput.value ? Number(minOrderLimitInput.value) : 0,
      maxOrderLimit: maxOrderLimitInput.value ? Number(maxOrderLimitInput.value) : null,
      usageLimit: Number(usageLimitInput.value),
      startDate: startInput.value,
      endDate: endInput.value,
    };

    if (idInput.value === "demo-coupon") {
      const row = document.querySelector('[data-coupon-id="demo-coupon"]');
      if (row) {
        const editBtn = row.querySelector(".edit-btn");
        const typeLabel = TYPE_LABELS[payload.discountType];
        const valueLabel = payload.discountType === "percentage"
          ? `${payload.discountValue}% OFF`
          : payload.discountType === "fixed"
            ? `₹${payload.discountValue.toFixed(2)}`
            : "FREE SHIP";
        const expiry = payload.endDate
          ? formatDate(`${payload.endDate}T00:00:00`)
          : "No expiry";

        row.querySelector(".code-chip").textContent = payload.code;
        row.querySelector(".type-icon").textContent = TYPE_ICONS[payload.discountType] || "";
        row.querySelector(".type-label").textContent = typeLabel;
        row.querySelector(".col-value").textContent = valueLabel;
        row.querySelector(".usage-meta span:first-child").textContent =
          `0 / ${payload.usageLimit.toLocaleString("en-IN")}`;
        row.querySelector(".expiry-date").textContent = expiry;
        if (editBtn) {
          Object.assign(editBtn.dataset, {
            code: payload.code,
            discountType: payload.discountType,
            discountValue: String(payload.discountValue),
            minOrderLimit: String(payload.minOrderLimit),
            maxOrderLimit: payload.maxOrderLimit === null ? "" : String(payload.maxOrderLimit),
            usageLimit: String(payload.usageLimit),
            start: payload.startDate,
            end: payload.endDate,
          });
        }
        const deleteBtn = row.querySelector(".delete-btn");
        if (deleteBtn) deleteBtn.dataset.name = payload.code;
      }

      showToast("Demo coupon updated in this preview only.");
      closeModal();
      return;
    }   

    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";

    try {
        console.log("payload :", payload)
      const response = await fetch(url, {
        method: isEdit ? "PUT" : "POST", 
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();

      if (data.success) {
        showToast(isEdit ? "Coupon updated." : "Coupon created.");
        closeModal();
        window.refreshCoupons?.();
      } else if (data.field && errorEls[data.field]) {
        errorEls[data.field].textContent = data.message;
      } else {
        console.log("failed")
        showToast(data.message || "Failed to save coupon.");
      }
    } catch (error) {
      console.error("Save coupon error:", error);
      showToast("Something went wrong.");
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = "Save Coupon";
    }
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initSearchAndFilter();
  initSidebarToggle();
  initActiveSidebar();
  initToggle();
  initDeleteButtons();
  initCouponModal();

});