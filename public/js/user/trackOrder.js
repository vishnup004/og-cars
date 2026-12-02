document.addEventListener("DOMContentLoaded", () => {
  const trackOrderContent = document.getElementById("trackOrderContent");
  const returnPage = document.getElementById("returnRequestPage");
  if (!trackOrderContent || !returnPage) return;

  const returnProducts = [...returnPage.querySelectorAll(".tr-return-product")];
  const returnScopeTitle = document.getElementById("returnScopeTitle");
  const returnSummaryType = document.getElementById("returnSummaryType");
  const returnSummaryAmountLabel = document.getElementById(
    "returnSummaryAmountLabel",
  );
  const returnSummaryAmount = document.getElementById("returnSummaryAmount");
  const returnFormNotice = document.getElementById("returnFormNotice");
  const orderTotal = Number(returnSummaryAmount.dataset.orderTotal || 0);
  const formatRupees = (amount) => Number(amount || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const updateReturnQuantity = (product, quantity) => {
    const maxQuantity = Math.max(
      1,
      Number(product.dataset.returnMaxQuantity || 1),
    );
    const nextQuantity = Math.min(maxQuantity, Math.max(1, quantity));
    product.dataset.returnQuantity = String(nextQuantity);
    product.querySelector("[data-return-quantity-value]").textContent =
      String(nextQuantity);
    product.querySelector("[data-return-quantity-change='-1']").disabled =
      nextQuantity <= 1;
    product.querySelector("[data-return-quantity-change='1']").disabled =
      nextQuantity >= maxQuantity;

    const unitPrice = Number(product.dataset.returnUnitPrice || 0);
    product.querySelector(":scope > strong").textContent =
      `₹${formatRupees(unitPrice * nextQuantity)}`;
    return nextQuantity;
  };

  const updateReturnSummary = (isItemReturn, selectedProduct) => {
    if (isItemReturn && selectedProduct) {
      const quantity = Number(selectedProduct.dataset.returnQuantity || 1);
      const unitPrice = Number(selectedProduct.dataset.returnUnitPrice || 0);
      returnSummaryAmountLabel.textContent = "Selected item total";
      returnSummaryAmount.textContent = `₹${formatRupees(unitPrice * quantity)}`;
      return;
    }

    returnSummaryAmountLabel.textContent = "Original order total";
    returnSummaryAmount.textContent = `₹${formatRupees(orderTotal)}`;
  };

  const hideReturnPage = () => {
    returnPage.hidden = true;
    trackOrderContent.hidden = false;
    document.body.classList.remove("tr-return-page-active");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const showReturnPage = (
    { scope, itemId, itemName },
    addHistoryEntry = true,
  ) => {
    const isItemReturn = scope === "item";
    const selectedProduct = isItemReturn
      ? returnProducts.find(
          (product) => product.dataset.returnProductId === itemId,
        )
      : null;

    if (isItemReturn && !selectedProduct) return;

    returnProducts.forEach((product) => {
      product.hidden = isItemReturn && product !== selectedProduct;
      const quantityControl = product.querySelector(".tr-return-quantity");
      quantityControl.hidden = !isItemReturn || product !== selectedProduct;
      updateReturnQuantity(product, 1);
    });
    returnScopeTitle.textContent = isItemReturn
      ? "Selected item"
      : "Items to return";
    returnSummaryType.textContent = isItemReturn
      ? "Single item return"
      : "Entire order";
    returnPage.dataset.returnScope = isItemReturn ? "item" : "order";
    returnPage.dataset.returnItemId = itemId || "";
    updateReturnSummary(isItemReturn, selectedProduct);
    returnFormNotice.hidden = true;
    returnPage
      .querySelectorAll('input[name="returnReason"]')
      .forEach((input) => {
        input.checked = false;
      });
    document.getElementById("returnNotes").value = "";

    trackOrderContent.hidden = true;
    returnPage.hidden = false;
    document.body.classList.add("tr-return-page-active");
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.getElementById("backToTrackOrder").focus();

    if (addHistoryEntry) {
      window.history.pushState(
        {
          ...window.history.state,
          trackOrderReturnPage: true,
          scope,
          itemId,
          itemName,
        },
        "",
        `${window.location.pathname}${window.location.search}#return-request`,
      );
    }
  };

  returnPage
    .querySelectorAll("[data-return-quantity-change]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const product = button.closest(".tr-return-product");
        const currentQuantity = Number(product.dataset.returnQuantity || 1);
        const change = Number(button.dataset.returnQuantityChange);
        updateReturnQuantity(product, currentQuantity + change);
        updateReturnSummary(true, product);
      });
    });

  document.querySelectorAll("[data-return-trigger]").forEach((button) => {
    button.addEventListener("click", () => {
      const scope = button.dataset.returnScope;
      const itemId =
        button.closest("[data-return-item-id]")?.dataset.returnItemId || "";
      showReturnPage({
        scope,
        itemId,
        itemName: button.dataset.itemName || "",
      });
    });
  });

  document.getElementById("backToTrackOrder").addEventListener("click", () => {
    if (window.history.state?.trackOrderReturnPage) {
      window.history.back();
    } else {
      hideReturnPage();
    }
  });

  window.addEventListener("popstate", (event) => {
    if (event.state?.trackOrderReturnPage) {
      showReturnPage(event.state, false);
    } else {
      hideReturnPage();
    }
  });

  document.getElementById("submitReturnRequest").addEventListener("click", async () => {
      const submitButton = document.getElementById("submitReturnRequest");

      const selectedReason = returnPage.querySelector(
        'input[name="returnReason"]:checked',
      );

      const notes = document.getElementById("returnNotes").value.trim();

      if (!selectedReason) {
        returnFormNotice.textContent =
          "Please choose a reason for your return.";

        returnFormNotice.hidden = false;

        returnPage.querySelector('input[name="returnReason"]').focus();

        return;
      }

      const isItemReturn =
        returnSummaryType.textContent === "Single item return";

      // Get the order ID from the page.
      const orderId = document
        .querySelector(".tr-order-id")
        .textContent.replace("ORDER #", "")
        .trim();

      const url = isItemReturn
        ? `/user/order/return-item/${encodeURIComponent(orderId)}`
        : `/user/order/return/${encodeURIComponent(orderId)}`;

      // Prevent duplicate submissions.
      submitButton.disabled = true;
      submitButton.textContent = "Submitting...";

      try {
        const payload = {
          reason: selectedReason.value,
          notes,
          scope: isItemReturn ? "item" : "order",
        };
        if (isItemReturn) {
          const selectedProduct = returnProducts.find(
            (product) =>
              product.dataset.returnProductId ===
              returnPage.dataset.returnItemId,
          );
          payload.itemId = returnPage.dataset.returnItemId;
          payload.quantity = Number(selectedProduct?.dataset.returnQuantity || 1);
        }

        const response = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify(payload),
        });

        const data = await response.json();

        // if(data.success){
        //   window.showToast(data.message || "Your return request is confirmed.")
        // }

        if (!response.ok) {
          throw new Error(data.message || "Unable to submit return request.");
        }

        window.location.assign(data.redirectUrl);
      } catch (error) {
        returnFormNotice.textContent =
          error.message || "Something went wrong. Please try again.";

        returnFormNotice.hidden = false;

        submitButton.disabled = false;
        submitButton.innerHTML = `
            Confirm return request
            <span class="material-symbols-outlined" aria-hidden="true">
                arrow_forward
            </span>
        `;
      }
    });
});

