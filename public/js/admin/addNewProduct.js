document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("productForm");
  const variantColor = document.getElementById("variantColor");
  const variantScale = document.getElementById("variantScale");
  const variantStock = document.getElementById("variantStock");
  const variantsInput = document.getElementById("productVariants");

  const variantEditorCard = document.getElementById("variantEditorCard");
  const variantEditorTitle = document.getElementById("variantEditorTitle");
  const editingIndicator = document.getElementById("editingIndicator");
  const variantSubmitIcon = document.getElementById("variantSubmitIcon");
  const variantSubmitText = document.getElementById("variantSubmitText");
  const cancelEditVariantBtn = document.getElementById("cancelEditVariantBtn");
  const addVariantBtn = document.getElementById("addVariantBtn");
  const colorPreviewDot = document.getElementById("colorPreviewDot");
  const stockIncrementBtn = document.getElementById("stockIncrementBtn");
  const stockDecrementBtn = document.getElementById("stockDecrementBtn");
  const variantCountDisplay = document.getElementById("variantCountDisplay");
  const variantTotalStockDisplay = document.getElementById("variantTotalStockDisplay");
  const variantTable = document.getElementById("variantTable");
  const variantTableBody = document.getElementById("variantTableBody");
  const variantEmptyState = document.getElementById("variantEmptyState");

  const imageInputs = [
    document.getElementById("categoryImage1"),
    document.getElementById("categoryImage2"),
    document.getElementById("categoryImage3"),
  ];
  const previews = [
    document.getElementById("imagePreview1"),
    document.getElementById("imagePreview2"),
    document.getElementById("imagePreview3"),
  ];

  previews.forEach((preview) => {
    if (!preview) return;
    const savedImage = preview.getAttribute("src")?.trim();
    if (!savedImage) return;

    // Product image paths can be stored without a leading slash. Resolve
    // those from the site root so nested edit URLs still load the preview.
    if (!/^(?:[a-z]+:)?\/\//i.test(savedImage) && !savedImage.startsWith("/")) {
      preview.src = `/${savedImage.replace(/^\.\//, "")}`;
    }
    preview.style.display = "block";
  });

  const toast = document.getElementById("toast");
  const productId = document.getElementById("productId")?.value;
  const isEditing = Boolean(productId);
  let variants = JSON.parse(variantsInput?.value || "[]");
  let editingIndex = -1;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 2500);
  }

  function setError(id, message) {
    const el = document.getElementById(id);
    if (el) el.textContent = message;
  }

  function clearErrors() {
    document.querySelectorAll(".field-error").forEach((element) => element.textContent = "");
  }

  /* Map common color names or raw hex to valid CSS background colors for swatches */
  function getSwatchColor(colorName) {
    if (!colorName) return "#3b82f6";
    const cleaned = colorName.trim().toLowerCase();
    const map = {
      red: "#ef4444",
      blue: "#3b82f6",
      black: "#18181b",
      "matte black": "#27272a",
      white: "#f8fafc",
      silver: "#94a3b8",
      gray: "#64748b",
      grey: "#64748b",
      orange: "#f97316",
      green: "#22c55e",
      yellow: "#eab308",
      gold: "#d97706",
      purple: "#a855f7",
      pink: "#ec4899",
      cyan: "#06b6d4",
      teal: "#14b8a6",
      brown: "#78350f",
      tan: "#d2b48c",
      navy: "#1e3a8a",
      titanium: "#475569",
    };
    return map[cleaned] || colorName;
  }

  function updateColorDot() {
    if (!colorPreviewDot || !variantColor) return;
    const val = variantColor.value.trim();
    colorPreviewDot.style.backgroundColor = val ? getSwatchColor(val) : "#3b82f6";
  }

  if (variantColor) {
    variantColor.addEventListener("input", updateColorDot);
  }

  // Quick Preset Chips
  document.querySelectorAll(".color-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      if (!variantColor) return;
      variantColor.value = chip.dataset.color || "";
      updateColorDot();
      setError("variantError", "");
      if (variantScale && !variantScale.value) {
        variantScale.focus();
      } else if (variantStock) {
        variantStock.focus();
      }
    });
  });

  // Stock Steppers on Form
  if (stockIncrementBtn && variantStock) {
    stockIncrementBtn.addEventListener("click", () => {
      const current = parseInt(variantStock.value, 10) || 0;
      variantStock.value = current + 1;
      setError("variantError", "");
    });
  }

  if (stockDecrementBtn && variantStock) {
    stockDecrementBtn.addEventListener("click", () => {
      const current = parseInt(variantStock.value, 10) || 0;
      variantStock.value = Math.max(0, current - 1);
      setError("variantError", "");
    });
  }

  function renderVariants() {
    if (!variantTableBody || !variantsInput) return;

    variantTableBody.innerHTML = "";

    if (variantCountDisplay) {
      variantCountDisplay.textContent = String(variants.length);
    }
    if (variantTotalStockDisplay) {
      const totalStock = variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0);
      variantTotalStockDisplay.textContent = String(totalStock);
    }

    if (!variants.length) {
      if (variantEmptyState) variantEmptyState.style.display = "flex";
      if (variantTable) variantTable.style.display = "none";
      variantsInput.value = "[]";
      return;
    }

    if (variantEmptyState) variantEmptyState.style.display = "none";
    if (variantTable) variantTable.style.display = "table";

    variants.forEach((variant, index) => {
      const tr = document.createElement("tr");
      if (editingIndex === index) {
        tr.classList.add("row-editing");
      }

      const swatch = getSwatchColor(variant.color);
      const stockNum = Number(variant.stock) || 0;
      let statusClass = "status-instock";
      let statusText = "In Stock";
      if (stockNum === 0) {
        statusClass = "status-outstock";
        statusText = "Out of Stock";
      } else if (stockNum <= 5) {
        statusClass = "status-lowstock";
        statusText = "Low Stock";
      }

      tr.innerHTML = `
        <td style="color: var(--text-faint, #545e73); font-family: var(--font-mono, monospace); font-size: 11px;">#${index + 1}</td>
        <td>
          <span class="variant-color-badge">
            <span class="variant-color-dot" style="background-color: ${swatch};"></span>
            ${escapeHtml(variant.color)}
          </span>
        </td>
        <td>
          <span class="scale-badge">${escapeHtml(variant.scale)}</span>
        </td>
        <td>
          <div class="stock-cell-wrap">
            <span class="stock-badge">${stockNum}</span>
            <div class="stock-inline-controls">
              <button type="button" class="stock-mini-btn" data-action="dec" data-index="${index}" title="Decrease stock by 1">−</button>
              <button type="button" class="stock-mini-btn" data-action="inc" data-index="${index}" title="Increase stock by 1">+</button>
            </div>
          </div>
        </td>
        <td>
          <span class="status-pill ${statusClass}">${statusText}</span>
        </td>
        <td style="text-align: right;">
          <div class="variant-table-actions">
            <button type="button" class="table-action-btn btn-edit" data-action="edit" data-index="${index}" title="Edit variant">✏️</button>
            <button type="button" class="table-action-btn btn-duplicate" data-action="duplicate" data-index="${index}" title="Duplicate variant">📋</button>
            <button type="button" class="table-action-btn btn-delete" data-action="delete" data-index="${index}" title="Delete variant">🗑️</button>
          </div>
        </td>
      `;

      variantTableBody.appendChild(tr);
    });

    variantsInput.value = JSON.stringify(variants);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function startEditingVariant(index) {
    if (index < 0 || index >= variants.length) return;
    editingIndex = index;
    const target = variants[index];

    if (variantColor) variantColor.value = target.color;
    if (variantScale) variantScale.value = target.scale;
    if (variantStock) variantStock.value = target.stock;
    updateColorDot();
    setError("variantError", "");

    if (variantEditorCard) variantEditorCard.classList.add("is-editing");
    if (variantEditorTitle) variantEditorTitle.textContent = `Edit Variant #${index + 1}`;
    if (editingIndicator) editingIndicator.style.display = "inline-flex";
    if (variantSubmitIcon) variantSubmitIcon.textContent = "✓";
    if (variantSubmitText) variantSubmitText.textContent = "Update Variant";
    if (cancelEditVariantBtn) cancelEditVariantBtn.style.display = "inline-flex";

    renderVariants();

    // Smooth scroll into view
    variantEditorCard?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (variantStock) variantStock.focus();
  }

  function cancelEditingVariant() {
    editingIndex = -1;
    if (variantColor) variantColor.value = "";
    if (variantScale) variantScale.value = "";
    if (variantStock) variantStock.value = "0";
    updateColorDot();
    setError("variantError", "");

    if (variantEditorCard) variantEditorCard.classList.remove("is-editing");
    if (variantEditorTitle) variantEditorTitle.textContent = "Add New Variant";
    if (editingIndicator) editingIndicator.style.display = "none";
    if (variantSubmitIcon) variantSubmitIcon.textContent = "➕";
    if (variantSubmitText) variantSubmitText.textContent = "Add Variant";
    if (cancelEditVariantBtn) cancelEditVariantBtn.style.display = "none";

    renderVariants();
  }

  function saveOrAddVariant() {
    const color = variantColor?.value.trim() || "";
    const scale = variantScale?.value || "";
    const stockVal = variantStock?.value;

    if (!color) {
      setError("variantError", "Please specify a variant color name");
      variantColor?.focus();
      return;
    }
    if (!scale) {
      setError("variantError", "Please select a scale ratio");
      variantScale?.focus();
      return;
    }
    if (stockVal === "" || Number(stockVal) < 0 || isNaN(Number(stockVal))) {
      setError("variantError", "Please enter a valid non-negative stock quantity");
      variantStock?.focus();
      return;
    }

    const stock = Math.floor(Number(stockVal));

    // Check for duplicate color and scale combination (excluding the item currently being edited)
    const duplicate = variants.some((item, idx) => {
      if (editingIndex >= 0 && idx === editingIndex) return false;
      return item.color.toLowerCase() === color.toLowerCase() && item.scale === scale;
    });

    if (duplicate) {
      setError("variantError", `A variant with color "${color}" and scale "${scale}" already exists`);
      return;
    }

    if (editingIndex >= 0) {
      variants[editingIndex] = { color, scale, stock };
      showToast(`Updated variant #${editingIndex + 1} (${color} · ${scale})`);
      cancelEditingVariant();
    } else {
      variants.push({ color, scale, stock });
      showToast(`Added variant (${color} · ${scale})`);
      if (variantColor) variantColor.value = "";
      if (variantScale) variantScale.value = "";
      if (variantStock) variantStock.value = "0";
      updateColorDot();
      setError("variantError", "");
      renderVariants();
    }
  }

  if (addVariantBtn) {
    addVariantBtn.addEventListener("click", saveOrAddVariant);
  }

  if (cancelEditVariantBtn) {
    cancelEditVariantBtn.addEventListener("click", cancelEditingVariant);
  }

  if (variantStock) {
    variantStock.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        saveOrAddVariant();
      }
    });
  }

  // Delegated events for variant table actions
  if (variantTableBody) {
    variantTableBody.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const index = parseInt(btn.dataset.index, 10);
      if (isNaN(index) || index < 0 || index >= variants.length) return;

      if (action === "edit") {
        startEditingVariant(index);
      } else if (action === "duplicate") {
        const item = variants[index];
        variants.push({ color: item.color, scale: item.scale, stock: item.stock });
        showToast(`Duplicated ${item.color} (${item.scale})`);
        renderVariants();
      } else if (action === "delete") {
        const removed = variants.splice(index, 1)[0];
        if (editingIndex === index) {
          cancelEditingVariant();
        } else if (editingIndex > index) {
          editingIndex--;
        }
        showToast(`Removed variant ${removed?.color || ""}`);
        renderVariants();
      } else if (action === "inc") {
        variants[index].stock = (Number(variants[index].stock) || 0) + 1;
        renderVariants();
      } else if (action === "dec") {
        const current = Number(variants[index].stock) || 0;
        variants[index].stock = Math.max(0, current - 1);
        renderVariants();
      }
    });
  }

  // Initial render
  updateColorDot();
  renderVariants();

  // Image inputs change listeners
  imageInputs.forEach((input, index) => {
    if (!input) return;
    input.addEventListener("change", () => {
      const file = input.files[0];
      if (!file) return;
      if (previews[index]) {
        previews[index].src = URL.createObjectURL(file);
        previews[index].style.display = "block";
      }
    });
  });

  // Cropper logic
  const cropModal = document.getElementById("cropModal");
  const cropImage = document.getElementById("cropImage");
  let cropper;
  let cropIndex;

  function closeCropModal() {
    if (!cropModal) return;
    cropModal.classList.remove("active");
    cropper?.destroy();
    cropper = null;
    if (cropImage) cropImage.src = "";
  }

  document.querySelectorAll(".crop-image-btn").forEach((button) => {
    button.addEventListener("click", () => {
      cropIndex = Number(button.dataset.index);
      const file = imageInputs[cropIndex]?.files[0];
      if (!file) return showToast("Choose an image before cropping it");
      if (!cropImage || !cropModal) return;
      cropImage.src = URL.createObjectURL(file);
      cropModal.classList.add("active");
      cropImage.onload = () => {
        cropper?.destroy();
        cropper = new Cropper(cropImage, { viewMode: 1, autoCropArea: 1 });
      };
    });
  });

  document.getElementById("zoomInBtn")?.addEventListener("click", () => cropper?.zoom(0.1));
  document.getElementById("zoomOutBtn")?.addEventListener("click", () => cropper?.zoom(-0.1));
  document.getElementById("rotateLeftBtn")?.addEventListener("click", () => cropper?.rotate(-90));
  document.getElementById("rotateRightBtn")?.addEventListener("click", () => cropper?.rotate(90));
  document.getElementById("resetCropBtn")?.addEventListener("click", () => cropper?.reset());
  document.getElementById("closeCropModal")?.addEventListener("click", closeCropModal);
  document.getElementById("cancelCropBtn")?.addEventListener("click", closeCropModal);
  document.getElementById("applyCropBtn")?.addEventListener("click", () => {
    if (!cropper) return;
    cropper.getCroppedCanvas({ width: 800, height: 800 }).toBlob((blob) => {
      if (!blob) return showToast("Unable to crop image");
      const file = new File([blob], "product-image.jpg", { type: "image/jpeg" });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      if (imageInputs[cropIndex]) {
        imageInputs[cropIndex].files = transfer.files;
      }
      if (previews[cropIndex]) {
        previews[cropIndex].src = URL.createObjectURL(file);
        previews[cropIndex].style.display = "block";
      }
      closeCropModal();
    }, "image/jpeg", 0.9);
  });

  document.getElementById("menuBtn")?.addEventListener("click", () => {
    document.getElementById("sidebar")?.classList.toggle("open");
  });

  // Form submission handler
  if (form) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      clearErrors();
      const data = new FormData(form);
      let valid = true;

      const requiredFields = [
        ["productName", "nameError", "Name is required"],
        ["productDescription", "descriptionError", "Description is required"],
        ["productCategory", "categoryError", "Category is required"],
        ["productPrice", "priceError", "Price is required"],
        ["productMotorType", "motorError", "Motor type is required"],
        ["productChassisMaterial", "chassisError", "Chassis material is required"],
      ];

      requiredFields.forEach(([field, error, message]) => {
        if (!String(data.get(field) || "").trim()) {
          setError(error, message);
          valid = false;
        }
      });

      if (!variants.length) {
        setError("variantError", "Add at least one variant");
        valid = false;
        variantEditorCard?.scrollIntoView({ behavior: "smooth", block: "center" });
      }

      const selectedImages = imageInputs.filter((input) => input?.files?.length).length;
      if (!isEditing && selectedImages < 3) {
        setError("imageError", "Please choose at least three images");
        valid = false;
      }
      if (Number(data.get("productPrice")) < 0) {
        setError("priceError", "Please add non-negative price value");
        valid = false;
      }
      if (!valid) return;

      const saveButton = document.getElementById("saveProductBtn");
      if (saveButton) {
        saveButton.disabled = true;
        saveButton.textContent = "Saving...";
      }

      // try {
      //   const response = await fetch(
      //     isEditing ? `/admin/product/edit/${productId}` : "/admin/product/add",
      //     { method: isEditing ? "PUT" : "POST", body: data },
      //   );
      //   const result = await response.json();
      //   if (!response.ok || !result.success) throw new Error(result.message || "Unable to save product");
      //   window.location.href = "/admin/product";
      // } catch (error) {
      //   showToast(error.message);
      // } finally {
      //   if (saveButton) {
      //     saveButton.disabled = false;
      //     saveButton.textContent = isEditing ? "Update Product" : "Save Product";
      //   }
      // }
try {
    const response = await fetch(
        isEditing ? `/admin/product/edit/${productId}` : "/admin/product/add",
        {
            method: isEditing ? "PUT" : "POST",
            body: data
        }
    );

    const result = await response.json();

    // Backend validation failed
    if (!response.ok || !result.success) {

        // Product name validation
        if (result.message === "Product name should be less than 42 characters" ||
            result.message === "Product name should be more than 4 characters" || 
            result.message === "Please enter a valid price") {
            setError("nameError", result.message);

            // Focus the product name input
            document.getElementById("categoryName")?.focus();

            return;
        }

        // Other backend validation errors
        showToast(result.message || "Unable to save product");
        return;
    }

    // Success
    window.location.href = "/admin/product";

} catch (error) {
    showToast(error.message);

} finally {
    if (saveButton) {
        saveButton.disabled = false;
        saveButton.textContent = isEditing
            ? "Update Product"
            : "Save Product";
    }
}

    });
  }
});
