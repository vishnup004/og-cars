import mongoose from "mongoose";
import { orderModel } from "../../models/order.js";
import { userModel } from "../../models/user.js";

const ALLOWED_ORDER_STATUSES = ["PENDING", "PROCESSING", "SHIPPED", "DELIVERED", "CANCELLED"];

export const getOrdersList = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = 5;
        const skip = (page - 1) * limit;

        const [totalOrders, pendingOrders, cancelledOrders, revenueResult, orders] = await Promise.all([
            orderModel.countDocuments({ orderStatus: { $ne: "PENDING" } }),
            orderModel.countDocuments({ orderStatus: "PENDING" }),
            orderModel.countDocuments({ orderStatus: "CANCELLED" }),
            orderModel.aggregate([
                {
                    $match: {
                        orderStatus: { $nin: ["PENDING", "CANCELLED"] },
                        paymentStatus: { $nin: ["FAILED", "REFUNDED"] }
                    }
                },
                { $group: { _id: null, total: { $sum: "$totalAmount" } } }
            ]),
            orderModel.find({ orderStatus: { $ne: "PENDING" } }).sort({ createdAt: -1 }).skip(skip).limit(limit)
        ]);

        const totalPages = Math.max(1, Math.ceil(totalOrders / limit));

        return res.status(200).json({
            success: true,
            orders,
            summary: {
                totalOrders,
                pendingOrders,
                totalRevenue: revenueResult[0]?.total || 0,
                cancelledOrders
            },
            pagination: {
                currentPage: page,
                totalPages,
                totalOrders,
                limit
            }
        });
    } catch (error) {
        console.error("getOrdersList error:", error);
        return res.status(500).json({ success: false, message: "Unable to load orders" });
    }
};

export const updateOrderStatus = async (req, res) => {
    try {
        const orderId = req.params.id;
        const status = String(req.body.status || "").toUpperCase();

        if (!ALLOWED_ORDER_STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order status."
            });
        }

        const updateResult = await orderModel.updateOne(
            { orderId },
            { $set: { orderStatus: status } }
        );

        if (updateResult.matchedCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Order not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Order status updated."
        });
    } catch (error) {
        console.error("updateOrderStatus error:", error);
        return res.status(500).json({ success: false, message: "Unable to update order status." });
    }
};

export const getOrderViewPage = async (req, res) => {
    try {
        const orderId = req.params.id;
        const order = await orderModel.findOne({ orderId });

        if (!order) {
            return res.redirect("/admin/orders");
        }

        const user = mongoose.isValidObjectId(order.userId)
            ? await userModel.findById(order.userId)
            : null;

        return res.render("admin/singleOrd", {
            order,
            customerEmail: user?.email || "N/A"
        });
    } catch (error) {
        console.error("getOrderViewPage error:", error);
        return res.redirect("/admin/orders");
    }
};
