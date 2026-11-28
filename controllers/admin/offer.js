import mongoose from "mongoose";
import offerModel from "../../models/offer.js";
import { productModel } from "../../models/product.js";
import { categoryModal } from "../../models/category.js";
import { searchCoupon } from "./coupon.js";

const validateOfferPayload = async (body) => {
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

    if (!normalizedName) return { error: "Offer name is required." };
    if (normalizedName.length < 3) return { error: "Offer name must be at least 3 characters." };
    if (normalizedDescription.length > 200) return { error: "Description must be under 200 characters." };
    if (!["product", "category"].includes(applyTo)) return { error: "Choose whether this offer applies to a product or category." };
    if (!["percentage", "fixed"].includes(discountType)) return { error: "Choose a valid discount type." };

    const isTaken = await offerModel.findOne({name : normalizedName});

    if(isTaken){
        return {error : "This offer name is already taken"}
    }

    const numericDiscount = Number(discountValue);
    if (
        discountValue === undefined ||
        discountValue === null ||
        discountValue === "" ||
        !Number.isFinite(numericDiscount) ||
        numericDiscount <= 0
    ) {
        return { error: "Discount value must be greater than zero." };
    }

    if (discountType === "percentage" && numericDiscount > 81) {
        return { error: "Percentage discount cannot exceed 100%." };
    }else if(discountType === "percentage" && numericDiscount < 21){
        return {error : "Percentage discount cannot exceed blow 20%."}
    }

    const parseDate = (value) => {
        if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
        const date = new Date(`${value}T00:00:00.000Z`);
        if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
        return date;
    };
    const parsedStartDate = parseDate(startDate);
    const parsedEndDate = parseDate(endDate);
    if (!parsedStartDate) {
        return { error: "Enter a valid start date." };
    }
    if (!parsedEndDate) {
        return { error: "Enter a valid expiry date." };
    }
    if (parsedStartDate > parsedEndDate) {
        return { error: "Start date cannot be later than expiry date." };
    }

    const targetId = applyTo === "product" ? productId : categoryId;
    if (!mongoose.isValidObjectId(targetId)) {
        return { error: `Select a ${applyTo}.` };
    }

    const target = applyTo === "product"
        ? await productModel.findOne({ _id: targetId, status: "list" }).select("_id").lean()
        : await categoryModal.findOne({ _id: targetId, status: "active" }).select("_id").lean();

    if (!target) {
        return { error: `The selected ${applyTo} is no longer available.` };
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
            categoryId: applyTo === "category" ? target._id : null,
            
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
        const {discountType, discountValue, productId, categoryId, startDate, endDate, name} = req.body
        if (validation.error) {
            return res.status(400).json({ success: false, message: validation.error });
        }

        const offerNameRegex = /^(?=.*[a-zA-Z])[a-zA-Z0-9]+(?:[ '-][a-zA-Z0-9]+)*$/;

        if(!offerNameRegex.test(name)){
            return res.json({success : false, message : "Offer name contains invalid characters"})
        };

        if(discountType === "percentage"){
            if(discountValue < 1){
                return res.json({success : false, message : "Minimum discount value 20%"})
            }else if(discountValue > 70){
                return res.json({success : false, message : "Maximum discount value 90%"})
            }
        }else if(discountType === "fixed"){
            if(discountValue > 10000){
                return res.json({success : false , message : "Maximum discount value 10000rs"})
            }else if(discountValue < 1){
                return res.json({success : false, message : "Minimum discount amount 1rs"})
            }
        };

        // if(!productId?.split("")?.length){
        //     return res.json({success : false, message : "Invalid product id"})
        // }else if(!categoryId?.split("")?.length){
        //     return res.json({success : false, message : "Invalid category id"})
        // }

        await offerModel.create(validation.data);
        if(productId){
            await productModel.updateOne({_id : productId}, {$set : {offerStatus : "active"}})
        }
        if(categoryId){
            const category = await categoryModal.findOne({_id : categoryId});
            await productModel.updateMany({categoryName : category.name}, {$set : {offerStatus : "active"}})
        }

        return res.status(201).json({ success: true, message: "Offer added." });
    } catch (error) {
        console.error("Unable to create offer:", error);
        return res.status(500).json({ success: false, message: "Unable to create offer." });
    }
};
export const loadOfferPage = async (req, res) => {
    const now = new Date();
    await offerModel.updateMany(
        { endDate: { $lte: now }, status: { $ne: "expired" } },
        { $set: { status: "expired" } }
    );

    const offers = await offerModel.find();

    if(!offers) {
        return console.log("no offers")
    }

    return res.render("admin/offer", {
        offers
    })
}

export const deleteOffer = async (req,res) => {
    const offerId = req.params.id;

    if(!offerId){
        return res.json({
            success : false,
            message : "offer id not found"
        })
    }

    const offer = await offerModel.findOne({_id : offerId});

    console.log("offer :", offer)

    if(offer?.productId){
        const product = await productModel.findOne({_id : offer?.productId})
        const deleteReuslt = await productModel.updateOne({_id : product?._id}, {$set : {offerStatus : "delete", discountPrice : null, offerAmount : null}})
        console.log("delete result from admin side : ", deleteReuslt)
    }else if(offer?.categoryId){
        console.log("category offer delete condition success")
        const category = await categoryModal.findOne({_id : offer?.categoryId});
        console.log("category :", category)
        const deleteReuslt = await productModel.updateMany({categoryName : category?.name}, {$set : {offerStatus : "delete", discountPrice  : null , offerAmount : null}})
        console.log("delete result from admin side : ", deleteReuslt)
    }

    const isDelete = await offerModel.findByIdAndDelete(offerId)
    if(!isDelete){
        return res.json({
            success : false,
            message : "Delete failed"
        })
    }

    return res.json({
        success : true,
        message : "Delete success"
    })
}
// export const searchOffers = async (req, res) => {
//   try {
//     const search = (req.query.search || "").trim();
//     const applyTo = req.query.applyTo || "";
//     const page = Math.max(1, parseInt(req.query.page) || 1);
//     const limit = 10;

//     const query = {};
//     if (search) query.name = { $regex: search, $options: "i" };
//     if (applyTo) query.applyTo = applyTo;

//     const totalCount = await offerModel.countDocuments(query);
//     const totalPage = Math.max(1, Math.ceil(totalCount / limit));

//     const offers = await offerModel
//       .find(query)
//       .sort({ createdAt: -1 })
//       .skip((page - 1) * limit)
//       .limit(limit);

//     return res.json({
//       success: true,
//       offers,
//       totalCount,
//       totalPage,
//       currentPage: page,
//       limit,
//     });
//   } catch (error) {
//     console.error("Search offers error:", error);
//     return res.status(500).json({ success: false, message: "Failed to load offers." });
//   }
// };

export const updateOffer = async (req, res) => {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({ success: false, message: "A valid offer ID is required." });
    }

    try {
        const validation = await validateOfferPayload(req.body);
        if (validation.error) {
            return res.status(400).json({ success: false, message: validation.error });
        }

        const offer = await offerModel.findByIdAndUpdate(
            id,
            validation.data,
            { returnDocument: "after", runValidators: true }
        );
        if (!offer) {
            return res.status(404).json({ success: false, message: "Offer not found." });
        }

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

        if(status == "active"){
            if(offer.productId){
                await productModel.updateOne({_id : offer.productId}, {$set : {offerStatus : "active"}})
            }else if(offer.categoryId){
                const category = await categoryModal.findOne({_id : offer.categoryId});
                await productModel.updateMany({categoryName : category.name}, {$set : {offerStatus : "active"}})
            }
        }else if(status == "inactive"){
            if(offer.productId){
                await productModel.updateOne({_id : offer.productId}, {$set : {offerStatus : "inactive", offerAmount : null, discountPrice : null}})
            }else if(offer.categoryId){
                const category = await categoryModal.findOne({_id : offer.categoryId});
                await productModel.updateMany({categoryName : category.name}, {$set : {offerStatus : "inactive", offerAmount : null, discountPrice : null}})
            }
        }else if(status == "expired"){
            if(offer.productId){
                await productModel.updateOne({_id : offer.productId}, {$set : {offerStatus : "expired", offerAmount : null, discountPrice : null}})
            }else if(offer.categoryId){
                const category = await categoryModal.findOne({_id : offer.categoryId});
                await productModel.updateMany({categoryName : category.name}, {$set : {offerStatus : "expired", offerAmount : null, discountPrice : null}})
            }
        }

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