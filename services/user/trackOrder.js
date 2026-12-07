import mongoose from "mongoose";
import { orderModel } from "../../models/order.js";
import { walletModel } from "../../models/wallet.js";
import { walletTransactionSuccessService } from "./walletService.js";
import { productModel } from "../../models/product.js";
import { couponModal } from "../../models/coupon.js";

const roundCurrency = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

export const cancelItemTrackOrderService = async (quantity, cancelId, orderId, item, reason) => {
    const order = await orderModel.findOne({ orderId });
    const grossCanceled = Number(item.price) * Number(quantity);
    let canceledPrice = grossCanceled;

    if (order?.coupon) {
        const usedCoupon = await couponModal.findOne({ couponCode: order.coupon }).lean();
        if (usedCoupon) {
            const orderSubtotal = (order.items || []).reduce(
                (sum, line) => sum + Number(line.price || 0) * Number(line.quantity || 0),
                0
            );
            if (usedCoupon.discountType === "percentage") {
                const pct = Math.min(Number(usedCoupon.discountValue) || 0, 100);
                canceledPrice = grossCanceled * (1 - pct / 100);
            } else if (usedCoupon.discountType === "fixed" && orderSubtotal > 0) {
                const fixedShare = (Math.min(Number(usedCoupon.discountValue) || 0, orderSubtotal) * grossCanceled) / orderSubtotal;
                canceledPrice = grossCanceled - fixedShare;
            }
        }
    }

    canceledPrice = roundCurrency(Math.max(0, Math.min(canceledPrice, Number(order?.totalAmount ?? canceledPrice))));

    const result = await orderModel.updateOne(
        {
            orderId,
            "items._id": new mongoose.Types.ObjectId(cancelId)
        },
        {
            $inc: {
                "items.$.quantity": -quantity,
                totalAmount: -canceledPrice
            },
            $push: {
                cancelItems: {
                    productId: item.productId,
                    quantity,
                    reason
                }
            }
        }
    );

    await productModel.updateOne(
        {
            _id: item.productId,
            variant: {
                $elemMatch: {
                    color: item.color,
                    scale: item.scale
                }
            }
        },
        {
            $inc: { "variant.$.stock": quantity }
        }
    );

    return { result, canceledPrice };
};

export const updateOrderStatusCanceled = async (orderId) => {
    await orderModel.updateOne(
        { orderId },
        { $set: { orderStatus: "CANCELLED" } }
    );
};

export const cancelAllitemsService = async (orderId, userId, reason = "Order cancelled") => {
    const order = await orderModel.findOneAndUpdate(
        {
            userId,
            orderId,
            orderStatus: { $nin: ["CANCELLED", "DELIVERED", "FAILED"] },
            paymentStatus: { $ne: "FAILED" }
        },
        {
            $set: { orderStatus: "CANCELLED" }
        },
        { returnDocument: "before" }
    );

    if (!order) {
        return null;
    }

    const activeItems = (order.items || []).filter((item) => Number(item.quantity) > 0);
    if (activeItems.length > 0) {
        await orderModel.updateOne(
            { _id: order._id },
            {
                $push: {
                    cancelItems: {
                        $each: activeItems.map((item) => ({
                            productId: item.productId,
                            quantity: item.quantity,
                            reason: reason || "Order cancelled"
                        }))
                    }
                }
            }
        );
    }

    if ((order.paymentMethod === "wallet" || order.paymentMethod === "razorpay") && Number(order.totalAmount) > 0) {
        await walletModel.updateOne(
            { userId },
            {
                $inc: { balance: Number(order.totalAmount) },
                $setOnInsert: { status: "ACTIVE" }
            },
            { upsert: true }
        );

        await walletTransactionSuccessService(
            userId,
            Number(order.totalAmount),
            orderId,
            `Refund for cancelled order ${orderId}`,
            "CREDIT"
        );
    }

    for (const product of activeItems) {
        await productModel.updateOne(
            {
                _id: product.productId,
                variant: {
                    $elemMatch: {
                        color: product.color,
                        scale: product.scale
                    }
                }
            },
            {
                $inc: { "variant.$.stock": product.quantity }
            }
        );
    }

    return order;
};
