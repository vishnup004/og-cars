document.addEventListener("DOMContentLoaded", () => {
  const retryButton = document.getElementById("retryWalletTopupBtn");
  const copyRefBtn = document.getElementById("copyWalletRefBtn");
  const refRow = document.getElementById("walletRefRow");
  const refEl = document.getElementById("walletFailedRef");
  const amountRow = document.getElementById("walletAmountRow");
  const amountEl = document.getElementById("walletFailedAmount");
  const balanceRow = document.getElementById("walletBalanceRow");
  const balanceEl = document.getElementById("walletCurrentBalance");
  const descriptionEl = document.getElementById("walletFailedDescription");

  // Populate optional details from query params when not server-rendered
  const params = new URLSearchParams(window.location.search);
  const queryRef = params.get("transactionId") || params.get("orderId") || params.get("ref");
  const queryAmount = params.get("amount");
  const queryBalance = params.get("balance");
  const queryReason = params.get("reason");

  if (queryRef && refEl && refRow && !refEl.textContent.trim()) {
    refEl.textContent = queryRef;
    refRow.hidden = false;
  }

  if (queryAmount && amountEl && amountRow && !amountEl.textContent.trim()) {
    const parsedAmount = Number(queryAmount);
    if (Number.isFinite(parsedAmount) && parsedAmount > 0) {
      amountEl.textContent = `₹${parsedAmount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
      amountRow.hidden = false;
    }
  }

  if (queryBalance && balanceEl && balanceRow && !balanceEl.textContent.trim()) {
    const parsedBalance = Number(queryBalance);
    if (Number.isFinite(parsedBalance) && parsedBalance >= 0) {
      balanceEl.textContent = `₹${parsedBalance.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;
      balanceRow.hidden = false;
    }
  }

  if (queryReason && descriptionEl) {
    descriptionEl.textContent = queryReason;
  }

  if (copyRefBtn && refEl) {
    copyRefBtn.addEventListener("click", async () => {
      const refText = refEl.textContent.trim();
      if (!refText || !navigator.clipboard) return;

      try {
        await navigator.clipboard.writeText(refText);
        const icon = copyRefBtn.querySelector(".material-symbols-outlined");
        copyRefBtn.classList.add("copied");
        if (icon) icon.textContent = "check";

        setTimeout(() => {
          copyRefBtn.classList.remove("copied");
          if (icon) icon.textContent = "content_copy";
        }, 1600);
      } catch (err) {
        console.warn("Could not copy reference ID:", err);
      }
    });
  }

  if (retryButton) {
    retryButton.addEventListener("click", () => {
      retryButton.classList.add("is-loading");
      retryButton.setAttribute("aria-disabled", "true");
      const label = retryButton.querySelector("span:last-child");
      if (label) {
        label.textContent = "Returning to wallet...";
      }
    });
  }
});
