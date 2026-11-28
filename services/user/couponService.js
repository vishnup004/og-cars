import { couponModal } from "../../models/coupon.js";

export const updateCouponDbService = async (coupon, userId) => {
    const couponCode = typeof coupon === "string"
        ? coupon.trim().toUpperCase()
        : typeof coupon?.couponCode === "string"
            ? coupon.couponCode.trim().toUpperCase()
            : "";

    if (!couponCode) {
        return null;
    }

    const refcoupon = await couponModal.findOneAndUpdate({
        couponCode, 
        couponType : "referal",
        newUser : userId, 
        status : "active",
        $expr : { 
            $lt: [
                { $ifNull: ["$couponUsedCount", 0] },
                "$usageLimit"
                ]
        }},{
            $inc : {couponUsedCount : 1},
            $set : {isSingleUse : true}
    })
    
    if(refcoupon){
        console.log("refcoupono in coupon service : ", refcoupon)
        return refcoupon
    }

    return await couponModal.findOneAndUpdate(
        {
            couponCode,
            couponType : "general",
            status: "active",
            $expr: {
                $lt: [
                    { $ifNull: ["$couponUsedCount", 0] },
                    "$usageLimit"
                ]
            }
        },
        { $inc: { couponUsedCount: 1 } },
        { returnDocument: "after" }
    );
};

