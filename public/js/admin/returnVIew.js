  class ReturnPickupAPI {

    constructor() {
      this.baseUrl = "/admin/returns";
    }

    // =====================================
    // Validate pickup form
    // =====================================
    validate(payload) {
      const errors = {};

      if (!payload.pickupDate) {
        errors.pickupDate = "Please choose a pickup date.";
      } else {
        const selected = new Date(payload.pickupDate + "T00:00:00");
        const today = new Date();

        today.setHours(0, 0, 0, 0);

        if (selected < today) {
          errors.pickupDate = "Pickup date cannot be in the past.";
        }
      }

      if (!payload.pickupTimeSlot?.trim()) {
        errors.pickupTimeSlot = "Please choose a time slot window.";
      }

      if (!payload.courierPartner?.trim()) {
        errors.courierPartner = "Please select a courier partner.";
      }

      if (!payload.pickupAddress?.trim() || payload.pickupAddress.trim().length < 5) {
        errors.pickupAddress = "Please enter a complete pickup address.";
      }

      const isValid = Object.keys(errors).length === 0;

      return { isValid, errors };
    }


    // =====================================
    // GET: Load existing pickup schedule
    // =====================================
    async getPickupSchedule(orderDbId) {

      if (!orderDbId) {
        return {
          success: false,
          data: null,
          message: "Order ID is missing."
        };
      }

      try {

        const response = await fetch(
          `${this.baseUrl}/${encodeURIComponent(orderDbId)}/pickup`,
          {
            method: "GET",
            headers: {
              "Accept": "application/json"
            }
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return {
            success: false,
            data: null,
            message: result.message || "Failed to load pickup details."
          };
        }

        return result;

      } catch (error) {

        console.error("Get pickup schedule error:", error);

        return {
          success: false,
          data: null,
          message: "Unable to load pickup details."
        };
      }
    }


    // =====================================
    // POST: Schedule or reschedule pickup
    // =====================================
    async schedulePickup(orderDbId, payload) {

      if (!orderDbId) {
        return {
          success: false,
          message: "Order ID is missing."
        };
      }

      const validation = this.validate(payload);

      if (!validation.isValid) {
        return {
          success: false,
          errors: validation.errors,
          message: "Please resolve the validation errors."
        };
      }

      try {

        const response = await fetch(
          `${this.baseUrl}/${encodeURIComponent(orderDbId)}/pickup`,
          {
            method: "POST",

            headers: {
              "Content-Type": "application/json",
              "Accept": "application/json"
            },

            body: JSON.stringify(payload)
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return {
            success: false,
            message: result.message || "Failed to schedule pickup."
          };
        }

        return result;

      } catch (error) {

        console.error("Schedule pickup API error:", error);

        return {
          success: false,
          message: "Unable to schedule pickup. Please try again."
        };
      }
    }


    // =====================================
    // DELETE: Cancel scheduled pickup
    // =====================================
    async cancelPickup(orderDbId) {

      if (!orderDbId) {
        return {
          success: false,
          message: "Order ID is missing."
        };
      }

      try {

        const response = await fetch(
          `${this.baseUrl}/${encodeURIComponent(orderDbId)}/pickup`,
          {
            method: "DELETE",
            headers: {
              "Accept": "application/json"
            }
          }
        );

        const result = await response.json();

        if (!response.ok) {
          return {
            success: false,
            message: result.message || "Could not cancel pickup."
          };
        }

        return result;

      } catch (error) {

        console.error("Cancel pickup API error:", error);

        return {
          success: false,
          message: "Unable to cancel pickup."
        };
      }
    }


    // =====================================
    // Date formatting
    // =====================================
    formatReadableDate(dateStr) {

      if (!dateStr) return "—";

      const date = new Date(dateStr + "T00:00:00");

      if (Number.isNaN(date.getTime())) return dateStr;

      return date.toLocaleDateString("en-IN", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric"
      });
    }


    // =====================================
    // Date and time formatting
    // =====================================
    formatReadableDateTime(isoStr) {

      if (!isoStr) return "—";

      const date = new Date(isoStr);

      if (Number.isNaN(date.getTime())) return "—";

      return date.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });
    }

  }

  window.ReturnPickupAPI = ReturnPickupAPI;

  // Expose on window for direct access/debugging
  window.ReturnPickupAPI = ReturnPickupAPI;

  // =========================================================================
  // Main DOM Controller
  // =========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    const page = document.querySelector(".return-view-page");
    if (!page) return;

    const orderId = String(page.dataset.orderId || "").trim();
    const orderDbId = String(page.dataset.orderDbId || "").trim();
    const initialStatus = String(page.dataset.returnStatus || "").toLowerCase();
    let currentReturnStatus = initialStatus.toUpperCase();
    const customerAddress = String(page.dataset.customerAddress || "").trim();
    const customerPhone = String(page.dataset.customerPhone || "").trim();

    const pickupApi = new ReturnPickupAPI();

    // Toast Notification Manager
    let toastTimeout;
    const toast = document.getElementById("toast");
    const showToast = (message) => {
      if (!toast) return;
      toast.textContent = message;
      toast.classList.add("show");
      window.clearTimeout(toastTimeout);
      toastTimeout = window.setTimeout(() => {
        toast.classList.remove("show");
      }, 3600);
    };

    // Sidebar mobile toggle
    const sidebar = document.getElementById("sidebar");
    const menuButton = document.getElementById("menuBtn");
    if (sidebar && menuButton) {
      menuButton.addEventListener("click", () => {
        sidebar.classList.toggle("open");
      });

      document.addEventListener("click", (event) => {
        if (
          window.innerWidth <= 760 &&
          !sidebar.contains(event.target) &&
          !menuButton.contains(event.target)
        ) {
          sidebar.classList.remove("open");
        }
      });
    }

    // Generic Modal Controller
    let activeModal = null;
    let previousFocus = null;

    const openModal = (modal) => {
      if (!modal) return;
      activeModal = modal;
      previousFocus = document.activeElement;
      modal.hidden = false;
      modal.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      modal.querySelector("[data-close-modal]")?.focus();
    };

    const closeModal = (modal = activeModal) => {
      if (!modal) return;
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
      if (activeModal === modal) {
        activeModal = null;
        document.body.style.overflow = "";
        if (previousFocus instanceof HTMLElement) previousFocus.focus();
        previousFocus = null;
      }
    };

    document.querySelectorAll(".rv-modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (event) => {
        if (event.target === backdrop) closeModal(backdrop);
      });
    });

    document.querySelectorAll("[data-close-modal]").forEach((button) => {
      button.addEventListener("click", () => {
        closeModal(button.closest(".rv-modal-backdrop"));
      });
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && activeModal) closeModal();
    });

    // Evidence Preview Modal
    const evidenceModal = document.getElementById("evidenceModal");
    const evidencePreviewImage = document.getElementById("evidencePreviewImage");
    document.querySelectorAll(".rv-evidence-thumb").forEach((button) => {
      button.addEventListener("click", () => {
        if (!evidenceModal || !evidencePreviewImage) return;
        evidencePreviewImage.src = button.dataset.evidenceSrc || "";
        evidencePreviewImage.alt = button.dataset.evidenceAlt || "Return evidence";
        openModal(evidenceModal);
      });
    });

    // Decision actions (Approve & Reject)
    const isRejected = initialStatus === "rejected";
    const openApproveModalBtn = document.getElementById("openApproveModal");
    const openRejectModalBtn = document.getElementById("openRejectModal");
    const finalStatusMessage = document.getElementById("finalStatusMessage");

    if (isRejected) {
      if (openApproveModalBtn) openApproveModalBtn.hidden = true;
      if (openRejectModalBtn) openRejectModalBtn.hidden = true;
      if (finalStatusMessage) {
        finalStatusMessage.hidden = false;
        finalStatusMessage.innerHTML = "This return request has been <strong>REJECTED</strong>.";
      }
    }

    openApproveModalBtn?.addEventListener("click", () => {
      if (!isRejected) openModal(document.getElementById("approveModal"));
    });

    openRejectModalBtn?.addEventListener("click", () => {
      if (!isRejected) openModal(document.getElementById("rejectModal"));
    });

    document.getElementById("confirmApproval")?.addEventListener("click", () => {
      closeModal(document.getElementById("approveModal"));
      showToast("Return request approved. You can now schedule a pickup date.");
    });

    const rejectionReason = document.getElementById("rejectionReason");
    const rejectionError = document.getElementById("rejectionError");

    document.getElementById("confirmRejection")?.addEventListener("click", () => {
      if (!rejectionReason || !rejectionError) return;
      const reason = rejectionReason.value.trim();
      if (!reason) {
        rejectionError.hidden = false;
        rejectionReason.setAttribute("aria-invalid", "true");
        rejectionReason.focus();
        return;
      }

      rejectionError.hidden = true;
      rejectionReason.removeAttribute("aria-invalid");
      rejectionReason.value = "";
      closeModal(document.getElementById("rejectModal"));
      showToast("Return request marked as rejected.");
    });

    rejectionReason?.addEventListener("input", () => {
      if (rejectionReason.value.trim() && rejectionError) {
        rejectionError.hidden = true;
        rejectionReason.removeAttribute("aria-invalid");
      }
    });

    // =========================================================================
    // Pickup Scheduling Functionality & UI Sync
    // =========================================================================
    const pickupSection = document.getElementById("pickupScheduleSection");
    const pickupEmptyState = document.getElementById("pickupEmptyState");
    const pickupDetailsView = document.getElementById("pickupDetailsView");
    const pickupCardStatusBadge = document.getElementById("pickupCardStatusBadge");
    const pageReturnStatusBadge = document.getElementById("pageReturnStatusBadge");

    // Display elements
    const displayPickupDate = document.getElementById("displayPickupDate");
    const displayPickupTimeSlot = document.getElementById("displayPickupTimeSlot");
    const displayPickupCourier = document.getElementById("displayPickupCourier");
    const displayPickupTracking = document.getElementById("displayPickupTracking");
    const displayPickupAddress = document.getElementById("displayPickupAddress");
    const displayPickupNotes = document.getElementById("displayPickupNotes");
    const displayPickupContact = document.getElementById("displayPickupContact");
    const displayPickupScheduledAt = document.getElementById("displayPickupScheduledAt");
    const copyTrackingBtn = document.getElementById("copyTrackingBtn");

    // Action buttons
    const btnOpenScheduleFromCard = document.getElementById("btnOpenScheduleFromCard");
    const openSchedulePickupModal = document.getElementById("openSchedulePickupModal");
    const btnReschedulePickup = document.getElementById("btnReschedulePickup");
    const btnCancelPickup = document.getElementById("btnCancelPickup");
    const btnMarkReceived = document.getElementById("btnMarkReceived");
    const btnMarkRefunded = document.getElementById("btnMarkRefunded");
    const returnStatusModal = document.getElementById("returnStatusModal");
    const returnStatusModalTitle = document.getElementById("returnStatusModalTitle");
    const returnStatusModalMessage = document.getElementById("returnStatusModalMessage");
    const confirmReturnStatusBtn = document.getElementById("confirmReturnStatusBtn");
    const displayPaymentStatus = document.getElementById("displayPaymentStatus");

    // Modal elements
    const schedulePickupModal = document.getElementById("schedulePickupModal");
    const scheduleModalTitle = document.getElementById("scheduleModalTitle");
    const schedulePickupForm = document.getElementById("schedulePickupForm");
    const pickupDateInput = document.getElementById("pickupDateInput");
    const pickupSlotSelect = document.getElementById("pickupSlotSelect");
    const pickupCourierSelect = document.getElementById("pickupCourierSelect");
    const pickupAddressInput = document.getElementById("pickupAddressInput");
    const pickupPhoneInput = document.getElementById("pickupPhoneInput");
    const pickupNotesInput = document.getElementById("pickupNotesInput");
    const submitScheduleBtn = document.getElementById("submitScheduleBtn");
    const datePresetChips = document.getElementById("datePresetChips");

    // Errors
    const pickupDateError = document.getElementById("pickupDateError");
    const pickupSlotError = document.getElementById("pickupSlotError");
    const pickupCourierError = document.getElementById("pickupCourierError");
    const pickupAddressError = document.getElementById("pickupAddressError");

    // Cancel Modal elements
    const cancelPickupModal = document.getElementById("cancelPickupModal");
    const confirmCancelPickupBtn = document.getElementById("confirmCancelPickupBtn");

    let currentScheduleData = null;
    let pendingReturnAction = null;

    const renderReturnStatus = (status) => {
      currentReturnStatus = String(status || "").toUpperCase();
      const statusClass = currentReturnStatus.toLowerCase().replace(/[^a-z0-9_-]/g, "");
      const statusLabel = currentReturnStatus.replaceAll("_", " ");

      if (pageReturnStatusBadge) {
        pageReturnStatusBadge.className = `rv-status rv-status-${statusClass}`;
        const textSpan = pageReturnStatusBadge.querySelector(".rv-status-text");
        if (textSpan) textSpan.textContent = statusLabel;
      }

      if (btnMarkReceived) btnMarkReceived.hidden = currentReturnStatus !== "PICKUP_SCHEDULED";
      if (btnMarkRefunded) btnMarkRefunded.hidden = currentReturnStatus !== "RECEIVED";
      if (btnReschedulePickup) btnReschedulePickup.hidden = currentReturnStatus !== "PICKUP_SCHEDULED";
      if (btnCancelPickup) btnCancelPickup.hidden = currentReturnStatus !== "PICKUP_SCHEDULED";
      if (btnOpenScheduleFromCard) btnOpenScheduleFromCard.hidden = currentReturnStatus !== "ACCEPTED";

      if (pickupCardStatusBadge) {
        const completed = ["RECEIVED", "REFUNDED"].includes(currentReturnStatus);
        const label = currentReturnStatus === "RECEIVED"
          ? "RETURN RECEIVED"
          : currentReturnStatus === "REFUNDED"
            ? "REFUND ISSUED"
            : currentReturnStatus === "PICKUP_SCHEDULED"
              ? "PICKUP SCHEDULED"
              : "NOT SCHEDULED";
        const badgeState = completed
          ? "complete"
          : currentReturnStatus === "PICKUP_SCHEDULED"
            ? "scheduled"
            : "pending";
        pickupCardStatusBadge.className = `rv-heading-status-badge rv-heading-status-${badgeState}`;
        pickupCardStatusBadge.innerHTML = `<span class="rv-status-dot"></span><span class="rv-status-label">${label}</span>`;
      }
    };

    renderReturnStatus(currentReturnStatus);

    /**
     * Updates the UI to show the scheduled state with full pickup information
     */
    const renderScheduledState = (data) => {
      currentScheduleData = data;
      renderReturnStatus(data.status || (currentReturnStatus === "ACCEPTED" ? "PICKUP_SCHEDULED" : currentReturnStatus));

      if (displayPickupDate) displayPickupDate.textContent = pickupApi.formatReadableDate(data.pickupDate);
      if (displayPickupTimeSlot) displayPickupTimeSlot.textContent = data.pickupTimeSlot;
      if (displayPickupCourier) displayPickupCourier.textContent = data.courierPartner;
      if (displayPickupTracking) displayPickupTracking.textContent = data.trackingNumber;
      if (displayPickupAddress) displayPickupAddress.textContent = data.pickupAddress;
      if (displayPickupNotes) displayPickupNotes.textContent = data.pickupNotes || "Standard product inspection upon collection.";
      if (displayPickupContact) displayPickupContact.textContent = data.contactPhone ? `+91 ${data.contactPhone}` : "Customer phone on file";
      if (displayPickupScheduledAt) displayPickupScheduledAt.textContent = pickupApi.formatReadableDateTime(data.scheduledAt);

      if (pickupEmptyState) pickupEmptyState.hidden = true;
      if (pickupDetailsView) pickupDetailsView.hidden = false;

      // Card status badge
      if (pickupCardStatusBadge) {
        pickupCardStatusBadge.className = "rv-heading-status-badge rv-heading-status-scheduled";
        pickupCardStatusBadge.innerHTML = '<span class="rv-status-dot"></span><span class="rv-status-label">PICKUP SCHEDULED</span>';
      }

      // Main page return status badge
      if (pageReturnStatusBadge) {
        pageReturnStatusBadge.className = "rv-status rv-status-pickup_scheduled";
        const textSpan = pageReturnStatusBadge.querySelector(".rv-status-text");
        if (textSpan) textSpan.textContent = "PICKUP SCHEDULED";
      }

      // Update Decision panel button label
      if (openSchedulePickupModal) {
        openSchedulePickupModal.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">edit_calendar</span> Reschedule pickup';
      }
    };

    /**
     * Updates the UI to show the empty / unscheduled state
     */
    const renderEmptyState = () => {
      currentScheduleData = null;

      if (pickupEmptyState) pickupEmptyState.hidden = false;
      if (pickupDetailsView) pickupDetailsView.hidden = true;
      renderReturnStatus(currentReturnStatus);

      // Reset Decision panel button label
      if (openSchedulePickupModal) {
        openSchedulePickupModal.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">local_shipping</span> Schedule pickup';
      }
    };

    /**
     * Helper to compute ISO date string (YYYY-MM-DD) offset by days
     */
    const getOffsetDateString = (offsetDays = 0) => {
      const d = new Date();
      d.setDate(d.getDate() + offsetDays);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      return `${year}-${month}-${day}`;
    };

    /**
     * Clears form validation errors and reset styling
     */
    const clearFormErrors = () => {
      [pickupDateError, pickupSlotError, pickupCourierError, pickupAddressError].forEach((el) => {
        if (el) {
          el.hidden = true;
          el.textContent = "";
        }
      });
      [pickupDateInput, pickupSlotSelect, pickupCourierSelect, pickupAddressInput].forEach((el) => {
        el?.removeAttribute("aria-invalid");
      });
    };

    /**
     * Opens the schedule pickup modal pre-filled with data or defaults
     */
    const openScheduleModalDialog = (isEdit = false) => {
      clearFormErrors();

      // Prevent past dates
      const todayStr = getOffsetDateString(0);
      if (pickupDateInput) {
        pickupDateInput.min = todayStr;
      }

      if (isEdit && currentScheduleData) {
        if (scheduleModalTitle) scheduleModalTitle.textContent = "Reschedule Return Pickup";
        if (pickupDateInput) pickupDateInput.value = currentScheduleData.pickupDate;
        if (pickupSlotSelect) pickupSlotSelect.value = currentScheduleData.pickupTimeSlot;
        if (pickupCourierSelect) pickupCourierSelect.value = currentScheduleData.courierPartner;
        if (pickupAddressInput) pickupAddressInput.value = currentScheduleData.pickupAddress;
        if (pickupPhoneInput) pickupPhoneInput.value = currentScheduleData.contactPhone || customerPhone || "";
        if (pickupNotesInput) pickupNotesInput.value = currentScheduleData.pickupNotes || "";

        // Highlight matching chip if matches offset
        datePresetChips?.querySelectorAll(".rv-chip").forEach((chip) => {
          const days = Number(chip.dataset.days);
          chip.classList.toggle("active", getOffsetDateString(days) === currentScheduleData.pickupDate);
        });
      } else {
        if (scheduleModalTitle) scheduleModalTitle.textContent = "Schedule Return Pickup";
        // Default to tomorrow
        const tomorrowStr = getOffsetDateString(1);
        if (pickupDateInput) pickupDateInput.value = tomorrowStr;
        if (pickupSlotSelect) pickupSlotSelect.value = "Morning (09:00 AM - 12:00 PM)";
        if (pickupCourierSelect) pickupCourierSelect.value = "Delhivery Express";
        if (pickupAddressInput) pickupAddressInput.value = customerAddress || "";
        if (pickupPhoneInput) pickupPhoneInput.value = customerPhone || "";
        if (pickupNotesInput) pickupNotesInput.value = "";

        // Highlight Tomorrow chip
        datePresetChips?.querySelectorAll(".rv-chip").forEach((chip) => {
          chip.classList.toggle("active", chip.dataset.days === "1");
        });
      }

      const btnText = submitScheduleBtn?.querySelector(".btn-text");
      if (btnText) btnText.textContent = isEdit ? "Update Schedule" : "Confirm Schedule";

      openModal(schedulePickupModal);
    };

    // Quick Date Preset Chips Handler
    datePresetChips?.addEventListener("click", (e) => {
      const chip = e.target.closest(".rv-chip");
      if (!chip) return;
      const days = Number(chip.dataset.days);
      const dateStr = getOffsetDateString(days);
      if (pickupDateInput) {
        pickupDateInput.value = dateStr;
        pickupDateInput.removeAttribute("aria-invalid");
        if (pickupDateError) pickupDateError.hidden = true;
      }
      datePresetChips.querySelectorAll(".rv-chip").forEach((c) => c.classList.remove("active"));
      chip.classList.add("active");
    });

    pickupDateInput?.addEventListener("change", () => {
      // Match chip or remove active from chips
      const val = pickupDateInput.value;
      datePresetChips?.querySelectorAll(".rv-chip").forEach((chip) => {
        chip.classList.toggle("active", getOffsetDateString(Number(chip.dataset.days)) === val);
      });
      if (pickupDateError) {
        pickupDateError.hidden = true;
        pickupDateInput.removeAttribute("aria-invalid");
      }
    });

    // Modal Open Buttons
    btnOpenScheduleFromCard?.addEventListener("click", () => openScheduleModalDialog(false));
    openSchedulePickupModal?.addEventListener("click", () => openScheduleModalDialog(Boolean(currentScheduleData)));
    btnReschedulePickup?.addEventListener("click", () => openScheduleModalDialog(true));

    // Form Submit (Frontend API schedulePickup)
    schedulePickupForm?.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFormErrors();

      const payload = {
        pickupDate: pickupDateInput?.value || "",
        pickupTimeSlot: pickupSlotSelect?.value || "",
        courierPartner: pickupCourierSelect?.value || "",
        pickupAddress: pickupAddressInput?.value || "",
        contactPhone: pickupPhoneInput?.value || "",
        pickupNotes: pickupNotesInput?.value || "",
      };

      // Client-side quick check
      const validation = pickupApi.validate(payload);
      if (!validation.isValid) {
        if (validation.errors.pickupDate && pickupDateError && pickupDateInput) {
          pickupDateError.textContent = validation.errors.pickupDate;
          pickupDateError.hidden = false;
          pickupDateInput.setAttribute("aria-invalid", "true");
        }
        if (validation.errors.pickupTimeSlot && pickupSlotError && pickupSlotSelect) {
          pickupSlotError.textContent = validation.errors.pickupTimeSlot;
          pickupSlotError.hidden = false;
          pickupSlotSelect.setAttribute("aria-invalid", "true");
        }
        if (validation.errors.courierPartner && pickupCourierError && pickupCourierSelect) {
          pickupCourierError.textContent = validation.errors.courierPartner;
          pickupCourierError.hidden = false;
          pickupCourierSelect.setAttribute("aria-invalid", "true");
        }
        if (validation.errors.pickupAddress && pickupAddressError && pickupAddressInput) {
          pickupAddressError.textContent = validation.errors.pickupAddress;
          pickupAddressError.hidden = false;
          pickupAddressInput.setAttribute("aria-invalid", "true");
        }
        return;
      }

      // Set Loading State
      const btnText = submitScheduleBtn?.querySelector(".btn-text");
      const btnIcon = submitScheduleBtn?.querySelector(".btn-icon");
      const originalText = btnText?.textContent || "Confirm Schedule";

      if (submitScheduleBtn) submitScheduleBtn.disabled = true;
      if (btnText) btnText.textContent = "Scheduling...";
      if (btnIcon) btnIcon.classList.add("rv-spinner");

      try {
        const response = await pickupApi.schedulePickup(orderId, payload);

        if (response.success && response.data) {
          closeModal(schedulePickupModal);
          renderScheduledState(response.data);
          showToast(response.message);
        } else {
          showToast(response.message || "Failed to schedule pickup.");
        }
      } catch (err) {
        console.error("Schedule pickup error:", err);
        showToast("Something went wrong while scheduling pickup.");
      } finally {
        if (submitScheduleBtn) submitScheduleBtn.disabled = false;
        if (btnText) btnText.textContent = originalText;
        if (btnIcon) btnIcon.classList.remove("rv-spinner");
      }
    });

    // Copy Tracking AWB Number
    copyTrackingBtn?.addEventListener("click", async () => {
      const trackingCode = displayPickupTracking?.textContent?.trim();
      if (!trackingCode || trackingCode === "—") return;

      try {
        await navigator.clipboard.writeText(trackingCode);
        const icon = copyTrackingBtn.querySelector(".material-symbols-outlined");
        if (icon) icon.textContent = "check";
        showToast(`Tracking code "${trackingCode}" copied to clipboard!`);
        setTimeout(() => {
          if (icon) icon.textContent = "content_copy";
        }, 2000);
      } catch (err) {
        // Fallback
        showToast(`Tracking code: ${trackingCode}`);
      }
    });

    // Cancel Pickup Modal & Logic
    btnCancelPickup?.addEventListener("click", () => {
      openModal(cancelPickupModal);
    });

    confirmCancelPickupBtn?.addEventListener("click", async () => {
      if (!confirmCancelPickupBtn) return;
      confirmCancelPickupBtn.disabled = true;
      confirmCancelPickupBtn.textContent = "Cancelling...";

      try {
        const response = await pickupApi.cancelPickup(orderId);
        closeModal(cancelPickupModal);
        if (response.success) {
          renderReturnStatus(response.status || "ACCEPTED");
          renderEmptyState();
          showToast(response.message);
        } else {
          showToast(response.message || "Could not cancel pickup.");
        }
      } catch (err) {
        console.error("Cancel pickup error:", err);
        showToast("An error occurred while cancelling pickup.");
      } finally {
        confirmCancelPickupBtn.disabled = false;
        confirmCancelPickupBtn.textContent = "Yes, Cancel Pickup";
      }
    });

    const returnActions = {
      receive: {
        button: btnMarkReceived,
        title: "Mark return received?",
        message: "Confirm the returned product(s) for this request have physically arrived. This updates the return status to RECEIVED.",
        endpoint: `/admin/returns/receive/${encodeURIComponent(orderDbId)}`
      },
      refund: {
        button: btnMarkRefunded,
        title: "Mark refund issued?",
        message: "Razorpay and wallet refunds are processed automatically. For COD orders, issue the refund manually before confirming.",
        endpoint: `/admin/returns/refund/${encodeURIComponent(orderDbId)}`
      }
    };

    Object.entries(returnActions).forEach(([action, config]) => {
      config.button?.addEventListener("click", () => {
        if (!orderDbId || !returnStatusModal) return;
        pendingReturnAction = action;
        if (returnStatusModalTitle) returnStatusModalTitle.textContent = config.title;
        if (returnStatusModalMessage) returnStatusModalMessage.textContent = config.message;
        if (confirmReturnStatusBtn) {
          confirmReturnStatusBtn.textContent = action === "refund" ? "Confirm refund issued" : "Confirm received";
        }
        openModal(returnStatusModal);
      });
    });

    returnStatusModal?.addEventListener("click", (event) => {
      if (event.target === returnStatusModal) pendingReturnAction = null;
    });
    returnStatusModal?.querySelectorAll("[data-close-modal]").forEach((button) => {
      button.addEventListener("click", () => {
        pendingReturnAction = null;
      });
    });

    confirmReturnStatusBtn?.addEventListener("click", async () => {
      const config = pendingReturnAction && returnActions[pendingReturnAction];
      if (!config || !orderDbId) return;

      confirmReturnStatusBtn.disabled = true;
      try {
        const response = await fetch(config.endpoint, {
          method: "PATCH",
          headers: { "Accept": "application/json" },
          credentials: "same-origin"
        });
        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Unable to update return status.");
        }

        renderReturnStatus(result.status);
        if (result.paymentStatus && displayPaymentStatus) {
          displayPaymentStatus.textContent = result.paymentStatus.replaceAll("_", " ");
        }
        closeModal(returnStatusModal);
        pendingReturnAction = null;
        showToast(result.message || "Return status updated.");
      } catch (error) {
        showToast(error.message || "Unable to update return status.");
      } finally {
        confirmReturnStatusBtn.disabled = false;
      }
    });

    // Initialize: Load Existing Schedule from Frontend API on Page Mount
    const initializePickupSchedule = async () => {
      if (!orderId) return;

      try {
        const result = await pickupApi.getPickupSchedule(orderId);
        if (result.success && result.data) {
          renderScheduledState(result.data);
        } else {
          renderEmptyState();
        }
      } catch (err) {
        console.error("Initialization error:", err);
        renderEmptyState();
      }
    };

    initializePickupSchedule();
  });