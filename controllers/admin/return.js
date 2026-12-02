import mongoose from "mongoose";
import { orderModel } from "../../models/order.js";
import razorpay from "../../config/razorpay.js";
import { walletModel } from "../../models/wallet.js";
import { walletTransactionModel } from "../../models/walletTransaction.js";
import { productModel } from "../../models/product.js";
import { couponModal } from "../../models/coupon.js";
import { calculateReturnAmounts } from "../../utils/returnAmount.js";

export const returnController = async (req,res) => {
    const orders = await orderModel.find({ "returnRequest.status" : {$ne : "NONE"}}).sort({createdAt : -1});

    if(!orders.length){
        console.log("returns empty")
        return res.json({success : false, message : "Empty returns"})
    }

    const couponCodes = [...new Set(orders.map((order) => order.coupon).filter(Boolean))];
    const coupons = couponCodes.length
        ? await couponModal.find({ couponCode: { $in: couponCodes } }).lean()
        : [];
    const couponsByCode = new Map(coupons.map((coupon) => [coupon.couponCode, coupon]));
    const returns = orders.map((order) => {
        const orderData = order.toObject();
        if (orderData.returnRequest) {
            orderData.returnRequest.returnAmount = calculateReturnAmounts(
                orderData,
                couponsByCode.get(orderData.coupon)
            ).totalAmount;
        }
        return orderData;
    });

    return res.json({success : true, message : "Fetched successfully", returns})
};


export const getReturnView = async (req, res) => {
    try {
        const orderId = req.query.orderId;
        const order = await orderModel.findOne({ orderId });
        if (!order) {
            return res.redirect("/admin/returns");
        }

        const usedCoupon = order.coupon
            ? await couponModal.findOne({ couponCode: order.coupon }).lean()
            : null;
        const returnAmounts = calculateReturnAmounts(order, usedCoupon).items;

        return res.render("admin/returnView", {
            order,
            returnAmounts
        });
    } catch (error) {
        console.error("getReturnView error:", error);
        return res.redirect("/admin/returns");
    }
};

export const returnRequestApproveController = async (req, res) => {
    try {
        const returnOrderId = req.params.id;
        if (!mongoose.isValidObjectId(returnOrderId)) {
            return res.status(400).json({
                success: false,
                message: "Return request not found"
            });
        }

        const order = await orderModel.findOneAndUpdate(
            { _id: returnOrderId, "returnRequest.status": "REQUESTED" },
            { $set: { "returnRequest.status": "ACCEPTED" } },
            { returnDocument: "after" }
        );

        if (!order) {
            const exists = await orderModel.exists({ _id: returnOrderId });
            return res.status(exists ? 409 : 404).json({
                success: false,
                message: exists
                    ? "Return request has already been processed."
                    : "Order not found"
            });
        }

        return res.json({
            success: true,
            message: "Return request approved successfully"
        });
    } catch (error) {
        console.error("returnRequestApproveController error:", error);
        return res.status(500).json({ success: false, message: "Unable to approve return request" });
    }
};

export const returnRequestRejectController = async (req, res) => {
    try {
        const rejectOrderId = req.params.id;
        if (!mongoose.isValidObjectId(rejectOrderId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid return request id"
            });
        }

        const order = await orderModel.findOneAndUpdate(
            { _id: rejectOrderId, "returnRequest.status": "REQUESTED" },
            { $set: { "returnRequest.status": "REJECTED" } },
            { returnDocument: "after" }
        );

        if (!order) {
            const exists = await orderModel.exists({ _id: rejectOrderId });
            return res.status(exists ? 409 : 404).json({
                success: false,
                message: exists
                    ? "Only requested returns can be rejected."
                    : "Order not found"
            });
        }

        return res.json({
            success: true,
            message: "Return request rejected"
        });
    } catch (error) {
        console.error("returnRequestRejectController error:", error);
        return res.status(500).json({ success: false, message: "Unable to reject return request" });
    }
};

