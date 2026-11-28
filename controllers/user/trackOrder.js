import mongoose from "mongoose";
import { orderModel } from "../../models/order.js";
import { cancelItemTrackOrderService, updateOrderStatusCanceled, cancelAllitemsService } from "../../services/user/trackOrder.js";
import { getSuccessOrderPage } from "./order.js";
import { resetUserPassword } from "../../services/user/userService.js";
import { walletModel } from "../../models/wallet.js";
import { walletTransactionModel } from "../../models/walletTransaction.js";
import { couponModal } from "../../models/coupon.js";

export const getTrackOrderPage = async (req, res) => {
    const userId = req.session.user.id;
    const orderId = req.params.orderId;
    const order = await orderModel.findOne({userId, orderId});

    if(!order){
        return console.log("no orders found in order id : ", orderId)
    }
    
    const subtotal = order?.items.reduce((total, item) => {
        total += item.price * item.quantity;
        return total;
    }, 0);

    let totalAmount = order.totalAmount;

    console.log("order :", order)

    if(order.coupon != null){
        const usedCoupon = await couponModal.findOne({couponCode : order.coupon});

        console.log("used coupon :", usedCoupon)

        let discountAmount = 0;
        if(usedCoupon.discountType === "percentage"){
            discountAmount = order.returnRequest.items.reduce((total, item) => {
                total += item.itemAmount
                return total
            }, 10) * usedCoupon.discountValue / 100;

            totalAmount = totalAmount - discountAmount ;
        }else if(usedCoupon.discountType === "fixed"){
            discountAmount = usedCoupon.discountValue
            
            totalAmount = totalAmount - discountAmount;
        }
    };
    
    return res.render("user/trackOrder", {
        order, 
        subtotal,
        totalAmount : totalAmount,
        paymentMethod : order.paymentMethod,
        address : order.shippingAddress,
        orderId : order.orderId
    })
};

export const cancelItemTrackOrder = async (req, res) => {
    const cancelId = req.params.id;
    const {quantity, reason} = req.body;

    let order = await orderModel.findOne({userId : req.session.user.id, "items._id" : cancelId});

    if(!order) {
        return res.status(404).json({ success: false, message: "Order not found." });
    }

    const orderId = order.orderId;
    const item = order.items.find(item => item._id.toString() === cancelId);

    if(!item) {
        return res.status(404).json({ success: false, message: "Item not found in order." });
    }
    
    await cancelItemTrackOrderService(quantity, cancelId, orderId, item, reason);

    order = await orderModel.findOne({ userId : req.session.user.id, orderId : orderId });
    const totalAmout = order ? order.totalAmount : 0;
    const paymentMethod = order ? order.paymentMethod : "cod";
    const allGone = !order || order.items.length === 0 || order.items.every(i => i.quantity === 0);

    if (allGone) {
        await updateOrderStatusCanceled(orderId);
    }

    if(paymentMethod === "razorpay" || paymentMethod === "wallet"){
        const refundAmt = item.price * quantity;
        const result = await walletModel.findOneAndUpdate(
            { userId : req.session.user.id },
            { $inc : { balance : refundAmt } },
            { new: true, upsert: true }
        );

        if (result) {
            await walletTransactionModel.create({
                userId : req.session.user.id,
                orderId : order._id, 
                walletId : result._id,
                transactionId : `CANCEL-${order.orderId}-${Date.now()}`,
                description : `Refund for cancelled item in order ${order.orderId}`,
                type : "CREDIT",
                amount : refundAmt,
                status : "SUCCESS"
            });
        }
    } 

    req.flash("success", "Your cancel request is confirmed.")

    return res.json({
        success: true,
        message: "Item cancelled successfully.",
        redirectUrl: `/user/orderCancel?orderId=${orderId}&totalAmount=${totalAmout}&paymentMethod=${paymentMethod}`,
        orderFullyCancelled: allGone
    });
}

//cancel all items in an order
export const cancelAllItems = async (req, res) => {
    const orderId = req.params.orderId;
    const userId = req.session.user.id;

    const result = await cancelAllitemsService(orderId, userId);

    const order = await orderModel.findOne({userId, orderId});
    const {totalAmount, paymentMethod} = order

    if(!result) {
        return console.log("something went wrong")
    }
    if(result.modifiedCount > 0){
        return res.json({
            success : true, 
            message : "Order Cancelled", 
            redirectUrl : `/user/orderCancel?orderId=${orderId}&totalAmount=${totalAmount}&paymentMethod=${paymentMethod}`
        })
    }
}