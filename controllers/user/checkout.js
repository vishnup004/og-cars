import { getAddressesWithDefault } from "../../services/user/addressService.js";
import { cartModel } from "../../models/cars.js";
import { productModel } from "../../models/product.js";
import { couponModal } from "../../models/coupon.js";
import { walletModel } from "../../models/wallet.js";

export const getCheckoutPage = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const cart = await cartModel.findOne({ userId });
        if (!cart || !cart.items || cart.items.length === 0) {
            return res.redirect("/mainCart");
        }

        const now = new Date();
        const coupons = await couponModal.find({
            status: "active",
            $expr: { $lt: [{ $ifNull: ["$couponUsedCount", 0] }, "$usageLimit"] },
            couponType: "general",
            startDate: { $lte: now },
            $or: [{ endDate: null }, { endDate: { $gte: now } }]
        });

        const addresses = await getAddressesWithDefault(userId);

        let subtotal = 0;
        for (const item of cart.items) {
            const product = await productModel.findById(item.productId).lean();
            const unitPrice = product
                ? product.offerStatus === "active" &&
                  product.discountPrice != null &&
                  Number.isFinite(Number(product.discountPrice)) &&
                  Number(product.discountPrice) < Number(product.price)
                    ? Number(product.discountPrice)
                    : Number(product.price)
                : Number(item.price);
            subtotal += unitPrice * Number(item.quantity);
        }

        const eligibleCoupon = coupons.filter((coupon) => {
            if (coupon.discountType === "fixed" || coupon.discountType === "percentage") {
                return coupon.minOrderLimit <= subtotal && coupon.maxOrderLimit >= subtotal;
            }
            return false;
        });

        const refercoupon = await couponModal.findOne({
            newUser: userId,
            couponType: "referal",
            couponUsedCount: 0,
            isSingleUse: false,
            status: "active"
        });

        if (refercoupon) {
            eligibleCoupon.push(refercoupon);
        }

        const tax = 10;
        const totalAmount = subtotal + tax;

        let wallet = await walletModel.findOne({ userId });
        if (!wallet) {
            wallet = await walletModel.create({ userId, balance: 0, status: "ACTIVE" });
        }
        const walletBalance = wallet ? wallet.balance : 0;

        return res.render("user/checkout", {
            product: cart,
            addresses,
            totalAmount,
            eligibleCoupon,
            walletBalance
        });
    } catch (error) {
        console.error("getCheckoutPage error:", error);
        return res.redirect("/mainCart");
    }
};
