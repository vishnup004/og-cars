/**
 * OG_CARS | User Wallet Client Script
 * Handles top-up modal, quick chips, transaction filtering, and interactive UI feedback.
 */

document.addEventListener("DOMContentLoaded", () => {
  initAddMoneyModal();
  initFilterProtocol();
  initMobileNav();
  initLogoutModal();
});

/* ==========================================================================
   ADD MONEY MODAL CONTROLLER
   ========================================================================== */

function initAddMoneyModal() {
  const openBtn = document.getElementById("openAddMoneyBtn");
  const modalBackdrop = document.getElementById("addMoneyModal");
  const closeBtn = document.getElementById("closeAddMoneyBtn");
  const cancelBtn = document.getElementById("cancelAddMoneyBtn");
  const confirmBtn = document.getElementById("confirmAddMoneyBtn");
  const amountInput = document.getElementById("topupAmountInput");
  const quickChips = document.querySelectorAll(".quick-chip");

  if (!openBtn || !modalBackdrop) return;

  const openModal = () => {
    modalBackdrop.classList.add("show");
    modalBackdrop.setAttribute("aria-hidden", "false");
    if (amountInput) {
      amountInput.value = "";
      setTimeout(() => amountInput.focus(), 150);
    }
  };

  const closeModal = () => {
    modalBackdrop.classList.remove("show");
    modalBackdrop.setAttribute("aria-hidden", "true");
  };

  openBtn.addEventListener("click", openModal);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

  // Close when clicking outside the dialog card
  modalBackdrop.addEventListener("click", (e) => {
    if (e.target === modalBackdrop) {
      closeModal();
    }
  });

  // Close on Escape key
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modalBackdrop.classList.contains("show")) {
      closeModal();
    }
  });

  // Quick Amount Chips
  quickChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const chipAmount = parseFloat(chip.getAttribute("data-amount")) || 0;
      const currentVal = parseFloat(amountInput.value) || 0;
      amountInput.value = currentVal > 0 ? (currentVal + chipAmount).toFixed(2) : chipAmount.toFixed(2);
      amountInput.focus();
    });
  });

  // Confirm Top-Up
  if (confirmBtn) {
    confirmBtn.addEventListener("click", async () => {
      const enteredAmount = parseFloat(amountInput.value);

      if (!enteredAmount || enteredAmount <= 0) {
        showWalletToast("Please enter a valid recharge amount.", "error");
        amountInput.focus();
        return;
      }

      if (enteredAmount < 100) {
        showWalletToast("Minimum top-up amount is ₹100.", "error");
        return;
      }

      confirmBtn.disabled = true;
      try {
        await createWalletTopup(enteredAmount);
      } finally {
        confirmBtn.disabled = false;
      }
    });
  }

  async function createWalletTopup(amountInput) {

    try {

        const response = await fetch("/user/wallet/topup/create-order", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                amount: amountInput
            })

        });

        const orderData = await response.json();

        if (!response.ok || !orderData.success) {

            throw new Error(orderData.message);

        }

        if(!orderData.orderId || !orderData.key || orderData.amount == null){
          throw new Error("Razorpay order details are missing")
        };

        if(typeof Razorpay === "undefined"){
          throw new Error("Razorpay SDK is not loaded")
        };

        const options = {
          key: orderData.key,
          amount: orderData.amount,
          currency : orderData.currency || "INR",
          name : "OG_CARS",
          description : "Wallet Top-up",
          order_id: orderData.orderId,
          theme: {
            color : "#adc6ff"
          },

          handler : async function (paymentResponse){
            try {
              const verifyResponse = await fetch("/user/wallet/topup/verify", {
                method : "POST",
                headers : {
                  "Content-Type": "application/json",
                  "X-Requested-With": "XMLHttpRequest"
                },

                body : JSON.stringify({
                  razorpay_order_id : paymentResponse.razorpay_order_id,
                  razorpay_payment_id: paymentResponse.razorpay_payment_id,
                  razorpay_signature: paymentResponse.razorpay_signature
                })
              })

              const verifyData = await verifyResponse.json();

              if(!verifyResponse.ok || !verifyData.success) {
                  throw new Error(
                      verifyData.message || "Payment verification failed"
                  );
                }

                showWalletToast("Money added successfully!", "success");

                setTimeout(() => {

                        window.location.href =
                            verifyData.redirect || window.location.href;

                    }, 1000);
            }catch(error){
              console.error("Payment Verification Error:", error);

              showWalletToast(
                  error.message || "Payment verification failed",
                  "error"
              );
            }
          }
        }

        const razorpayInstance = new Razorpay(options);

        razorpayInstance.on("payment.failed", async function(response) {
          const error = response?.error;
          const metadata = error?.metadata || {};
          const orderId = metadata.order_id || orderData.orderId;
          const paymentId = metadata.payment_id;

          console.error("Razorpay Payment Failed:", error);
          showWalletToast(error?.description || "Payment failed", "error");

          if (!orderId || !paymentId) {
            console.error("Razorpay failure response is missing payment metadata:", response);
            showWalletToast(
              "Payment failed, but Razorpay did not provide a payment ID to record it.",
              "error"
            );
            return;
          }

          try {
            const failedResponse = await fetch("/user/wallet/topup/failed", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Requested-With": "XMLHttpRequest"
              },
              body: JSON.stringify({
                razorpay_order_id: orderId,
                razorpay_payment_id: paymentId
              })
            });
            const failedData = await failedResponse.json();

            if (!failedResponse.ok || !failedData.success) {
              throw new Error(failedData.message || "Failed to update transaction");
            }

            window.location.href = failedData.redirect || "/user/paymentFailedW";
            showWalletToast(
              "Payment failed. Your wallet balance remains unchanged.",
              "error"
            );
            setTimeout(() => window.location.reload(), 1500);
          } catch (error) {
            console.error("Failed Payment API Error:", error);
            showWalletToast(
              error.message || "Unable to update failed transaction",
              "error"
            );
          }
        });

        closeModal();
        razorpayInstance.open();

    } catch (error) {

        console.error("Topup error:", error);

        showWalletToast(error.message || "Unable to create payment", "error");

    }

}
}

