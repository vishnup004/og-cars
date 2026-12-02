export const calculateOfferPrice = (price, offer) => {

    if (!offer) {
        return {
            discountAmount: 0,
            discountPrice: price
        };
    }

    let discountAmount = 0;

    if (offer.discountType === "percentage") {
        discountAmount = price * offer.discountValue / 100;

    } else if (offer.discountType === "fixed") {
        discountAmount = offer.discountValue;
    }

    // Prevent negative prices
    discountAmount = Math.min(discountAmount, price);

    return {
        discountAmount,
        discountPrice: price - discountAmount
    };
};