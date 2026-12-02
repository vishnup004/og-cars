import mongoose from "mongoose";
import offerModel from "../../models/offer.js";
import { productModel } from "../../models/product.js";
import { categoryModal } from "../../models/category.js";
import { calculateOfferPrice } from "../../helper/calculateOfferPrice.js";

const syncProductOfferPricing = async (offer) => {
    if (!offer) return;

    const isActive = offer.status === "active";
    if (offer.applyTo === "product" && offer.productId) {
        const product = await productModel.findById(offer.productId);
        if (!product) return;

        if (isActive) {
            const { discountAmount, discountPrice } = calculateOfferPrice(product.price, offer);
            await productModel.updateOne(
                { _id: product._id },
                {
                    $set: {
                        offerStatus: "active",
                        offerAmount: discountAmount,
                        discountPrice: Number(discountPrice.toFixed(2))
                    }
                }
            );
        } else {
            await productModel.updateOne(
                { _id: product._id },
                {
                    $set: {
                        offerStatus: offer.status,
                        offerAmount: null,
                        discountPrice: null
                    }
                }
            );
        }
    } else if (offer.applyTo === "category" && offer.categoryId) {
        const category = await categoryModal.findById(offer.categoryId);
        if (!category) return;

        const products = await productModel.find({ category: category.name });
        for (const product of products) {
            if (isActive) {
                const { discountAmount, discountPrice } = calculateOfferPrice(product.price, offer);
                await productModel.updateOne(
                    { _id: product._id },
                    {
                        $set: {
                            offerStatus: "active",
                            offerAmount: discountAmount,
                            discountPrice: Number(discountPrice.toFixed(2))
                        }
                    }
                );
            } else {
                await productModel.updateOne(
                    { _id: product._id },
                    {
                        $set: {
                            offerStatus: offer.status,
                            offerAmount: null,
                            discountPrice: null
                        }
                    }
                );
            }
        }
    }
};