/* ==========================================================================
   FILTER PROTOCOL CONTROLLER
   ========================================================================== */

function initFilterProtocol() {
  const btn = document.getElementById("filterProtocolBtn");
  const menu = document.getElementById("filterDropdownMenu");
  const rows = document.querySelectorAll(".tx-row");

  if (!btn || !menu) return;

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = menu.classList.contains("show");
    menu.classList.toggle("show");
    btn.setAttribute("aria-expanded", !isOpen);
  });

  menu.querySelectorAll(".filter-item").forEach((item) => {
    item.addEventListener("click", () => {
      menu.querySelectorAll(".filter-item").forEach((el) => el.classList.remove("active"));
      item.classList.add("active");

      const filterType = item.getAttribute("data-filter");
      menu.classList.remove("show");
      btn.setAttribute("aria-expanded", "false");

      filterTransactions(filterType);
      showWalletToast(`Filtering by: ${item.textContent}`, "info");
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

function filterTransactions(type) {
  const rows = document.querySelectorAll(".tx-row");
  let visibleCount = 0;

  rows.forEach((row) => {
    const rowType = row.getAttribute("data-type") || "";
    if (type === "all" || rowType.includes(type)) {
      row.style.display = "";
      visibleCount++;
    } else {
      row.style.display = "none";
    }
  });

  // Check or create empty state row
  const tbody = document.getElementById("transactionTableBody");
  let emptyState = document.getElementById("txEmptyRow");

  if (visibleCount === 0) {
    if (!emptyState && tbody) {
      emptyState = document.createElement("tr");
      emptyState.id = "txEmptyRow";
      emptyState.innerHTML = `
        <td colspan="5" class="tx-empty-state">
          No transactions found under this protocol.
        </td>
      `;
      tbody.appendChild(emptyState);
    }
  } else if (emptyState) {
    emptyState.remove();
  }
}

/* ==========================================================================
   MOBILE NAVIGATION
   ========================================================================== */

function initMobileNav() {
  const menuBtn = document.getElementById("mobileNavToggle");
  const navLinks = document.querySelector(".navbar .nav-links");

  if (!menuBtn || !navLinks) return;

  menuBtn.addEventListener("click", () => {
    const isVisible = navLinks.style.display === "flex";
    navLinks.style.display = isVisible ? "none" : "flex";
  });
}

/* ==========================================================================
   TOAST NOTIFICATION HELPER
   ========================================================================== */

function showWalletToast(message, type = "error") {
  window.showToast(message, type);
}

/* ==========================================================================
   LOGOUT MODAL CONTROLLER
   ========================================================================== */

function initLogoutModal() {
  const logoutBtn = document.getElementById("logoutBtn");
  const overlay = document.getElementById("logoutModalOverlay");
  const closeBtn = document.getElementById("logoutModalCloseBtn");
  const cancelBtn = document.getElementById("logoutModalCancelBtn");

  if (!logoutBtn || !overlay) return;

  const openModal = (e) => {
    if (e) e.preventDefault();
    overlay.classList.add("show");
  };

  const closeModal = () => {
    overlay.classList.remove("show");
  };

  logoutBtn.addEventListener("click", openModal);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (cancelBtn) cancelBtn.addEventListener("click", closeModal);

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && overlay.classList.contains("show")) {
      closeModal();
    }
  });
}
