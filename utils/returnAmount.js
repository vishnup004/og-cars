function roundToCurrency(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function calculateReturnAmounts(order, coupon) {
    const orderItems = Array.isArray(order?.items) ? order.items : [];

    const request = order?.returnRequest || {};
    
    const requestedItems = Array.isArray(request.items) && request.items.length
        ? request.items
        : request.scope === "ORDER"
            ? orderItems.map((item) => ({
                orderItemId: item._id,
                quantity: item.quantity,
                itemAmount: item.price
            }))
            : [];
    const orderSubtotal = orderItems.reduce((total, item) => {
        const price = Number(item.price);
        const quantity = Number(item.quantity);
        return Number.isFinite(price) && Number.isFinite(quantity) && quantity > 0
            ? total + price * quantity
            : total;
    }, 0);
    const discountValue = Number(coupon?.discountValue);
    const hasCoupon = Number.isFinite(discountValue) && discountValue > 0;
    const fixedDiscount = hasCoupon && coupon.discountType === "fixed"
        ? Math.min(discountValue, orderSubtotal)
        : 0;
    const percentageDiscount = hasCoupon && coupon.discountType === "percentage"
        ? Math.min(discountValue, 100)
        : 0;

    const items = requestedItems.map((item) => {
        const orderItemId = String(item.orderItemId || "");
        const orderItem = orderItems.find((line) =>
            orderItemId && String(line._id || line.id || "") === orderItemId
        );
        const unitAmount = Number(item.itemAmount ?? orderItem?.price);
        const quantity = Number(item.quantity);
        const grossAmount = Number.isFinite(unitAmount) && Number.isFinite(quantity) && quantity > 0
            ? unitAmount * quantity
            : 0;
        const discountAmount = percentageDiscount
            ? grossAmount * percentageDiscount / 100
            : orderSubtotal > 0
                ? fixedDiscount * grossAmount / orderSubtotal
                : 0;

        return {
            orderItemId,
            amount: roundToCurrency(Math.max(0, grossAmount - discountAmount))
        };
    });

    return {
        items,
        totalAmount: roundToCurrency(items.reduce((total, item) => total + item.amount, 0))
    };
}
