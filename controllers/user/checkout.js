import { getAddressesWithDefault } from "../../services/user/addressService.js";
import { cartModel } from "../../models/cars.js";
import { orderModel } from "../../models/order.js";
import addressModel from "../../models/address.js";
import { createCODorderService } from "../../services/user/orderService.js";
import { couponModal } from "../../models/coupon.js";
import { walletModel } from "../../models/wallet.js";

export const getCheckoutPage = async (req, res) => {
    const cart = await cartModel.findOne({userId : req.session.user.id})
    const coupons = await couponModal.find({status : "active", $expr : {$lt : ["$couponUsedCount", "$usageLimit"]}, couponType : "general"});
    let eligibleCoupon = [];

    const addresses = await getAddressesWithDefault(req.session.user.id);
    let totalAmount = cart.items.reduce((total, item) => {
        total += item.price * item.quantity;
        return total
    },0);

    if(coupons.length){
        eligibleCoupon = coupons.filter(coupon => {
            if(coupon.discountType === "fixed" || coupon.discountType === "percentage"){
                if(coupon.minOrderLimit <= totalAmount && coupon.maxOrderLimit >= totalAmount){
                    return coupon
                }
            }
        })
    };

    const refercoupon = await couponModal.findOne({
        newUser : req.session.user.id, 
        couponType : "referal", 
        couponUsedCount : 0, 
        isSingleUse : false
    });


    if(refercoupon){
        eligibleCoupon.push(refercoupon)
    }

    const tax = 10;

    totalAmount = totalAmount + tax;

    let walletBalance = await walletModel.findOne({userId : req.session.user.id})
    walletBalance = walletBalance.balance

    return res.render("user/checkout" , {
        product : cart,
        addresses,
        totalAmount,
        eligibleCoupon,
        walletBalance
    })
}

