// public/js/toast.js
window.showToast = function (message, type = "error", actionHTML = "") {
  // 1. Get or create the container
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.setAttribute("role", "status");
    container.setAttribute("aria-live", "polite");
    document.body.appendChild(container);
  }

  // 2. Build the toast
  const icons = { error: "error", success: "check_circle", info: "info" };

  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;

  const icon = document.createElement("span");
  icon.className = "material-symbols-outlined toast-icon";
  icon.textContent = icons[type] || "info";

  const text = document.createElement("span");
  text.className = "toast-text";
  text.textContent = message; // textContent is safe against XSS

  toast.append(icon, text);

  // 3. Optional "VIEW CART" link
  if (actionHTML) {
    const action = document.createElement("a");
    action.className = "toast-action";
    action.href = "/cart";
    action.textContent = "VIEW CART";
    toast.appendChild(action);
  }

  // 4. Close button
  const close = document.createElement("button");
  close.className = "toast-close";
  close.setAttribute("aria-label", "Dismiss");
  close.innerHTML = '<span class="material-symbols-outlined">close</span>';
  close.addEventListener("click", () => dismiss());
  toast.appendChild(close);

  // 5. Show it
  container.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("show"));

  // 6. Auto-dismiss after 4.5 seconds
  const timer = setTimeout(dismiss, 4500);

  function dismiss() {
    clearTimeout(timer);
    toast.classList.remove("show");
    setTimeout(() => toast.remove(), 250);
  }
};