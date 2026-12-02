import mongoose from "mongoose";
import { couponModal } from "../../models/coupon.js";
import {
    createNewCouponService,
    deleteCouponService,
    editCouponService,
    listCouponService,
    unlistCouponService
} from "../../services/admin/couponService.js";

function validateCouponBody(body) {
    const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    const discountType = body.discountType;
    const discountValue = Number(body.discountValue);
    const minOrderLimit = Number(body.minOrderLimit);
    const maxOrderLimit = Number(body.maxOrderLimit);
    const usageLimit = Number(body.usageLimit);
    const startDate = new Date(body.startDate);
    const endDate = new Date(body.endDate);

    if (
        !code ||
        !discountType ||
        body.discountValue === undefined ||
        body.minOrderLimit === undefined ||
        body.maxOrderLimit === undefined ||
        body.usageLimit === undefined ||
        !body.startDate ||
        !body.endDate
    ) {
        return { error: "Fill all input fields" };
    }

    const couponRegex = /^[A-Z0-9]{3,15}$/;
    if (!couponRegex.test(code)) {
        return { error: "Coupon code must contain 3-15 uppercase letters or numbers" };
    }

    if (!Number.isFinite(minOrderLimit) || !Number.isFinite(maxOrderLimit)) {
        return { error: "Invalid order limit values" };
    }
    if (minOrderLimit >= maxOrderLimit) {
        return { error: "Cannot allow maximum amount less than or equal to minimum amount" };
    }
    if (minOrderLimit < 500) {
        return { error: "Minimum order limit is 500" };
    }
    if (maxOrderLimit > 100000) {
        return { error: "Maximum order limit is 1 Lakh" };
    }

    if (!Number.isFinite(usageLimit) || usageLimit < 1) {
        return { error: "Minimum usage limit is 1" };
    }

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || startDate > endDate) {
        return { error: "Ensure start date and end date are valid" };
    }

    if (!Number.isFinite(discountValue)) {
        return { error: "Invalid discount value" };
    }

    if (discountType === "percentage") {
        if (discountValue > 90) return { error: "Maximum discount is 90%" };
        if (discountValue < 1) return { error: "Minimum discount is 1%" };
    } else if (discountType === "fixed") {
        if (discountValue < 1) return { error: "Minimum discount amount is ₹1" };
        if (discountValue > 10000) return { error: "Maximum discount amount is ₹10,000" };
    } else {
        return { error: "Invalid discount type" };
    }

    return {
        data: {
            code,
            discountType,
            discountValue,
            minOrderLimit,
            maxOrderLimit,
            usageLimit,
            startDate,
            endDate
        }
    };
}

export const getCouponPage = async (req, res) => {
    try {
        const coupons = await couponModal.find({ couponType: "general" }).sort({ createdAt: -1 });
        return res.render("admin/coupon", {
            coupons
        });
    } catch (error) {
        console.error("getCouponPage error:", error);
        return res.status(500).send("Unable to load coupons");
    }
};

export const createNewCoupon = async (req, res) => {
    try {
        const validation = validateCouponBody(req.body);
        if (validation.error) {
            return res.status(400).json({ success: false, message: validation.error });
        }

        const existing = await couponModal.findOne({ couponCode: validation.data.code });
        if (existing) {
            return res.status(409).json({ success: false, message: "Coupon code already exists" });
        }

        const result = await createNewCouponService(validation.data);
        if (!result) {
            return res.status(500).json({ success: false, message: "Created failed" });
        }

        return res.json({ success: true, message: "Created success" });
    } catch (error) {
        console.log("thsi error from create new coupon function from controller : ", error);
        return res.status(500).json({ success: false, message: "Unable to create coupon" });
    }
};

export const deleteCoupon = async (req, res) => {
    try {
        const couponId = req.params.id;
        if (!mongoose.isValidObjectId(couponId)) {
            return res.status(400).json({ success: false, message: "Invalid coupon ID" });
        }

        const result = await deleteCouponService(couponId);
        if (!result) {
            return res.status(404).json({ success: false, message: "Delete failed" });
        }

        return res.json({ success: true, message: "Delete success" });
    } catch (error) {
        console.error("deleteCoupon error:", error);
        return res.status(500).json({ success: false, message: "Delete failed" });
    }
};

export const editCoupon = async (req, res) => {
    try {
        const couponId = req.params.id;
        if (!mongoose.isValidObjectId(couponId)) {
            return res.status(400).json({ success: false, message: "Invalid coupon ID" });
        }

        const validation = validateCouponBody(req.body);
        if (validation.error) {
            return res.status(400).json({ success: false, message: validation.error });
        }

        const duplicate = await couponModal.findOne({
            _id: { $ne: couponId },
            couponCode: validation.data.code
        });
        if (duplicate) {
            return res.status(409).json({ success: false, message: "Coupon code already exists" });
        }

        const result = await editCouponService(validation.data, couponId);
        if (!result) {
            return res.status(404).json({ success: false, message: "Coupon update failed" });
        }

        return res.json({ success: true, message: "Coupon Updated" });
    } catch (error) {
        console.error("editCoupon error:", error);
        return res.status(500).json({ success: false, message: "Unable to update coupon" });
    }
};

export const listCoupon = async (req, res) => {
    try {
        const listId = req.params.id;
        if (!mongoose.isValidObjectId(listId)) {
            return res.status(400).json({ success: false, message: "Invalid coupon id" });
        }

        const result = await listCouponService(listId);
        if (!result?.matchedCount) {
            return res.status(404).json({ success: false, message: "Coupon not found" });
        }

        return res.json({ success: true, message: "Listed success" });
    } catch (error) {
        console.error("listCoupon error:", error);
        return res.status(500).json({ success: false, message: "Internal error" });
    }
};

export const unlistCoupon = async (req, res) => {
    try {
        const unlistId = req.params.id;
        if (!mongoose.isValidObjectId(unlistId)) {
            return res.status(400).json({ success: false, message: "Invalid coupon id" });
        }

        const result = await unlistCouponService(unlistId);
        if (!result?.matchedCount) {
            return res.status(404).json({ success: false, message: "Coupon not found" });
        }

        return res.json({ success: true, message: "Unlisted success" });
    } catch (error) {
        console.error("unlistCoupon error:", error);
        return res.status(500).json({ success: false, message: "Internal error" });
    }
};

export const searchCoupon = async (req, res) => {
    try {
        const search = String(req.query.search || "").trim();
        const discountType = String(req.query.discountType || "").trim();
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = 10;

        const query = { couponType: "general" };
        if (search) {
            query.couponCode = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
        }
        if (discountType) {
            query.discountType = discountType;
        }

        const totalCount = await couponModal.countDocuments(query);
        const totalPage = Math.max(1, Math.ceil(totalCount / limit));
        const safePage = Math.min(page, totalPage);

        const coupons = await couponModal
            .find(query)
            .sort({ createdAt: -1 })
            .skip((safePage - 1) * limit)
            .limit(limit);

        return res.json({
            success: true,
            coupons,
            totalCount,
            totalPage,
            currentPage: safePage,
            limit
        });
    } catch (error) {
        console.error("searchCoupon error:", error);
        return res.status(500).json({ success: false, message: "Unable to search coupons" });
    }
};
