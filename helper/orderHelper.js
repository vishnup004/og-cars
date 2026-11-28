import { getSuccessOrderPage } from "../controllers/user/order";
import { couponModal } from "../models/coupon";
import { orderModel } from "../models/order";


export const updateTotalAmount = async (orderId, userId) => {
    const order = await orderModel.findOne({userId : userId, "items._id" : orderId});
}

