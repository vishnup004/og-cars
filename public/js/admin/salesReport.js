/**
 * OG_CARS Admin — Sales Report Client Application
 * Pure client-side frontend implementation (no backend modification required).
 * Handles data visualization, Chart.js graphs, Excel export, PDF printing, dynamic filtering, search & pagination.
 */

document.addEventListener("DOMContentLoaded", () => {
  initSalesReportApp();
});

function initSalesReportApp() {
  // Application State
  let currentPage = 1;
  const pageSize = 5;
  let searchTerm = "";
  let selectedStatus = "ALL";
  let selectedMethod = "ALL";
  let sortOrder = "newest"; // "newest" | "oldest"
  let selectedRangeKey = "last30";
  let rawTransactions = [];
  let reportData = null;
  let isLoading = false;
  let loadError = "";

  // Chart Instances
  let dailyChartInstance = null;
  let monthlyChartInstance = null;

  // Initialize UI & Components
  initCharts();
  initDatePresetDropdown();
  initTableEvents();
  initExportButtons();
  initMobileNavigation();

  // Load Data
  loadReportData(selectedRangeKey);

  /* ========================================================================
     1. CHART INITIALIZATION & VISUALIZATION
     ======================================================================== */

  function initCharts() {
    initDailyRevenueChart({ labels: [], data: [] });
    initMonthlyRevenueChart({ labels: [], data: [] });
  }

  function initDailyRevenueChart(chartData) {
    const canvas = document.getElementById("dailyRevenueChart");
    if (!canvas || typeof Chart === "undefined") return;

    if (dailyChartInstance) {
      dailyChartInstance.destroy();
      dailyChartInstance = null;
    }

    const ctx = canvas.getContext("2d");

    // Vibrant cyan gradient
    const cyanGradient = ctx.createLinearGradient(0, 0, 0, 240);
    cyanGradient.addColorStop(0, "rgba(0, 210, 255, 0.40)");
    cyanGradient.addColorStop(0.65, "rgba(0, 210, 255, 0.08)");
    cyanGradient.addColorStop(1, "rgba(0, 210, 255, 0.0)");

    dailyChartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels: chartData.labels || [],
        datasets: [
          {
            label: "Revenue",
            data: chartData.data || [],
            borderColor: "#00d2ff",
            borderWidth: 3,
            tension: 0.38,
            fill: true,
            backgroundColor: cyanGradient,
            pointRadius: (chartData.labels && chartData.labels.length > 20) ? 1.5 : 3.5,
            pointBackgroundColor: "#00d2ff",
            pointHoverRadius: 6,
            pointHoverBackgroundColor: "#ffffff",
            pointHoverBorderColor: "#00d2ff",
            pointHoverBorderWidth: 3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 650,
          easing: "easeOutQuart"
        },
        interaction: {
          mode: "index",
          intersect: false
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#0d1627",
            titleColor: "#94a3b8",
            bodyColor: "#ffffff",
            borderColor: "#1e2f4a",
            borderWidth: 1,
            padding: 10,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              label: (item) => `Revenue: ₹${Number(item.raw || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false, drawBorder: false },
            ticks: {
              color: "#64748b",
              font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: "500" },
              maxTicksLimit: 12,
              maxRotation: 0,
              autoSkip: true
            }
          },
          y: {
            suggestedMin: 0,
            beginAtZero: true,
            suggestedMax: getChartSuggestedMax(chartData.data),
            grid: { color: "rgba(30, 47, 74, 0.4)", drawBorder: false },
            ticks: {
              color: "#64748b",
              font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 },
              callback: (value) => "₹" + Number(value).toLocaleString("en-IN")
            }
          }
        }
      }
    });
  }

  function initMonthlyRevenueChart(chartData) {
    const canvas = document.getElementById("monthlyRevenueChart");
    if (!canvas || typeof Chart === "undefined") return;

    if (monthlyChartInstance) {
      monthlyChartInstance.destroy();
      monthlyChartInstance = null;
    }

    const ctx = canvas.getContext("2d");

    // Vibrant coral / rose gradient
    const roseGradient = ctx.createLinearGradient(0, 0, 0, 240);
    roseGradient.addColorStop(0, "rgba(251, 113, 133, 0.38)");
    roseGradient.addColorStop(0.65, "rgba(251, 113, 133, 0.08)");
    roseGradient.addColorStop(1, "rgba(251, 113, 133, 0.0)");

    monthlyChartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels: chartData.labels || [],
        datasets: [
          {
            label: "Monthly Revenue",
            data: chartData.data || [],
            borderColor: "#fb7185",
            borderWidth: 3,
            tension: 0.38,
            fill: true,
            backgroundColor: roseGradient,
            pointRadius: 3.5,
            pointBackgroundColor: "#fb7185",
            pointHoverRadius: 6,
            pointHoverBackgroundColor: "#ffffff",
            pointHoverBorderColor: "#fb7185",
            pointHoverBorderWidth: 3
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 650,
          easing: "easeOutQuart"
        },
        interaction: {
          mode: "index",
          intersect: false
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#0d1627",
            titleColor: "#94a3b8",
            bodyColor: "#ffffff",
            borderColor: "#1e2f4a",
            borderWidth: 1,
            padding: 10,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              label: (item) => `Revenue: ₹${Number(item.raw || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false, drawBorder: false },
            ticks: {
              color: "#64748b",
              font: { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: "500" },
              maxTicksLimit: 12,
              maxRotation: 0
            }
          },
          y: {
            suggestedMin: 0,
            beginAtZero: true,
            suggestedMax: getChartSuggestedMax(chartData.data),
            grid: { color: "rgba(30, 47, 74, 0.4)", drawBorder: false },
            ticks: {
              color: "#64748b",
              font: { family: "'Plus Jakarta Sans', sans-serif", size: 11 },
              callback: (value) => "₹" + Number(value).toLocaleString("en-IN")
            }
          }
        }
      }
    });
  }

  function updateChartsData(dailyData, monthlyData) {
    if (dailyChartInstance) {
      dailyChartInstance.data.labels = dailyData.labels;
      dailyChartInstance.data.datasets[0].data = dailyData.data;
      dailyChartInstance.data.datasets[0].pointRadius = dailyData.labels.length > 20 ? 1.5 : 3.5;
      dailyChartInstance.options.scales.y.suggestedMax = getChartSuggestedMax(dailyData.data);
      dailyChartInstance.update();
    } else {
      initDailyRevenueChart(dailyData);
    }

    if (monthlyChartInstance) {
      monthlyChartInstance.data.labels = monthlyData.labels;
      monthlyChartInstance.data.datasets[0].data = monthlyData.data;
      monthlyChartInstance.options.scales.y.suggestedMax = getChartSuggestedMax(monthlyData.data);
      monthlyChartInstance.update();
    } else {
      initMonthlyRevenueChart(monthlyData);
    }
  }

  function getChartSuggestedMax(values) {
    const maxValue = Math.max(0, ...(values || []).map(Number).filter(Number.isFinite));
    return maxValue > 0 ? Math.ceil((maxValue * 1.2) / 100) * 100 : 1000;
  }

  /* ========================================================================
     2. DATA NORMALIZATION & ORDER RETRIEVAL
     ======================================================================== */

  function getLocalDateKey(date) {
    if (!date || isNaN(date.getTime())) return "";
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function normalizeOrder(order) {
    const rawDate = order.createdAt || order.updatedAt || "";
    const dateObject = new Date(rawDate);
    const isValidDate = dateObject.toString() !== "Invalid Date";
    const rawStatus = String(order.orderStatus || "PENDING").toUpperCase();
    const status = rawStatus.charAt(0) + rawStatus.slice(1).toLowerCase();
    const method = String(order.paymentMethod || "Unknown").toLowerCase();
    const payment = method === "cod" ? "COD" : method.charAt(0).toUpperCase() + method.slice(1);
    const amount = Number(order.totalAmount) || 0;

    return {
      orderId: String(order.orderId || order._id || ""),
      rawDate: isValidDate ? dateObject.toISOString() : "",
      dateObj: isValidDate ? dateObject : null,
      date: isValidDate
        ? dateObject.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
        : "—",
      customer: order.shippingAddress?.name || order.userId?.name || order.user?.name || "Customer",
      status,
      paymentStatus: String(order.paymentStatus || "PENDING").toUpperCase(),
      payment,
      amount,
      items: Array.isArray(order.items) ? order.items : []
    };
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  async function fetchAllOrders(rangeKey) {
    try {
      const { start, end } = getRangeDates(rangeKey);
      const monthlyStart = new Date(end.getFullYear(), end.getMonth() - 11, 1);
      const from = rangeKey === "allTime" ? new Date(2020, 0, 1) : new Date(Math.min(start.getTime(), monthlyStart.getTime()));
      const query = new URLSearchParams({ from: from.toISOString(), to: end.toISOString() });
      const response = await fetch(`/admin/sales-report/data?${query.toString()}`, {
        headers: { Accept: "application/json" },
        credentials: "same-origin"
      });

      if (!response.ok) {
        throw new Error(`Could not load sales report (${response.status}).`);
      }

      const result = await response.json();
      if (!result.success || !Array.isArray(result.orders)) {
        throw new Error(result.message || "The sales report response was not in the expected format.");
      }

      return result.orders.map(normalizeOrder);
    } catch (error) {
      console.warn("Unable to load orders from server:", error.message);
      loadError = error.message;
      return [];
    }
  }

  /* ========================================================================
     3. TIMELINE & REPORT DATA PROCESSING
     ======================================================================== */

  function getRangeDates(rangeKey) {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);

    if (rangeKey === "today") {
      // start is already today 00:00:00
    } else if (rangeKey === "last7") {
      start.setDate(start.getDate() - 6);
    } else if (rangeKey === "thisMonth") {
      start.setDate(1);
    } else if (rangeKey === "thisYear") {
      start.setMonth(0, 1);
    } else if (rangeKey === "allTime") {
      start = new Date(2020, 0, 1);
    } else {
      // Default: last30 (30 days total)
      start.setDate(start.getDate() - 29);
    }

    return { start, end };
  }

  function buildDailyTimeline(rangeKey, start, end, saleOrders) {
    const labels = [];
    const data = [];

    if (rangeKey === "today") {
      // Hourly slots: 8 slots (every 3 hours: 00:00 to 21:00)
      const hourSlots = ["00:00", "03:00", "06:00", "09:00", "12:00", "15:00", "18:00", "21:00"];
      const slotTotals = new Array(hourSlots.length).fill(0);

      saleOrders.forEach((order) => {
        if (!order.dateObj) return;
        const hour = order.dateObj.getHours();
        const slotIdx = Math.min(hourSlots.length - 1, Math.floor(hour / 3));
        slotTotals[slotIdx] += order.amount;
      });

      hourSlots.forEach((slot, idx) => {
        labels.push(slot);
        data.push(slotTotals[idx]);
      });

      setText("dailyChartTitle", "Revenue Trend (Hourly - Today)");
      setText("dailyChartSubtitle", "Hourly revenue distribution for today");
    } else if (rangeKey === "thisYear") {
      // 12 months for the year
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const monthlyTotals = new Array(12).fill(0);
      const targetYear = start.getFullYear();

      saleOrders.forEach((order) => {
        if (!order.dateObj || order.dateObj.getFullYear() !== targetYear) return;
        monthlyTotals[order.dateObj.getMonth()] += order.amount;
      });

      monthNames.forEach((month, idx) => {
        labels.push(month);
        data.push(monthlyTotals[idx]);
      });

      setText("dailyChartTitle", "Revenue Trend (Monthly - Current Year)");
      setText("dailyChartSubtitle", `Monthly revenue progression for ${targetYear}`);
    } else {
      // Day by day timeline across the continuous calendar date range
      const dayTotals = new Map();
      saleOrders.forEach((order) => {
        if (!order.dateObj) return;
        const key = getLocalDateKey(order.dateObj);
        dayTotals.set(key, (dayTotals.get(key) || 0) + order.amount);
      });

      const curDate = new Date(start);
      while (curDate <= end) {
        const key = getLocalDateKey(curDate);
        const dayLabel = curDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
        labels.push(dayLabel);
        data.push(dayTotals.get(key) || 0);
        curDate.setDate(curDate.getDate() + 1);
      }

      if (rangeKey === "last7") {
        setText("dailyChartTitle", "Revenue Trend (Daily - Last 7 Days)");
        setText("dailyChartSubtitle", "Daily revenue performance over the last 7 days");
      } else if (rangeKey === "thisMonth") {
        setText("dailyChartTitle", "Revenue Trend (Daily - This Month)");
        setText("dailyChartSubtitle", "Day-by-day revenue performance for this month");
      } else if (rangeKey === "allTime") {
        setText("dailyChartTitle", "Revenue Trend (All Time)");
        setText("dailyChartSubtitle", "Historical revenue trend");
      } else {
        setText("dailyChartTitle", "Revenue Trend (Daily - Last 30 Days)");
        setText("dailyChartSubtitle", "Daily revenue performance for the past 30 days");
      }
    }

    return { labels, data };
  }

  function buildMonthlyTimeline(orders) {
    const currentYear = new Date().getFullYear();
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthTotals = new Array(12).fill(0);

    const validYearOrders = orders.filter((order) => {
      if (!order.dateObj) return false;
      return (
        order.dateObj.getFullYear() === currentYear &&
        !["Cancelled", "Pending"].includes(order.status)
      );
    });

    validYearOrders.forEach((order) => {
      const monthIdx = order.dateObj.getMonth();
      monthTotals[monthIdx] += order.amount;
    });

    setText("monthlyChartTitle", "Revenue Overview (Monthly Performance)");
    setText("monthlyChartSubtitle", `Monthly revenue performance for ${currentYear}`);

    return {
      labels: monthNames,
      data: monthTotals
    };
  }

  function createReportData(rangeKey, orders) {
    const { start, end } = getRangeDates(rangeKey);

    // Filter orders within selected date range
    const filteredOrders = orders.filter((order) => {
      if (!order.dateObj) return false;
      return order.dateObj >= start && order.dateObj <= end;
    });

    // Count completed orders that were not failed or refunded.
    const saleOrders = filteredOrders.filter(
      (order) => !["Cancelled", "Pending"].includes(order.status) &&
        !["FAILED", "REFUNDED"].includes(order.paymentStatus)
    );

    let products = 0;
    let discounts = 0;

    saleOrders.forEach((order) => {
      order.items.forEach((item) => {
        const quantity = Number(item.quantity) || 1;
        products += quantity;
        const regularPrice = Number(item.price) || 0;
        const offerPrice = Number(item.offerAmount) || regularPrice;
        if (regularPrice > offerPrice) {
          discounts += (regularPrice - offerPrice) * quantity;
        }
      });
    });

    const dailyChart = buildDailyTimeline(rangeKey, start, end, saleOrders);
    const monthlyChart = buildMonthlyTimeline(orders);

    const currency = (val) =>
      `₹${Number(val || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      })}`;

    let dateLabel = "";
    if (rangeKey === "today") {
      dateLabel = `Today (${start.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })})`;
    } else if (rangeKey === "thisMonth") {
      dateLabel = `This Month (${start.toLocaleDateString("en-IN", { month: "short", year: "numeric" })})`;
    } else if (rangeKey === "thisYear") {
      dateLabel = `This Year (${start.getFullYear()})`;
    } else if (rangeKey === "allTime") {
      dateLabel = "All Time";
    } else {
      dateLabel = `${start.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} - ${end.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}`;
    }

    const totalRev = saleOrders.reduce((sum, order) => sum + order.amount, 0);

    return {
      dateLabel,
      revenue: currency(totalRev),
      orders: saleOrders.length.toLocaleString("en-IN"),
      products: products.toLocaleString("en-IN"),
      discounts: currency(discounts),
      discountsMeta: `Across ${saleOrders.length.toLocaleString("en-IN")} orders`,
      dailyChart,
      monthlyChart,
      transactions: filteredOrders
    };
  }

  function setText(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  }

  async function loadReportData(rangeKey, { notify = false } = {}) {
    if (isLoading) return;
    isLoading = true;
    loadError = "";
    renderTransactions();

    try {
      rawTransactions = await fetchAllOrders(rangeKey);

      reportData = createReportData(rangeKey, rawTransactions);
      selectedRangeKey = rangeKey;

      // Update Active State on Menu
      document.querySelectorAll(".date-preset-opt").forEach((option) => {
        option.classList.toggle("active", option.getAttribute("data-range") === rangeKey);
      });

      currentPage = 1;

      // Update KPI Cards
      setText("selectedDateLabel", reportData.dateLabel);
      setText("valTotalRevenue", reportData.revenue);
      setText("valTotalOrders", reportData.orders);
      setText("valProductsSold", reportData.products);
      setText("valDiscountsGiven", reportData.discounts);

      const discountMeta = document.querySelector("#valDiscountsGiven")?.parentElement?.querySelector(".metric-trend span");
      if (discountMeta) discountMeta.textContent = reportData.discountsMeta;

      // Update Charts with smooth visualization
      updateChartsData(reportData.dailyChart, reportData.monthlyChart);

      renderTransactions();
      if (notify) showToast(`Report updated: ${reportData.dateLabel}`);
    } catch (error) {
      console.error("Error loading report data:", error);
      loadError = error.message || "Unable to load sales report.";
      renderTransactions();
      showToast(loadError);
    } finally {
      isLoading = false;
      // Render after clearing the loading state; otherwise the table remains on
      // its loading row until an unrelated pagination click triggers a render.
      renderTransactions();
    }
  }

  /* ========================================================================
     4. DATE PRESET SELECTION DROPDOWN
     ======================================================================== */

  function initDatePresetDropdown() {
    const btn = document.getElementById("datePickerBtn");
    const menu = document.getElementById("datePresetMenu");

    if (!btn || !menu) return;

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = menu.classList.contains("show");
      menu.classList.toggle("show");
      btn.setAttribute("aria-expanded", !isOpen);
    });

    document.querySelectorAll(".date-preset-opt").forEach((opt) => {
      opt.addEventListener("click", () => {
        const rangeKey = opt.getAttribute("data-range");
        if (!rangeKey) return;
        menu.classList.remove("show");
        btn.setAttribute("aria-expanded", "false");
        loadReportData(rangeKey, { notify: true });
      });
    });

    // Close on outside click
    document.addEventListener("click", (e) => {
      if (!btn.contains(e.target) && !menu.contains(e.target)) {
        menu.classList.remove("show");
        btn.setAttribute("aria-expanded", "false");
      }
    });
  }

  /* ========================================================================
     5. TRANSACTIONS TABLE FILTERING, SEARCH & PAGINATION
     ======================================================================== */

  function getFilteredTransactions() {
    return (reportData?.transactions || [])
      .filter((item) => {
        // Search filter
        if (searchTerm) {
          const term = searchTerm.toLowerCase();
          const matchId = item.orderId.toLowerCase().includes(term);
          const matchCust = item.customer.toLowerCase().includes(term);
          if (!matchId && !matchCust) return false;
        }

        // Status filter
        if (selectedStatus !== "ALL" && item.status.toLowerCase() !== selectedStatus.toLowerCase()) {
          return false;
        }

        // Payment method filter
        if (selectedMethod !== "ALL" && item.payment.toLowerCase() !== selectedMethod.toLowerCase()) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const timeA = a.dateObj ? a.dateObj.getTime() : 0;
        const timeB = b.dateObj ? b.dateObj.getTime() : 0;
        return sortOrder === "newest" ? timeB - timeA : timeA - timeB;
      });
  }

  function renderTransactions() {
    const tbody = document.getElementById("transactionsTableBody");
    const info = document.getElementById("paginationInfo");
    if (!tbody) return;

    const filtered = getFilteredTransactions();
    const totalItems = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

    if (currentPage > totalPages) currentPage = totalPages;

    const startIdx = (currentPage - 1) * pageSize;
    const endIdx = Math.min(startIdx + pageSize, totalItems);
    const pageItems = filtered.slice(startIdx, endIdx);

    if (isLoading) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-table-msg">Loading transactions…</td></tr>`;
    } else if (loadError && !filtered.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-table-msg">${escapeHtml(loadError)}</td></tr>`;
    } else if (pageItems.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="empty-table-msg">
            No transactions match the selected filters or search query.
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = pageItems
        .map((tx) => {
          const statusClass = `status-${tx.status.toLowerCase()}`;
          const formattedAmount = `₹${tx.amount.toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
          })}`;
          const safeId = escapeHtml(tx.orderId);

          return `
            <tr class="transaction-row" data-id="${safeId}">
              <td class="cell-order-id">${safeId}</td>
              <td class="cell-date">${escapeHtml(tx.date)}</td>
              <td class="cell-customer">${escapeHtml(tx.customer)}</td>
              <td class="cell-status">
                <span class="status-pill ${statusClass}">${escapeHtml(tx.status)}</span>
              </td>
              <td class="cell-payment">${escapeHtml(tx.payment)}</td>
              <td class="cell-amount">${formattedAmount}</td>
              <td class="cell-actions">
                <button class="btn-action-dots" data-id="${safeId}" aria-label="Order actions">•••</button>
                <div class="row-action-menu" id="menu-${safeId}">
                  <button class="action-opt" data-action="view" data-order-id="${safeId}">View Details</button>
                  <button class="action-opt" data-action="copy" data-order-id="${safeId}">Copy Order ID</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join("");
    }

    // Update Pagination Info
    if (info) {
      const displayStart = totalItems === 0 ? 0 : startIdx + 1;
      const displayEnd = endIdx;
      info.textContent = `Showing ${displayStart}-${displayEnd} of ${totalItems} transactions`;
    }

    renderPaginationControls(totalPages);
    attachRowMenuListeners();
  }

  function renderPaginationControls(totalPages) {
    const prevBtn = document.getElementById("prevPageBtn");
    const nextBtn = document.getElementById("nextPageBtn");
    const pageWrap = document.getElementById("pageNumbersWrap");

    if (prevBtn) prevBtn.disabled = currentPage <= 1;
    if (nextBtn) nextBtn.disabled = currentPage >= totalPages;

    if (!pageWrap) return;

    let html = "";
    for (let p = 1; p <= Math.min(3, totalPages); p++) {
      html += `<button class="btn-page ${p === currentPage ? "active" : ""}" data-page="${p}">${p}</button>`;
    }

    if (totalPages > 3) {
      html += `<span class="page-dots">...</span>`;
    }

    pageWrap.innerHTML = html;

    pageWrap.querySelectorAll(".btn-page").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentPage = Number(btn.getAttribute("data-page"));
        renderTransactions();
      });
    });
  }

  function attachRowMenuListeners() {
    document.querySelectorAll(".btn-action-dots").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.getAttribute("data-id");
        const menu = document.getElementById(`menu-${id}`);
        const isShown = menu?.classList.contains("show");

        document.querySelectorAll(".row-action-menu").forEach((m) => m.classList.remove("show"));

        if (!isShown && menu) {
          menu.classList.add("show");
        }
      });
    });

    document.querySelectorAll(".action-opt").forEach((button) => {
      button.addEventListener("click", async (event) => {
        event.stopPropagation();
        const orderId = button.getAttribute("data-order-id");
        if (button.getAttribute("data-action") === "view") {
          window.location.href = `/admin/orders/viewLink/${encodeURIComponent(orderId)}`;
          return;
        }
        if (button.getAttribute("data-action") === "copy") {
          try {
            await navigator.clipboard.writeText(orderId);
            showToast("Order ID copied to clipboard.");
          } catch {
            showToast("Could not copy the order ID.");
          }
        }
      });
    });

    document.addEventListener("click", () => {
      document.querySelectorAll(".row-action-menu").forEach((m) => m.classList.remove("show"));
    });
  }

  function initTableEvents() {
    // Search input
    const searchInput = document.getElementById("transactionSearchInput");
    const clearBtn = document.getElementById("clearSearchBtn");

    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        searchTerm = e.target.value.trim();
        if (clearBtn) clearBtn.style.display = searchTerm ? "block" : "none";
        currentPage = 1;
        renderTransactions();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        if (searchInput) searchInput.value = "";
        searchTerm = "";
        clearBtn.style.display = "none";
        currentPage = 1;
        renderTransactions();
      });
    }

    // Status Filter Select
    const statusSelect = document.getElementById("statusFilterSelect");
    if (statusSelect) {
      statusSelect.addEventListener("change", (e) => {
        selectedStatus = e.target.value;
        currentPage = 1;
        renderTransactions();
      });
    }

    // Method Filter Select
    const methodSelect = document.getElementById("methodFilterSelect");
    if (methodSelect) {
      methodSelect.addEventListener("change", (e) => {
        selectedMethod = e.target.value;
        currentPage = 1;
        renderTransactions();
      });
    }

    // Date Filter Sort Toggle
    const dateSortBtn = document.getElementById("dateFilterToggleBtn");
    const dateSortMenu = document.getElementById("dateFilterDropdown");
    const dateFilterText = document.getElementById("dateFilterText");

    if (dateSortBtn && dateSortMenu) {
      dateSortBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        dateSortMenu.classList.toggle("show");
      });

      dateSortMenu.querySelectorAll(".dropdown-opt").forEach((opt) => {
        opt.addEventListener("click", () => {
          dateSortMenu.querySelectorAll(".dropdown-opt").forEach((el) => el.classList.remove("active"));
          opt.classList.add("active");

          sortOrder = opt.getAttribute("data-sort");
          if (dateFilterText) dateFilterText.textContent = opt.textContent;
          dateSortMenu.classList.remove("show");

          renderTransactions();
          showToast(`Sorted by: ${opt.textContent}`);
        });
      });

      document.addEventListener("click", (e) => {
        if (!dateSortBtn.contains(e.target) && !dateSortMenu.contains(e.target)) {
          dateSortMenu.classList.remove("show");
        }
      });
    }

    // Reset Filters Button
    const resetBtn = document.getElementById("resetFiltersBtn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        searchTerm = "";
        selectedStatus = "ALL";
        selectedMethod = "ALL";
        sortOrder = "newest";
        currentPage = 1;

        if (searchInput) searchInput.value = "";
        if (clearBtn) clearBtn.style.display = "none";
        if (statusSelect) statusSelect.value = "ALL";
        if (methodSelect) methodSelect.value = "ALL";
        if (dateFilterText) dateFilterText.textContent = "Date";

        renderTransactions();
        showToast("All filters have been reset.");
      });
    }

    // Pagination Next/Prev
    const prevBtn = document.getElementById("prevPageBtn");
    const nextBtn = document.getElementById("nextPageBtn");

    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (currentPage > 1) {
          currentPage--;
          renderTransactions();
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        currentPage++;
        renderTransactions();
      });
    }
  }

  /* ========================================================================
     6. EXCEL & PDF EXPORT
     ======================================================================== */

  function initExportButtons() {
    const excelBtn = document.getElementById("downloadExcelBtn");
    const pdfBtn = document.getElementById("downloadPdfBtn");

    if (excelBtn) {
      excelBtn.addEventListener("click", () => {
        downloadExcelReport();
      });
    }

    if (pdfBtn) {
      pdfBtn.addEventListener("click", () => {
        downloadPdfReport();
      });
    }
  }

  function downloadExcelReport() {
    if (!reportData) return showToast("Sales report data is not loaded yet.");
    showToast("Generating Excel spreadsheet...");

    const transactions = getFilteredTransactions();
    const lines = [];

    // Header Summary Block
    lines.push(["OG_CARS ADMIN SALES REPORT"]);
    lines.push(["Generated At", new Date().toLocaleString()]);
    lines.push(["Timeframe Period", reportData.dateLabel]);
    lines.push([]);
    lines.push(["KEY METRICS SUMMARY"]);
    lines.push(["Total Revenue", reportData.revenue]);
    lines.push(["Total Orders", reportData.orders]);
    lines.push(["Products Sold", reportData.products]);
    lines.push(["Discounts Given", reportData.discounts, "Details", reportData.discountsMeta]);
    lines.push([]);
    lines.push(["TRANSACTION DETAILS"]);
    lines.push(["Order ID", "Date", "Customer Name", "Order Status", "Payment Method", "Amount (INR)"]);

    let sum = 0;
    transactions.forEach((tx) => {
      sum += tx.amount;
      lines.push([
        tx.orderId,
        tx.date,
        tx.customer,
        tx.status,
        tx.payment,
        tx.amount.toFixed(2)
      ]);
    });

    lines.push([]);
    lines.push(["Total Calculated", "", "", "", "", sum.toFixed(2)]);

    const csvContent = lines
      .map((row) =>
        row
          .map((cell) => {
            const str = String(cell ?? "");
            if (str.includes(",") || str.includes('"') || str.includes("\n")) {
              return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
          })
          .join(",")
      )
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateSlug = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute("download", `Sales_Report_${dateSlug}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast("Excel spreadsheet downloaded successfully!");
  }

  function downloadPdfReport() {
    showToast("Preparing printable PDF report...");
    setTimeout(() => {
      window.print();
    }, 300);
  }

  /* ========================================================================
     7. MOBILE NAVIGATION & RESIZE HANDLING
     ======================================================================== */

  function initMobileNavigation() {
    const menuBtn = document.getElementById("menuBtn");
    const sidebar = document.getElementById("sidebar");

    if (menuBtn && sidebar) {
      menuBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        sidebar.classList.toggle("open");
        setTimeout(() => {
          dailyChartInstance?.resize();
          monthlyChartInstance?.resize();
        }, 200);
      });

      document.addEventListener("click", (e) => {
        if (window.innerWidth <= 900 && !sidebar.contains(e.target) && !menuBtn.contains(e.target)) {
          sidebar.classList.remove("open");
        }
      });
    }

    // Chart auto-resize on window resize
    window.addEventListener("resize", () => {
      dailyChartInstance?.resize();
      monthlyChartInstance?.resize();
    });
  }

  /* ========================================================================
     8. USER-FACING TOAST NOTIFICATIONS
     ======================================================================== */

  let toastTimer = null;
  function showToast(message) {
    const toast = document.getElementById("dashToast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2800);
  }
}
