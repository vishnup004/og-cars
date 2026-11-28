/**
 * OG_CARS Admin Dashboard Client Script
 * Handles chart visualization, timeframe filters, mobile navigation, and UI interactivity.
 */

document.addEventListener("DOMContentLoaded", () => {
  initRevenueChart();
  initDateFilterDropdown();
  initMobileNavigation();
  initActionHandlers();
});

/* ==========================================================================
   GLOBAL CHART STATE & REVENUE VISUALIZATION
   ========================================================================== */

let revenueChartInstance = null;

const CHART_DATASETS = {
  all: {
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    data: [28000, 36000, 48000, 65000, 98000, 124500]
  },
  "6m": {
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    data: [28000, 36000, 48000, 65000, 98000, 124500]
  },
  "1y": {
    labels: ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    data: [18000, 22000, 31000, 45000, 52000, 68000, 74000, 82000, 91000, 102000, 115000, 124500]
  },
  "30d": {
    labels: ["Week 1", "Week 2", "Week 3", "Week 4"],
    data: [24000, 42000, 78000, 124500]
  }
};

/**
 * Initialize the Chart.js glowing cyan area chart matching the demo design.
 */
function initRevenueChart() {
  const canvas = document.getElementById("revenueChart");
  if (!canvas) return;

  // Verify Chart.js availability
  if (typeof Chart === "undefined") {
    renderFallbackCanvas(canvas);
    return;
  }

  const ctx = canvas.getContext("2d");

  // Create gradient fill: cyan top fading to transparent bottom
  const gradient = ctx.createLinearGradient(0, 0, 0, 260);
  gradient.addColorStop(0, "rgba(56, 189, 248, 0.42)");
  gradient.addColorStop(0.65, "rgba(56, 189, 248, 0.12)");
  gradient.addColorStop(1, "rgba(56, 189, 248, 0.0)");

  const initialData = CHART_DATASETS.all;

  revenueChartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels: initialData.labels,
      datasets: [
        {
          label: "Current Revenue",
          data: initialData.data,
          borderColor: "#38bdf8",
          borderWidth: 3.5,
          tension: 0.42,
          fill: true,
          backgroundColor: gradient,
          pointRadius: 0,
          pointHoverRadius: 6,
          pointHoverBackgroundColor: "#ffffff",
          pointHoverBorderColor: "#38bdf8",
          pointHoverBorderWidth: 3,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false // Using custom HTML legend matching mockup
        },
        tooltip: {
          enabled: true,
          backgroundColor: "#0d1627",
          titleColor: "#94a3b8",
          bodyColor: "#f8fafc",
          borderColor: "#1f2e47",
          borderWidth: 1,
          padding: { top: 8, bottom: 8, left: 12, right: 12 },
          cornerRadius: 8,
          displayColors: false,
          callbacks: {
            title: (items) => `${items[0].label}`,
            label: (item) => `Revenue: ₹${item.raw.toLocaleString('en-IN')}`
          }
        }
      },
      scales: {
        x: {
          grid: {
            display: false,
            drawBorder: false
          },
          ticks: {
            color: "#64748b",
            font: {
              family: "'Plus Jakarta Sans', sans-serif",
              size: 12,
              weight: "500"
            },
            padding: 10
          }
        },
        y: {
          display: false, // Hidden y-axis matching the exact design
          grid: {
            display: false
          },
          beginAtZero: false,
          suggestedMin: 15000,
          suggestedMax: 135000
        }
      },
      interaction: {
        intersect: false,
        mode: "index"
      }
    }
  });
}

/**
 * Fallback native 2D canvas drawing in case Chart.js is not loaded.
 */
