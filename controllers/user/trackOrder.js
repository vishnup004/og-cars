import { orderModel } from "../../models/order.js";
import {
    cancelItemTrackOrderService,
    updateOrderStatusCanceled,
    cancelAllitemsService
} from "../../services/user/trackOrder.js";
import { walletModel } from "../../models/wallet.js";
import { walletTransactionModel } from "../../models/walletTransaction.js";

export const getTrackOrderPage = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const orderId = req.params.orderId;
        const order = await orderModel.findOne({ userId, orderId });

        if (!order) {
            return res.redirect("/user/order");
        }

        const subtotal = order.items.reduce((total, item) => {
            return total + Number(item.price || 0) * Number(item.quantity || 0);
        }, 0);

        return res.render("user/trackOrder", {
            order,
            subtotal,
            totalAmount: order.totalAmount,
            paymentMethod: order.paymentMethod,
            address: order.shippingAddress,
            orderId: order.orderId
        });
    } catch (error) {
        console.error("getTrackOrderPage error:", error);
        return res.redirect("/user/order");
    }
};

export const cancelItemTrackOrder = async (req, res) => {
    try {
        const cancelId = req.params.id;
        const qty = Number(req.body.quantity);
        const reason = typeof req.body.reason === "string" ? req.body.reason.trim() : "";
        const userId = req.session.user.id;

        if (!reason) {
            return res.status(400).json({ success: false, message: "Cancellation reason is required." });
        }

        let order = await orderModel.findOne({ userId, "items._id": cancelId });
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found." });
        }

        if (["DELIVERED", "CANCELLED", "FAILED"].includes(order.orderStatus) || order.paymentStatus === "FAILED") {
            return res.status(409).json({
                success: false,
                message: `Cannot cancel items on a ${order.paymentStatus === "FAILED" ? "failed" : order.orderStatus.toLowerCase()} order.`
            });
        }

        const item = order.items.find((entry) => entry._id.toString() === cancelId);
        if (!item) {
            return res.status(404).json({ success: false, message: "Item not found in order." });
        }

        if (!Number.isInteger(qty) || qty < 1 || qty > Number(item.quantity)) {
            return res.status(400).json({ success: false, message: "Invalid cancellation quantity." });
        }

        const orderId = order.orderId;
        const { canceledPrice } = await cancelItemTrackOrderService(qty, cancelId, orderId, item, reason);

        order = await orderModel.findOne({ userId, orderId });
        const totalAmout = order ? order.totalAmount : 0;
        const paymentMethod = order ? order.paymentMethod : "cod";
        const allGone = !order || order.items.length === 0 || order.items.every((i) => i.quantity <= 0);

        if (allGone) {
            await updateOrderStatusCanceled(orderId);
        }

        if ((paymentMethod === "razorpay" || paymentMethod === "wallet") && canceledPrice > 0) {
            const result = await walletModel.findOneAndUpdate(
                { userId },
                { $inc: { balance: canceledPrice }, $setOnInsert: { status: "ACTIVE" } },
                { returnDocument: "after", upsert: true }
            );

            if (result) {
                await walletTransactionModel.create({
                    userId,
                    orderId: order.orderId,
                    walletId: result._id,
                    transactionId: `CANCEL-${order.orderId}-${Date.now()}`,
                    description: `Refund for cancelled item in order ${order.orderId}`,
                    type: "CREDIT",
                    amount: canceledPrice,
                    status: "SUCCESS"
                });
            }
        }

        req.flash("success", "Your cancel request is confirmed.");

        return res.json({
            success: true,
            message: "Item cancelled successfully.",
            redirectUrl: `/user/orderCancel?orderId=${encodeURIComponent(orderId)}&totalAmount=${encodeURIComponent(totalAmout)}&paymentMethod=${encodeURIComponent(paymentMethod)}`,
            orderFullyCancelled: allGone
        });
    } catch (error) {
        console.error("cancelItemTrackOrder error:", error);
        return res.status(500).json({ success: false, message: "Unable to cancel item." });
    }
};

export const cancelAllItems = async (req, res) => {
    try {
        const orderId = req.params.orderId;
        const userId = req.session.user.id;
        const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "Order cancelled by customer";

        const result = await cancelAllitemsService(orderId, userId, reason);
        if (!result) {
            return res.status(409).json({
                success: false,
                message: "Order not found or cannot be cancelled."
            });
        }

        const order = await orderModel.findOne({ userId, orderId });
        const totalAmount = order?.totalAmount ?? 0;
        const paymentMethod = order?.paymentMethod ?? "cod";

        return res.json({
            success: true,
            message: "Order Cancelled",
            redirectUrl: `/user/orderCancel?orderId=${encodeURIComponent(orderId)}&totalAmount=${encodeURIComponent(totalAmount)}&paymentMethod=${encodeURIComponent(paymentMethod)}`
        });
    } catch (error) {
        console.error("cancelAllItems error:", error);
        return res.status(500).json({ success: false, message: "Unable to cancel order." });
    }
};