const transitionReturnStatus = async (req, res, { from, to, message }) => {
    const returnOrderId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(returnOrderId)) {
        return res.status(400).json({
            success: false,
            message: "Invalid order id"
        });
    }

    const update = { "returnRequest.status": to };
    if (to === "REFUNDED") {
        update.paymentStatus = "REFUNDED";
    }

    const order = await orderModel.findOneAndUpdate(
        { _id: returnOrderId, "returnRequest.status": from },
        { $set: update },
        { returnDocument: "after" }
    );

    if (!order) {
        const orderExists = await orderModel.exists({ _id: returnOrderId });
        return res.status(orderExists ? 409 : 404).json({
            success: false,
            message: orderExists
                ? `Return must be ${from.replaceAll("_", " ").toLowerCase()} before this action.`
                : "Order not found"
        });
    }

    return res.json({
        success: true,
        message,
        status: order.returnRequest.status,
        paymentStatus: order.paymentStatus
    });
};

export const markReturnReceivedController = async (req, res) =>
    await transitionReturnStatus(req, res, {
        from: "PICKUP_SCHEDULED",
        to: "RECEIVED",
        message: "Return marked as received"
    });

export const markReturnRefundedController = async (req, res) => {
    try {
        const orderId = req.params.id;
        if (!mongoose.Types.ObjectId.isValid(orderId)) {
            return res.status(400).json({ success: false, message: "Invalid order id" });
        }

        const order = await orderModel.findById(orderId);
        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }
        if (order.returnRequest?.status !== "RECEIVED") {
            return res.status(409).json({
                success: false,
                message: "Return must be received before it can be refunded."
            });
        }

        const usedCoupon = order.coupon
            ? await couponModal.findOne({ couponCode: order.coupon }).lean()
            : null;
        const returnItemsPrice = calculateReturnAmounts(order, usedCoupon).totalAmount;

        const wallet = await walletModel.findOneAndUpdate(
            { userId: order.userId },
            { $inc: { balance: returnItemsPrice }, $setOnInsert: { status: "ACTIVE" } },
            { upsert: true, returnDocument: "after" }
        );

        await walletTransactionModel.create({
            userId: order.userId,
            walletId: wallet._id,
            orderId: order.orderId,
            transactionId: `RETURN-REFUND-${order.orderId}-${Date.now()}`,
            description: `Refund for return of order ${order.orderId}`,
            type: "CREDIT",
            amount: returnItemsPrice,
            status: "SUCCESS"
        });

        for (const item of order.returnRequest.items || []) {
            const orderItem = order.items.find(
                (orderLine) => String(orderLine._id) === String(item.orderItemId)
            );
            const quantity = Number(item.quantity);

            if (!orderItem || !Number.isInteger(quantity) || quantity < 1) {
                throw new Error("Returned order item or quantity is invalid.");
            }

            const updatedProduct = await productModel.findOneAndUpdate(
                {
                    _id: orderItem.productId,
                    variant: {
                        $elemMatch: {
                            color: orderItem.color,
                            scale: orderItem.scale
                        }
                    }
                },
                { $inc: { "variant.$.stock": quantity } }
            );

            if (!updatedProduct) {
                throw new Error(`Product variant not found for ${orderItem.productName}.`);
            }
        }

        const updatedOrder = await orderModel.findByIdAndUpdate(
            orderId,
            {
                $set: {
                    "returnRequest.status": "REFUNDED",
                    "paymentStatus": "REFUNDED"
                }
            },
            { new: true }
        );

        return res.json({
            success: true,
            message: "Refund processed successfully.",
            status: updatedOrder?.returnRequest?.status || "REFUNDED",
            paymentStatus: updatedOrder?.paymentStatus || "REFUNDED"
        });
    } catch (error) {
        console.error("Return refund failed:", error);
        return res.status(500).json({
            success: false,
            message: error?.error?.description || error?.message || "Unable to process refund."
        });
    }
};

const getPickupScheduleData = (order) => {
    const pickup = order.returnRequest || {};

    console.log("pickup :", pickup)
    if (!pickup.pickupDate){ 

        console.log("pickup data ;", pickup.pickupDate)
        return null
    };

    return {
        status: pickup.status,
        pickupDate: pickup.pickupDate,
        pickupTimeSlot: pickup.pickupTimeSlot || "",
        courierPartner: pickup.courierPartner || "",
        trackingNumber: pickup.trackingNumber || "Not assigned",
        pickupAddress: pickup.pickupAddress || "",
        pickupNotes: pickup.pickupNotes || "",
        contactPhone: pickup.contactPhone || "",
        scheduledAt: order.updatedAt || null
    };
};