function renderFallbackCanvas(canvas) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width = canvas.parentElement.clientWidth || 600;
  const h = canvas.height = canvas.parentElement.clientHeight || 260;

  const points = [
    { x: w * 0.05, y: h * 0.82 },
    { x: w * 0.22, y: h * 0.74 },
    { x: w * 0.42, y: h * 0.62 },
    { x: w * 0.62, y: h * 0.46 },
    { x: w * 0.82, y: h * 0.26 },
    { x: w * 0.95, y: h * 0.16 }
  ];

  const gradient = ctx.createLinearGradient(0, 0, 0, h);
  gradient.addColorStop(0, "rgba(56, 189, 248, 0.4)");
  gradient.addColorStop(1, "rgba(56, 189, 248, 0.0)");

  // Fill Area
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 0; i < points.length - 1; i++) {
    const xc = (points[i].x + points[i + 1].x) / 2;
    const yc = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
  }
  ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
  ctx.lineTo(points[points.length - 1].x, h);
  ctx.lineTo(points[0].x, h);
  ctx.closePath();
  ctx.fillStyle = gradient;
  ctx.fill();

  // Draw Stroke Line
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 0; i < points.length - 1; i++) {
    const xc = (points[i].x + points[i + 1].x) / 2;
    const yc = (points[i].y + points[i + 1].y) / 2;
    ctx.quadraticCurveTo(points[i].x, points[i].y, xc, yc);
  }
  ctx.lineTo(points[points.length - 1].x, points[points.length - 1].y);
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.stroke();
}

/* ==========================================================================
   DATE FILTER DROPDOWN
   ========================================================================== */

function initDateFilterDropdown() {
  const btn = document.getElementById("dateFilterBtn");
  const menu = document.getElementById("dateFilterMenu");
  const label = document.getElementById("dateFilterLabel");

  if (!btn || !menu) return;

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = menu.classList.contains("show");
    menu.classList.toggle("show");
    btn.setAttribute("aria-expanded", !isOpen);
  });

  // Handle menu item selection
  menu.querySelectorAll(".dropdown-item").forEach((item) => {
    item.addEventListener("click", () => {
      menu.querySelectorAll(".dropdown-item").forEach((el) => el.classList.remove("active"));
      item.classList.add("active");

      const period = item.getAttribute("data-period");
      label.textContent = item.textContent.toUpperCase();
      menu.classList.remove("show");
      btn.setAttribute("aria-expanded", "false");

      updateChartPeriod(period);
      showToast(`Showing revenue data for: ${item.textContent}`);
    });
  });

  // Close dropdown on outside click
  document.addEventListener("click", (e) => {
    if (!btn.contains(e.target) && !menu.contains(e.target)) {
      menu.classList.remove("show");
      btn.setAttribute("aria-expanded", "false");
    }
  });
}

function updateChartPeriod(period) {
  if (!revenueChartInstance) return;

  const dataset = CHART_DATASETS[period] || CHART_DATASETS.all;
  revenueChartInstance.data.labels = dataset.labels;
  revenueChartInstance.data.datasets[0].data = dataset.data;
  revenueChartInstance.update("active");
}

/* ==========================================================================
   MOBILE NAVIGATION
   ========================================================================== */

function initMobileNavigation() {
  const btn = document.getElementById("menuBtn");
  const sidebar = document.getElementById("sidebar");
  if (!btn || !sidebar) return;

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    sidebar.classList.toggle("open");
  });

  document.addEventListener("click", (e) => {
    if (window.innerWidth > 760) return;
    if (!sidebar.contains(e.target) && !btn.contains(e.target)) {
      sidebar.classList.remove("open");
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && sidebar.classList.contains("open")) {
      sidebar.classList.remove("open");
    }
  });
}

/* ==========================================================================
   ACTION HANDLERS & NOTIFICATION TOAST
   ========================================================================== */

function initActionHandlers() {
  // Sales Report Navigation
  const reportBtn = document.getElementById("salesReportBtn");
  if (reportBtn) {
    reportBtn.addEventListener("click", () => {
      window.location.assign("/admin/sales-report");
    });
  }

  // Order Table Row Click
  const orderRows = document.querySelectorAll(".order-row");
  orderRows.forEach((row) => {
    row.addEventListener("click", () => {
      const orderId = row.getAttribute("data-id");
      showToast(`Order ${orderId} selected`);
    });
  });

  // Low Stock Items Click
  const lowStockItems = document.querySelectorAll(".low-stock-item");
  lowStockItems.forEach((item) => {
    item.addEventListener("click", () => {
      const name = item.querySelector(".item-name")?.textContent || "Product";
      showToast(`Viewing inventory details: ${name}`);
    });
  });
}

/**
 * User-facing Toast Notification
 */
let toastTimeout = null;

function showToast(message) {
  const toast = document.getElementById("dashToast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  if (toastTimeout) {
    clearTimeout(toastTimeout);
  }

  toastTimeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2600);
}