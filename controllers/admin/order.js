import mongoose from "mongoose";
import { orderModel } from "../../models/order.js"
import {userModel} from "../../models/user.js";

export const getOrdersList = async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 5;
    const skip = (page - 1) * limit;

    const [totalOrders, pendingOrders, cancelledOrders, revenueResult, orders] =
        await Promise.all([
            orderModel.countDocuments(),
            orderModel.countDocuments({ orderStatus: "PENDING" }),
            orderModel.countDocuments({ orderStatus: "CANCELLED" }),
            orderModel.aggregate([
                { $group: { _id: null, total: { $sum: "$totalAmount" } } }
            ]),
            orderModel.find({orderStatus : {$ne : "PENDING"}}).sort({ createdAt: -1 }).skip(skip).limit(limit)
        ]);

    const totalPages = Math.ceil(totalOrders / limit);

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
}

export const updateOrderStatus = async (req, res) => {
    const orderId = req.params.id;
    const status = String(req.body.status);

    const updateResult = await orderModel.updateOne({orderId : orderId}, 
        {
            $set : {
                orderStatus : status
            }
        }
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
};

export const getOrderViewPage = async (req, res) => {
    const orderId = req.params.id;
    const order = await orderModel.findOne({orderId});

    if(!order) {
        return res.status(500).json({success : false , message : "internal error"})
    };

    console.log("view order result :", order);
    const user = await userModel.findOne({_id : new mongoose.Types.ObjectId(order.userId)})
    return res.render("admin/singleOrd", {
        order,
        customerEmail : user.email
    })
}