const validateOfferPayload = async (body, excludeId = null) => {
    const payload = body && typeof body === "object" ? body : {};
    const {
        name,
        description,
        applyTo,
        discountType,
        discountValue,
        startDate,
        endDate,
        productId,
        categoryId
    } = payload;

    const normalizedName = typeof name === "string" ? name.trim() : "";
    const normalizedDescription = typeof description === "string" ? description.trim() : "";

    if (!normalizedName) return { error: "Offer name is required.", field: "name" };
    if (normalizedName.length < 3) return { error: "Offer name must be at least 3 characters.", field: "name" };
    if (!/^(?=.*[a-zA-Z])[a-zA-Z0-9]+(?:[ '-][a-zA-Z0-9]+)*$/.test(normalizedName)) {
        return { error: "Offer name contains invalid characters.", field: "name" };
    }
    if (normalizedDescription.length > 200) {
        return { error: "Description must be under 200 characters.", field: "description" };
    }
    if (!["product", "category"].includes(applyTo)) {
        return { error: "Choose whether this offer applies to a product or category.", field: "applyTo" };
    }
    if (!["percentage", "fixed"].includes(discountType)) {
        return { error: "Choose a valid discount type.", field: "discountType" };
    }

    const nameQuery = excludeId
        ? { name: normalizedName, _id: { $ne: excludeId } }
        : { name: normalizedName };
    const isTaken = await offerModel.findOne(nameQuery);
    if (isTaken) {
        return { error: "This offer name is already taken.", field: "name" };
    }

    const numericDiscount = Number(discountValue);
    if (
        discountValue === undefined ||
        discountValue === null ||
        discountValue === "" ||
        !Number.isFinite(numericDiscount) ||
        numericDiscount <= 0
    ) {
        return { error: "Discount value must be greater than zero.", field: "discountValue" };
    }

    if (discountType === "percentage" && (numericDiscount < 1 || numericDiscount > 90)) {
        return { error: "Percentage discount must be between 1% and 90%.", field: "discountValue" };
    }
    if (discountType === "fixed" && (numericDiscount < 1 || numericDiscount > 10000)) {
        return { error: "Fixed discount must be between ₹1 and ₹10,000.", field: "discountValue" };
    }

    const parseDate = (value) => {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
        const date = new Date(`${value}T00:00:00.000Z`);
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
        return date;
    };
    const parsedStartDate = parseDate(startDate);
    const parsedEndDate = parseDate(endDate);
    if (!parsedStartDate) return { error: "Enter a valid start date.", field: "startDate" };
    if (!parsedEndDate) return { error: "Enter a valid expiry date.", field: "endDate" };
    if (parsedStartDate > parsedEndDate) {
        return { error: "Start date cannot be later than expiry date.", field: "endDate" };
    }

    const targetId = applyTo === "product" ? productId : categoryId;
    if (!mongoose.isValidObjectId(targetId)) {
        return { error: `Select a ${applyTo}.`, field: "target" };
    }

    const target =
        applyTo === "product"
            ? await productModel.findOne({ _id: targetId, status: "list" }).select("_id").lean()
            : await categoryModal.findOne({ _id: targetId, status: "active" }).select("_id").lean();

    if (!target) {
        return { error: `The selected ${applyTo} is no longer available.`, field: "target" };
    }

    return {
        data: {
            name: normalizedName,
            description: normalizedDescription,
            applyTo,
            discountType,
            discountValue: numericDiscount,
            startDate: parsedStartDate,
            endDate: parsedEndDate,
            productId: applyTo === "product" ? target._id : null,
            categoryId: applyTo === "category" ? target._id : null
        }
    };
};

export const getOfferProducts = async (req, res) => {
    try {
        const products = await productModel
            .find({ status: "list" })
            .select("_id productName")
            .sort({ productName: 1 })
            .lean();

        return res.json({ success: true, products });
    } catch (error) {
        console.error("Unable to load offer products:", error);
        return res.status(500).json({ success: false, message: "Unable to load products." });
    }
};

export const addNewOffer = async (req, res) => {
    try {
        const validation = await validateOfferPayload(req.body);
        if (validation.error) {
            return res.status(400).json({
                success: false,
                field: validation.field,
                message: validation.error
            });
        }

        const createdOffer = await offerModel.create(validation.data);
        await syncProductOfferPricing(createdOffer);

        return res.status(201).json({ success: true, message: "Offer added." });
    } catch (error) {
        console.error("Unable to create offer:", error);
        return res.status(500).json({ success: false, message: "Unable to create offer." });
    }
};

export const loadOfferPage = async (req, res) => {
    try {
        const now = new Date();
        await offerModel.updateMany(
            { endDate: { $lte: now }, status: { $ne: "expired" } },
            { $set: { status: "expired" } }
        );

        const offers = await offerModel
            .find()
            .populate("productId", "productName")
            .populate("categoryId", "name")
            .sort({ createdAt: -1 });

        return res.render("admin/offer", {
            offers
        });
    } catch (error) {
        console.error("loadOfferPage error:", error);
        return res.status(500).send("Unable to load offers");
    }
};

export const deleteOffer = async (req, res) => {
    try {
        const offerId = req.params.id;
        if (!mongoose.isValidObjectId(offerId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid offer id"
            });
        }

        const offer = await offerModel.findById(offerId);
        if (!offer) {
            return res.status(404).json({
                success: false,
                message: "Offer not found"
            });
        }

        if (offer.productId) {
            await productModel.updateOne(
                { _id: offer.productId },
                { $set: { offerStatus: "delete", discountPrice: null, offerAmount: null } }
            );
        } else if (offer.categoryId) {
            const category = await categoryModal.findById(offer.categoryId);
            if (category) {
                await productModel.updateMany(
                    { category: category.name },
                    { $set: { offerStatus: "delete", discountPrice: null, offerAmount: null } }
                );
            }
        }

        await offerModel.findByIdAndDelete(offerId);

        return res.json({
            success: true,
            message: "Delete success"
        });
    } catch (error) {
        console.error("deleteOffer error:", error);
        return res.status(500).json({
            success: false,
            message: "Delete failed"
        });
    }
};

export const searchOffers = async (req, res) => {
    try {
        const search = (req.query.search || "").trim();
        const applyTo = req.query.applyTo || "";
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = 10;

        const query = {};
        if (search) query.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
        if (applyTo) query.applyTo = applyTo;

        const totalCount = await offerModel.countDocuments(query);
        const totalPage = Math.max(1, Math.ceil(totalCount / limit));
        const safePage = Math.min(page, totalPage);

        const rawOffers = await offerModel
            .find(query)
            .populate("productId", "productName")
            .populate("categoryId", "name")
            .sort({ createdAt: -1 })
            .skip((safePage - 1) * limit)
            .limit(limit)
            .lean();

        const offers = rawOffers.map((offer) => ({
            ...offer,
            product: offer.productId ? { name: offer.productId.productName } : null,
            category: offer.categoryId ? { name: offer.categoryId.name } : null
        }));

        return res.json({
            success: true,
            offers,
            totalCount,
            totalPage,
            currentPage: safePage,
            limit
        });
    } catch (error) {
        console.error("Search offers error:", error);
        return res.status(500).json({ success: false, message: "Failed to load offers." });
    }
};

export const updateOffer = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, message: "A valid offer ID is required." });
    }

    try {
        const validation = await validateOfferPayload(req.body, id);
        if (validation.error) {
            return res.status(400).json({
                success: false,
                field: validation.field,
                message: validation.error
            });
        }

        const offer = await offerModel.findByIdAndUpdate(
            id,
            validation.data,
            { returnDocument: "after", runValidators: true }
        );
        if (!offer) {
            return res.status(404).json({ success: false, message: "Offer not found." });
        }

        await syncProductOfferPricing(offer);

        return res.json({ success: true, message: "Offer updated successfully." });
    } catch (error) {
        console.error("Unable to update offer:", error);
        return res.status(500).json({ success: false, message: "Unable to update offer." });
    }
};

export const updateOfferStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body ?? {};
    const allowedStatuses = ["active", "inactive"];

    if (!/^[\da-f]{24}$/i.test(id || "")) {
        return res.status(400).json({
            success: false,
            message: "A valid offer ID is required."
        });
    }

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
            success: false,
            message: "Status must be active or inactive."
        });
    }

    try {
        const offer = await offerModel.findById(id);
        if (!offer) {
            return res.status(404).json({
                success: false,
                message: "Offer not found."
            });
        }

        offer.status = offer.endDate <= new Date() ? "expired" : status;
        await offer.save();

        await syncProductOfferPricing(offer);

        return res.json({
            success: true,
            message: offer.status === "expired"
                ? "Offer has expired."
                : "Offer status updated successfully.",
            offer
        });
    } catch (error) {
        console.error("Update offer status error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update offer status."
        });
    }
};
