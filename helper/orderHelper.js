import { getSuccessOrderPage } from "../controllers/user/order.js";
import { couponModal } from "../models/coupon.js";
import { orderModel } from "../models/order.js";


export const updateTotalAmount = async (orderId, userId) => {
    const order = await orderModel.findOne({userId : userId, "items._id" : orderId});
}

