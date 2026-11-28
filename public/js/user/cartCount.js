(() => {
  const badges = [...document.querySelectorAll(".navbar .cart-dot")];
  const wishlistBadges = [...document.querySelectorAll(".navbar .wishlist-dot")];
  if (!badges.length && !wishlistBadges.length) return;

  const formatCount = (value) => {
    const count = Math.max(0, Number(value) || 0);
    return { count, label: count > 99 ? "99+" : String(count) };
  };

  const setCount = (value) => {
    const { count, label } = formatCount(value);
    badges.forEach((badge) => {
      badge.textContent = label;
      badge.hidden = false;
      badge.style.display = "inline-flex";
      badge.setAttribute("aria-hidden", "true");
    });
    document.querySelectorAll('.navbar a[aria-label="Cart"]').forEach((link) => {
      link.setAttribute("aria-label", `Cart, ${count} item${count === 1 ? "" : "s"}`);
    });
  };

  const setWishlistCount = (value) => {
    const { count, label } = formatCount(value);
    wishlistBadges.forEach((badge) => {
      badge.textContent = label;
      badge.hidden = false;
      badge.style.display = "inline-flex";
      badge.setAttribute("aria-hidden", "true");
    });
    document.querySelectorAll('.navbar a[aria-label="Wishlist"]').forEach((link) => {
      link.setAttribute("aria-label", `Wishlist, ${count} item${count === 1 ? "" : "s"}`);
    });
  };

  const refresh = async () => {
    try {
      const response = await fetch("/cart", {
        headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
        credentials: "same-origin",
      });
      if (!response.ok) return;
      const data = await response.json();
      const count = (Array.isArray(data.items) ? data.items : []).reduce(
        (total, item) => total + Math.max(0, Number(item.quantity) || 0),
        0,
      );
      setCount(count);
    } catch {
      // Keep the visible zero until cart data can be retrieved.
    }
  };

  const refreshWishlist = async () => {
    if (!wishlistBadges.length) return;
    try {
      const response = await fetch("/wishlist/count", {
        headers: { Accept: "application/json", "X-Requested-With": "XMLHttpRequest" },
        credentials: "same-origin",
      });
      if (!response.ok) return;
      const data = await response.json();
      setWishlistCount(data.count);
    } catch (error) {
      console.warn("Could not refresh wishlist count:", error.message);
    }
  };

  if (badges.length) {
    setCount(0);
    refresh();
  }
  if (wishlistBadges.length) {
    setWishlistCount(0);
    refreshWishlist();
  }
  window.addEventListener("cart:updated", (event) => {
    if (Number.isFinite(Number(event.detail?.count))) setCount(event.detail.count);
    else refresh();
  });
  window.addEventListener("wishlist:updated", (event) => {
    if (Number.isFinite(Number(event.detail?.count))) setWishlistCount(event.detail.count);
    else refreshWishlist();
  });
  window.addEventListener("pageshow", () => {
    refresh();
    refreshWishlist();
  });
})();
