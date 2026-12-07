import {orderModel} from "../../models/order.js";
import {userModel} from "../../models/user.js";
import {productModel} from "../../models/product.js";


export const adminHome = async (req, res) => {
    const totalUser = await userModel.countDocuments() || 0;

    const orders = await orderModel.find({orderStatus : "DELIVERED"});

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

    const pendingOrders = await orderModel.countDocuments({orderStatus : "PENDING"}) || 0;

    const products = await productModel.find();
    const lowStockProducts = products
        .map(product => {
            const productStock = (product.variant || []).reduce(
                (total, variant) => total + (Number(variant.stock) || 0),
                0
            );

            return {
                productName: product.productName,
                category: product.category,
                stock: productStock,
                image: product.images?.[0]
            };
        })
        .filter(product => product.stock <= 5);
    const stock = products.reduce(
        (total, product) => total + (product.variant || []).reduce(
            (productTotal, variant) => productTotal + (Number(variant.stock) || 0),
            0
        ),
        0
    );

    const lastOrders = await orderModel.find().sort({createdAt : -1}).limit(5);

    console.log("last orders :", lastOrders)

    return res.render("admin/adminHome", {
        totalUser,
        totalRevenue : revenueResult[0]?.totalRevenue || 0,
        pendingOrders,
        lowStockProducts,
        lastOrders,
        stock,
        totalOrders
    })
}


const escapeCsvValue = (value) => {
    let text = String(value ?? "");
    if (/^[\t\r ]*[=+\-@]/.test(text)) {
        text = `'${text}`;
    }

    return `"${text.replace(/"/g, '""')}"`;
};

export const salesReportController = async (req, res) => {
    try {
        const orders = await orderModel.find({
            orderStatus: { $nin: ["PENDING", "CANCELLED", "FAILED"] },
            paymentStatus: { $ne: "FAILED" }
        }).sort({ createdAt: -1 }).lean();

        let totalSales = 0;
        const rows = [[
            "Order ID",
            "Date",
            "Customer",
            "Payment Method",
            "Order Status",
            "Payment Status",
            "Total Amount (INR)"
        ]];

        for (const order of orders) {
            const amount = Number(order.totalAmount);
            const orderAmount = Number.isFinite(amount) ? amount : 0;
            const createdAt = order.createdAt ? new Date(order.createdAt) : null;
            const orderDate = createdAt && !Number.isNaN(createdAt.getTime())
                ? createdAt.toISOString()
                : "";

            totalSales += orderAmount;
            rows.push([
                order.orderId,
                orderDate,
                order.shippingAddress?.name,
                order.paymentMethod,
                order.orderStatus,
                order.paymentStatus,
                orderAmount
            ]);
        }

        rows.push(["TOTAL SALES", "", "", "", "", "", totalSales]);
        const csv = `\uFEFF${rows.map((row) => row.map(escapeCsvValue).join(",")).join("\r\n")}`;
        const filename = `sales-report-${new Date().toISOString().slice(0, 10)}.csv`;

        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
        res.setHeader("Cache-Control", "no-store");
        return res.status(200).send(csv);
    } catch (error) {
        console.error("Unable to generate sales report:", error);
        return res.status(500).send("Unable to generate sales report.");
    }
};