export const pickupSchedulingController = async (req, res) => {
    const orderId = req.params.id;
    const {pickupDate, pickupTimeSlot, courierPartner, pickupAddress, contactPhone, pickupNotes} = req.body;

    if(!orderId){
        return res.json({
            success : false,
            message : "Order id not found"
        })
    };

    const order = await orderModel.findOne({orderId : orderId});

    if(!order){
        return res.json({
            success : false,
            message : "Order not found"
        })
    };

    if (!["ACCEPTED", "PICKUP_SCHEDULED"].includes(order.returnRequest?.status)) {
        return res.status(409).json({
            success: false,
            message: "Approve this return before scheduling a pickup."
        });
    }

    if(!pickupDate || !pickupTimeSlot || !courierPartner || !pickupAddress || !contactPhone ){
        return res.json({success : false, message : "Some pickup data are missing..."})
    }

    // order.returnRequest.pickupDate = pickupDate;
    // order.returnRequest.courierPartner = courierPartner;
    // order.returnRequest.pickupAddress = pickupAddress;
    // order.returnRequest.contactPhone = contactPhone;
    // order.returnRequest.pickupTimeSlot = pickupTimeSlot;
    // order.returnRequest.pickupNotes = pickupNotes;
    // order.returnRequest.status = "PICKUP_SCHEDULED";

    const updatedOrder = await orderModel.findOneAndUpdate(
        { orderId },
        {
            $set: {
                "returnRequest.pickupDate": pickupDate,
                "returnRequest.courierPartner": courierPartner,
                "returnRequest.pickupAddress": pickupAddress,
                "returnRequest.contactPhone": contactPhone,
                "returnRequest.pickupTimeSlot": pickupTimeSlot,
                "returnRequest.pickupNotes": pickupNotes,
                "returnRequest.status": "PICKUP_SCHEDULED"
            }
        },
        { new: true }
    );

    if (!updatedOrder) {
        return res.json({
            success: false,
            message: "Failed to schedule pickup"
        });
    }

    return res.json({
        success: true,
        message: "Pickup date scheduled successfully",
        data: getPickupScheduleData(updatedOrder)
    });
};

export const getScheduledData = async (req, res) => {
    const orderId = req.params.id;

    if(!orderId) {
        return res.json({
            success : false,
            message : "Order id not found"
        })
    };

    const order = await orderModel.findOne({orderId : orderId});

    if(!order){
        return res.json({success : false, message : "Order not found"})
    };

    const data = getPickupScheduleData(order);

    return res.json({
        success: true,
        message: data ? "Pickup schedule loaded successfully" : "No pickup schedule found",
        data
    })
};

export const deleteScheduledDateController = async (req, res) => {
    const orderId = req.params.id;

    if(!orderId) {
        return res.json({
            success : false, 
            message : "Order id not found"
        })
    }

    const order = await orderModel.findOne({orderId});

    if(!order) {
        return res.json({
            success : false, 
            message : "Order not found"
        })
    };

    if (order.returnRequest?.status !== "PICKUP_SCHEDULED") {
        return res.status(409).json({
            success: false,
            message: "Only scheduled pickups can be cancelled."
        });
    }

    const result = await orderModel.findOneAndUpdate({orderId}, {$unset : {
        "returnRequest.pickupDate": 1,
        "returnRequest.pickupTimeSlot": 1,
        "returnRequest.courierPartner": 1,
        "returnRequest.pickupAddress": 1,
        "returnRequest.contactPhone": 1,
        "returnRequest.pickupNotes": 1,
    }, $set: {
        "returnRequest.status": "ACCEPTED"
    }});

    if(!result){
        return res.json({success : false, message : "Schedule deleted failed"})
    };

    console.log("schedule deleted success")

    return res.json({success : true, message : "Schedule deleted successfully"})
}