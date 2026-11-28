import {couponModal} from "../../models/coupon.js";

export const createNewCouponService = async (dataObj) => {
    const result = await couponModal.create({
        couponCode : dataObj.code,
        discountType : dataObj.discountType,
        discountValue :dataObj.discountValue,
        minOrderLimit : dataObj.minOrderLimit,
        maxOrderLimit : dataObj.maxOrderLimit,
        usageLimit : dataObj.usageLimit,
        startDate : dataObj.startDate,
        endDate : dataObj.endDate
    })
    return result
};

export const deleteCouponService = async (couponId) => {
    const result = await couponModal.findByIdAndDelete({_id : couponId});
    return result
};

export const editCouponService = async (data, id) => {

    console.log("data :", data)
    console.log("id :", id)
    const result = await couponModal.findByIdAndUpdate({_id : id}, 
        {
            couponCode : data.code,
            discountType : data.discountType,
            discountValue : data.discountValue,
            minOrderLimit : data.minOrderLimit,
            maxOrderLimit : data.maxOrderLimit,
            usageLimit : data.usageLimit,
            startDate : data.startDate,
            endDate : data.endDate
        }
    );
    return result;
};

export const listCouponService = async (listId) => {
    const res = await couponModal.updateOne({_id : listId}, {$set : {status : "active"}});
    return res;
}

export const unlistCouponService = async (unlistId) => {
   const res =  await couponModal.updateOne({_id : unlistId}, {$set : {status : "inactive"}})
   return res;
}