import { getAddressesWithDefault } from "../../services/user/addressService.js";
import { cartModel } from "../../models/cars.js";
import { orderModel } from "../../models/order.js";
import addressModel from "../../models/address.js";
import { createCODorderService } from "../../services/user/orderService.js";
import { couponModal } from "../../models/coupon.js";
import { walletModel } from "../../models/wallet.js";

export const getCheckoutPage = async (req, res) => {
    const cart = await cartModel.findOne({userId : req.session.user.id});
    if (!cart || !cart.items || cart.items.length === 0) {
        return res.redirect("/mainCart");
    }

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

    let wallet = await walletModel.findOne({userId : req.session.user.id});
    if (!wallet) {
        wallet = await walletModel.create({ userId: req.session.user.id, balance: 0, status: "ACTIVE" });
    }
    const walletBalance = wallet ? wallet.balance : 0;

    return res.render("user/checkout" , {
        product : cart,
        addresses,
        totalAmount,
        eligibleCoupon,
        walletBalance
    })
}

