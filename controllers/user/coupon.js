import { couponModal } from "../../models/coupon.js";
import { orderModel } from "../../models/order.js";

export const getCoupon = async (req, res) => {
    const order = await orderModel.find();
    const coupons = await couponModal.find()

    if(!order.length){
        return 
    }
}

