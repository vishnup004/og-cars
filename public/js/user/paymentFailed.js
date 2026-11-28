document.addEventListener("DOMContentLoaded", () => {
  const retryButton = document.getElementById("retryPaymentButton");
  if (!retryButton) return;

  retryButton.addEventListener("click", () => {
    retryButton.classList.add("is-loading");
    retryButton.setAttribute("aria-disabled", "true");
    retryButton.querySelector("span:last-child").textContent = "Returning to checkout...";
  });
});