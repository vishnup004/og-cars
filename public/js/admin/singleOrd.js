document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("menuBtn");
  const sidebar = document.getElementById("sidebar");

  if (btn && sidebar) {
    btn.addEventListener("click", () => sidebar.classList.toggle("open"));

    document.addEventListener("click", (e) => {
      if (window.innerWidth > 760) return;
      if (!sidebar.contains(e.target) && !btn.contains(e.target)) {
        sidebar.classList.remove("open");
      }
    });
  }

  // Copy Order ID to clipboard
  const copyBtn = document.querySelector(".copy-id-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const value = copyBtn.getAttribute("data-copy");
      if (!value) return;
      try {
        await navigator.clipboard.writeText(value);
        const original = copyBtn.textContent;
        copyBtn.textContent = "Copied!";
        setTimeout(() => {
          copyBtn.textContent = original;
        }, 1500);
      } catch {
        // Fallback ignored if clipboard permission is unavailable
      }
    });
  }

  // Print order summary
  const printBtn = document.getElementById("printOrderBtn");
  if (printBtn) {
    printBtn.addEventListener("click", () => window.print());
  }
});