document.addEventListener("DOMContentLoaded", () => {
  document
    .querySelector("[data-invoice-button]")
    ?.addEventListener("click", () => {
      const actionNotice = document.getElementById("trActionNotice");
      if (!actionNotice) return;
      actionNotice.textContent =
        "Invoice download will be available when the invoice service is connected.";
      actionNotice.hidden = false;
    });
});

document.addEventListener("DOMContentLoaded", () => {
  const overlay = document.getElementById("cancelItemModal");
  if (!overlay) return;

  const modal = overlay.querySelector(".tr-item-modal");
  const productName = overlay.querySelector(".tr-item-modal-name");
  const productImage = overlay.querySelector(".tr-item-modal-image");
  const quantityValue = document.getElementById("cancelItemQuantity");
  const maxQuantityValue = document.getElementById("cancelItemMaxQuantity");
  const reasonInput = document.getElementById("cancelItemReason");
  const quantityControl = overlay.querySelector(".tr-quantity-control");
  const productImageWrap = overlay.querySelector(".tr-item-modal-product");
  const modalTitle = document.getElementById("cancelItemModalTitle");
  const productLabel = overlay.querySelector(".tr-item-modal-label");
  const notice = document.getElementById("cancelItemNotice");
  const reasonOptions = [...overlay.querySelectorAll(".tr-reason-option")];
  let maxQuantity = 1;
  let quantity = 1;
  let activeTrigger = null;
  let currentItemRow = null;
  let cancelItemUrl = "";
  let cancelMode = "item"; // "item" | "order"
  const orderId = document.querySelector(".checkout-sidebar")?.dataset.orderId;
  const cancelledItemsStorageKey = `ogCarsCancelledItems:${orderId || "order"}`;
  const cancelledItemsUI = document.getElementById("cancelledItemsUI");
  const cancelledItemsList = document.getElementById("cancelledItemsList");
  const cancelledItemsCount = document.getElementById("cancelledItemsCount");

  const readCancelledItems = () => {
    const items = JSON.parse(
      window.localStorage.getItem(cancelledItemsStorageKey) || "[]",
    );
    if (
      !Array.isArray(items) ||
      items.some((item) =>
        !item ||
        typeof item.id !== "string" ||
        typeof item.name !== "string" ||
        (item.image !== undefined && typeof item.image !== "string") ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity <= 0 ||
        !Number.isFinite(item.price) ||
        item.price < 0
      )
    ) {
      throw new Error("Saved cancelled item data is invalid.");
    }
    return items;
  };

  const renderCancelledItems = () => {
    if (!cancelledItemsUI || !cancelledItemsList || !cancelledItemsCount) return;

    const items = readCancelledItems();
    cancelledItemsList.replaceChildren();
    items.forEach((item) => {
      const row = document.createElement("article");
      row.className = "tr-cancelled-items-ui-row";

      const imageContainer = document.createElement("div");
      imageContainer.className = "tr-cancelled-items-ui-image";
      if (item.image) {
        const image = document.createElement("img");
        image.src = item.image;
        image.alt = item.name;
        image.loading = "lazy";
        image.addEventListener("error", () => {
          const placeholder = document.createElement("span");
          placeholder.className = "material-symbols-outlined";
          placeholder.textContent = "image";
          imageContainer.replaceChildren(placeholder);
        }, { once: true });
        imageContainer.appendChild(image);
      } else {
        const placeholder = document.createElement("span");
        placeholder.className = "material-symbols-outlined";
        placeholder.textContent = "image";
        imageContainer.appendChild(placeholder);
      }

      const name = document.createElement("span");
      name.className = "tr-cancelled-items-ui-name";
      name.textContent = item.name;

      const itemQuantity = document.createElement("span");
      itemQuantity.className = "tr-cancelled-items-ui-quantity";
      itemQuantity.textContent = `Qty: ${item.quantity}`;

      const price = document.createElement("span");
      price.className = "tr-cancelled-items-ui-price";
      price.textContent = `₹${Number(item.price).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

      row.append(imageContainer, name, itemQuantity, price);
      cancelledItemsList.appendChild(row);
    });

    cancelledItemsCount.textContent = String(items.length);
    cancelledItemsUI.hidden = items.length === 0;
  };

  const saveCancelledItem = (item) => {
    const items = readCancelledItems();
    const existingItem = items.find((savedItem) => savedItem.id === item.id);
    if (existingItem) {
      existingItem.quantity += item.quantity;
      existingItem.image = item.image;
    } else {
      items.push(item);
    }
    window.localStorage.setItem(cancelledItemsStorageKey, JSON.stringify(items));
  };

  try {
    renderCancelledItems();
  } catch (error) {
    console.error("Could not load cancelled item details:", error);
    window.showToast?.("Could not load saved cancelled items.", "error");
  }

  const closeModal = () => {
    overlay.classList.remove("is-open");
    overlay.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    notice.hidden = true;
    activeTrigger?.focus();
  };

  const showModal = () => {
    notice.hidden = true;
    overlay.classList.add("is-open");
    overlay.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    overlay.querySelector(".tr-item-modal-close").focus();
  };

  document.querySelectorAll(".tr-cancel-item-link").forEach((link) => {
    link.addEventListener("click", (event) => {
      event.preventDefault();
      activeTrigger = link;
      currentItemRow = link.closest(".co-item-row");
      cancelMode = "item";
      cancelItemUrl = link.dataset.cancelUrl;

      const image = currentItemRow?.querySelector(".co-item-thumb img");
      const itemQuantity = currentItemRow?.dataset.quantity
        ? Number(currentItemRow.dataset.quantity)
        : Number(currentItemRow?.querySelector(".co-item-tag")?.textContent.match(/\d+/)?.[0] || 1);

      maxQuantity = Math.max(1, itemQuantity);
      quantity = 1;
      modalTitle.textContent = "Cancel item";
      quantityControl.hidden = false;
      productImageWrap.classList.remove("is-order-cancellation");
      productImage.hidden = false;
      productName.textContent =
        currentItemRow?.dataset.productName ||
        currentItemRow?.querySelector(".co-item-title")?.textContent.trim() ||
        "Item";
      productLabel.textContent = "CANCEL ITEM";
      productImage.src = image?.src || currentItemRow?.dataset.image || "";
      productImage.alt = productName.textContent;
      quantityValue.textContent = quantity;
      maxQuantityValue.textContent = maxQuantity;
      reasonInput.value = "";
      showModal();
    });
  });

  overlay.querySelectorAll("[data-close-cancel-modal]").forEach((button) => {
    button.addEventListener("click", closeModal);
  });

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeModal();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && overlay.classList.contains("is-open")) {
      closeModal();
    }
  });

  overlay.querySelectorAll("[data-quantity-change]").forEach((button) => {
    button.addEventListener("click", () => {
      quantity = Math.min(
        maxQuantity,
        Math.max(1, quantity + Number(button.dataset.quantityChange)),
      );
      quantityValue.textContent = quantity;
    });
  });

  reasonOptions.forEach((option) => {
    option.addEventListener("click", () => {
      reasonInput.value = option.textContent.trim();
      reasonInput.focus();
    });
  });

  document
    .querySelector(".tr-cancel-order-btn")
    ?.addEventListener("click", (event) => {
      activeTrigger = event.currentTarget;
      cancelMode = "order";
      cancelItemUrl = activeTrigger.dataset.cancelUrl;

      const activeRows = document.querySelectorAll("#trActiveItemsList .co-item-row");
      const itemCount = activeRows.length;

      modalTitle.textContent = "Cancel order";
      quantityControl.hidden = true;
      productImageWrap.classList.add("is-order-cancellation");
      productImage.hidden = true;
      productName.textContent = "All items in this order";
      productLabel.textContent = `${itemCount} ${itemCount === 1 ? "ITEM" : "ITEMS"} WILL BE CANCELLED`;
      reasonInput.value = "";
      showModal();
    });

  document
    .getElementById("confirmItemCancellation")
    ?.addEventListener("click", async () => {
      const confirmButton = document.getElementById("confirmItemCancellation");
      const reason = reasonInput.value.trim();
      const itemId = currentItemRow?.dataset.itemId;
      const name =
        currentItemRow?.dataset.productName ||
        currentItemRow?.querySelector(".co-item-title")?.textContent.trim();
      const price = Number(currentItemRow?.dataset.unitPrice);
      const image = currentItemRow?.dataset.image || "";

      if (!cancelItemUrl) {
        notice.textContent = "Nothing selected to cancel.";
        notice.hidden = false;
        return;
      }

      if (
        cancelMode === "item" &&
        (!itemId || !name || !Number.isFinite(price) || !Number.isSafeInteger(quantity) || quantity <= 0)
      ) {
        notice.textContent = "Could not read the selected item details.";
        notice.hidden = false;
        return;
      }

      if (!reason) {
        notice.textContent = "Please provide a cancellation reason.";
        notice.hidden = false;
        reasonInput.focus();
        return;
      }

      confirmButton.disabled = true;
      confirmButton.textContent = "Cancelling...";

      if (cancelMode === "item") {
        try {
          const response = await fetch(cancelItemUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            credentials: "same-origin",
            body: JSON.stringify({ quantity, reason }),
          });
          const data = await response.json();
          if (!response.ok || !data.success) {
            throw new Error(data.message || "Item cancellation failed.");
          }

          let reloadDelay = 150;
          try {
            saveCancelledItem({ id: itemId, name, quantity, price, image });
          } catch (storageError) {
            console.error("Could not save cancelled item details:", storageError);
            window.showToast?.(
              "Item cancelled, but its details could not be saved in this browser.",
              "error",
            );
            reloadDelay = 1800;
          }

          closeModal();
          window.setTimeout(() => window.location.reload(), reloadDelay);
        } catch (error) {
          notice.textContent =
            error.message || "Could not cancel this item. Please try again.";
          notice.hidden = false;
          confirmButton.disabled = false;
          confirmButton.textContent = "Confirm";
        }
        return;
      }

      // ============================================
      // FULL ORDER CANCELLATION
      // ============================================
      let succeeded = false;
      try {
        const payload = { reason };
        const response = await fetch(cancelItemUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          credentials: "same-origin",
          body: JSON.stringify(payload),
        });

        const data = await response.json();
        if (!response.ok)
          throw new Error(data.message || "Cancellation failed.");

        succeeded = true;
        notice.textContent = data.message || "Cancelled successfully.";
        notice.hidden = false;

        setTimeout(() => {
          window.location.href = data.redirectUrl || "/user/order";
        }, 1000);
      } catch (error) {
        notice.textContent =
          error.message || "Something went wrong. Please try again.";
        notice.hidden = false;
      } finally {
        if (!succeeded) {
          confirmButton.disabled = false;
          confirmButton.textContent = "Confirm";
        }
      }
    });

  modal.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;

    const focusable = [...modal.querySelectorAll("button, input")].filter(
      (element) => !element.disabled,
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
});
