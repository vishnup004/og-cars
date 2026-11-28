document.addEventListener("click", (event) => {
    const button = event.target.closest(
        ".download-invoice-btn"
    );

    if (!button) return;

    const orderId = button.dataset.orderId;

    window.location.href =
        `/user/order/invoice/${encodeURIComponent(orderId)}`;
});