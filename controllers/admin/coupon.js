import { couponModal } from "../../models/coupon.js";
import {
    createNewCouponService,
    deleteCouponService,
    editCouponService,
    listCouponService,
    unlistCouponService
} from "../../services/admin/couponService.js";

export const getCouponPage = async (req, res) => {
    const coupons = await couponModal.find({couponType : "general"}).sort({createdAt : -1});
    return res.render("admin/coupon", {
        coupons
    })
}

export const createNewCoupon = async (req, res) => {
    try { 
    const { 
            code,
            discountType,
            discountValue,
            minOrderLimit,
            maxOrderLimit,
            usageLimit,
            startDate,
            endDate
        } = req.body;

        if( !discountType || 
            !discountValue ||
            !minOrderLimit ||
            !maxOrderLimit ||
            !usageLimit ||
            !startDate ||
            !endDate || 
            !code
        ){
            return res.json({success : false, message : "Fill all input fields"})
        }

        const couponRegex = /^[A-Z0-9]{3,15}$/;
        
        if(!couponRegex.test(code)){
            return res.json({success : false, message :  "Coupon code must contain 3-20 uppercase letters or numbers"})
        }
        if(minOrderLimit >= maxOrderLimit){
            return res.json({success : false, message : "Cannot allowed maximum amount less than minimum amount"})
        }else if(minOrderLimit < 499){
            return res.json({success : false, message : "Minimum order limit 500"})
        }else if(maxOrderLimit > 100000){
            return res.json({success : false, message : "Maximum order limit 1Lakh"})
        };

        if(usageLimit < 0) {
            return res.json({success : false, message : "Minimum usage limite 0 try again"})
        };

        if(startDate > endDate){
            return res.json({success : false, message : "Ensure start date and end date correct try again"})
        };

        if(discountType === "percentage"){
            if(Number(discountValue) > 90){
                return res.json({success : false, message : "Maximum discount 90% try again"})
            };

            if(Number(discountValue) < 20){
                return res.json({success : false, message : "Minimum discount 20% try again"})
            }
        }else if(discountType === "fixed"){
            if(Number(discountValue) < 200){
                return res.json({success : false, message : "Minimum discount amount 200rs"})
            }
            if(Number(discountValue) > 2000){
                return res.json({success : false, message : "Maximum discount amount 2000rs"})
            }
        }

        const result = await createNewCouponService({
                code,
                discountType,
                discountValue,
                minOrderLimit,
                maxOrderLimit,
                usageLimit,
                startDate,
                endDate
            })
        if(!result){
            return res.json({success : false, message : "Created failed"})
        }

        return res.json({success : true, message : "Created success"})
    } catch (error) {
        console.log("thsi error from create new coupon function from controller : ", error)
    }
    
};

export const deleteCoupon = async (req, res) => {
    const couponId = req.params.id;
    console.log("id :", couponId)
    const result = await deleteCouponService(couponId);
    if(!result){
        console.log("Delete failed")
        return res.json({success : false, message : "Delete failed"})
    };

    console.log("Delete success");
    return res.json({success : true, message : "Delete success"})
};


export const editCoupon = async (req, res) => {
    const couponId = req.params.id;
    const {
        code,
        discountType,
        minOrderLimit,
        maxOrderLimit,
        usageLimit,
        startDate,
        endDate
    } = req.body;

    for(let val in req.body){
        if(req.body[val] === undefined) {
            console.log("undefinedField : ", val);
            return res.json({success : false, message :`${val} is empty`})
        }
    }

    const result = await editCouponService({
        code,
        discountType,
        minOrderLimit,
        maxOrderLimit,
        usageLimit,
        startDate,
        endDate
    }, couponId);

    if(!result) {
        console.log("edit failed")
        return res.json({success : false , message : "Coupon update failed"})
    };

    console.log("edit success");
    return res.json({success : true, message : "Coupon Updated"})
};

export const listCoupon = async (req, res) => {
    const listId = req.params.id;
    console.log("fubctiob htied list id :", listId)
    if(!listId){
        console.log("Coupon id is empty")
        return res.json({success : false, message : "coupon id is undefined"})
    };

    const result = await listCouponService(listId);
    if(!result?.matchedCount){
         console.log("Internal error")
        return res.json({success : false, message : "Internal error"})
    }

    console.log("status listed")
    return res.json({success : true, message : "Listed success"})

};

export const unlistCoupon = async (req, res) => {
    const unlistId = req.params.id;
    console.log("fubctiob htied unlisted id :", unlistId)
    if(!unlistId){
        console.log("Coupon id is empty")
        return res.json({success : false, message : "Coupon id is empty"})
    };

    const result = await unlistCouponService(unlistId);

    if(!result?.matchedCount){
        console.log("Internal error")
        return res.json({success : false, message : "Internal error"})
    }

    console.log("status unlist")
    return res.json({success : true, message : "Status listed"})
};

export const searchCoupon = async (req, res) => {
    const {search, discountType, page} = req.query;
    console.log("fucntion hited")
}