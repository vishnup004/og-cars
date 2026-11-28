import { orderModel } from "../../models/order.js"


export const getSalesReportPage = async (req, res) => {
    const [revenueResult, totalOrders] = await Promise.all([
        orderModel.aggregate([
            {
                $match: {
                    orderStatus: { $nin: ["PENDING", "CANCELLED"] },
                    paymentStatus: { $nin: ["FAILED", "REFUNDED"] },
                    "returnRequest.status": { $ne: "REFUNDED" }
                }
            },
            { $group: { _id: null, totalRevenue: { $sum: "$totalAmount" } } }
        ]),
        orderModel.countDocuments({
            orderStatus: { $nin: ["PENDING", "CANCELLED"] },
            paymentStatus: { $nin: ["FAILED", "REFUNDED"] },
            "returnRequest.status": { $ne: "REFUNDED" }
        })
    ]);

    return res.render("admin/salesReport", {
        totalRevenue: revenueResult[0]?.totalRevenue || 0,
        totalOrders
    })
}

export const getSalesReportData = async (req, res) => {
    try {
        const from = req.query.from ? new Date(req.query.from) : new Date(2020, 0, 1);
        const to = req.query.to ? new Date(req.query.to) : new Date();

        if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
            return res.status(400).json({
                success: false,
                message: "Invalid sales report date range."
            });
        }

        const orders = await orderModel.find({
            createdAt: { $gte: from, $lte: to }
        })
            .select("orderId orderStatus paymentMethod paymentStatus totalAmount items shippingAddress.name userId createdAt updatedAt")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            success: true,
            orders
        });
    } catch (error) {
        console.error("Unable to load sales report data:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to load sales report data."
        });
    }
};
