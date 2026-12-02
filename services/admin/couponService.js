import { couponModal } from "../../models/coupon.js";

export const createNewCouponService = async (dataObj) => {
    return await couponModal.create({
        couponCode: dataObj.code,
        discountType: dataObj.discountType,
        discountValue: dataObj.discountValue,
        minOrderLimit: dataObj.minOrderLimit,
        maxOrderLimit: dataObj.maxOrderLimit,
        usageLimit: dataObj.usageLimit,
        startDate: dataObj.startDate,
        endDate: dataObj.endDate
    });
};

export const deleteCouponService = async (couponId) => {
    return await couponModal.findByIdAndDelete({ _id: couponId });
};

export const editCouponService = async (data, id) => {
    return await couponModal.findByIdAndUpdate(
        { _id: id },
        {
            couponCode: data.code,
            discountType: data.discountType,
            discountValue: data.discountValue,
            minOrderLimit: data.minOrderLimit,
            maxOrderLimit: data.maxOrderLimit,
            usageLimit: data.usageLimit,
            startDate: data.startDate,
            endDate: data.endDate
        },
        { returnDocument: "after" }
    );
};

export const listCouponService = async (listId) => {
    return await couponModal.updateOne({ _id: listId }, { $set: { status: "active" } });
};

export const unlistCouponService = async (unlistId) => {
    return await couponModal.updateOne({ _id: unlistId }, { $set: { status: "inactive" } });
};
