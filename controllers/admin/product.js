import mongoose from "mongoose";
import { productModel } from "../../models/product.js";
import { categoryModal } from "../../models/category.js";

const getVariants = (value) => {
    try {
        const variants = JSON.parse(value || "[]");
        return variants
            .filter(
                (variant) =>
                    variant.color?.trim() &&
                    variant.scale?.trim() &&
                    Number.isFinite(Number(variant.stock)) &&
                    Number(variant.stock) >= 0
            )
            .map((variant) => ({
                color: variant.color.trim(),
                scale: variant.scale.trim(),
                stock: Number(variant.stock)
            }));
    } catch {
        return [];
    }
};

export const getAddProductPage = async (req, res) => {
    try {
        const categories = await categoryModal.find({ status: "active" }).sort({ name: 1 });
        return res.render("admin/addNewProduct", { categories });
    } catch (error) {
        console.error("Unable to load add product page:", error);
        return res.status(500).send("Unable to load the add product page");
    }
};

export const getEditProductPage = async (req, res) => {
    try {
        const [product, categories] = await Promise.all([
            productModel.findById(req.params.id),
            categoryModal.find({ status: "active" }).sort({ name: 1 })
        ]);

        if (!product) return res.redirect("/admin/product");

        return res.render("admin/addNewProduct", { categories, product });
    } catch (error) {
        console.error("Unable to load edit product page:", error);
        return res.redirect("/admin/product");
    }
};

export const listProduct = async (req, res) => {
    try {
        let page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = 6;

        const totalProduct = await productModel.countDocuments();
        const totalPages = Math.max(1, Math.ceil(totalProduct / limit));
        const listedProducts = await productModel.countDocuments({ status: "list" });
        const unlistedProducts = await productModel.countDocuments({ status: "unlist" });

        if (page > totalPages) page = totalPages;

        const skip = (page - 1) * limit;
        const products = await productModel.find().sort({ updatedAt: -1 }).limit(limit).skip(skip);
        return res.render("admin/product", {
            products,
            currentPage: page,
            limit,
            skip,
            totalProduct,
            totalPages,
            unlistedProducts,
            listedProducts
        });
    } catch (error) {
        console.error("listProduct error:", error);
        return res.status(500).send("Unable to load products");
    }
};

export const addProduct = async (req, res) => {
    try {
        const {
            productName,
            productDescription,
            productCategory,
            productPrice,
            productMotorType,
            productChassisMaterial,
            productVariants
        } = req.body;

        const trimmedName = typeof productName === "string" ? productName.trim() : "";
        const trimmedDesc = typeof productDescription === "string" ? productDescription.trim() : "";
        const trimmedMotor = typeof productMotorType === "string" ? productMotorType.trim() : "";
        const trimmedChassis = typeof productChassisMaterial === "string" ? productChassisMaterial.trim() : "";

        if (!trimmedName || !trimmedDesc || !productCategory || productPrice === "" || productPrice === undefined || !trimmedMotor || !trimmedChassis) {
            return res.status(400).json({ success: false, message: "Please fill in all product details" });
        }

        if (trimmedName.length > 42) {
            return res.status(400).json({ success: false, message: "Product name should be less than 42 characters" });
        }
        if (trimmedName.length < 4) {
            return res.status(400).json({ success: false, message: "Product name should be more than 4 characters" });
        }

        const numericPrice = Number(productPrice);
        if (!Number.isFinite(numericPrice)) {
            return res.status(400).json({ success: false, message: "Please enter a valid price" });
        }
        if (numericPrice < 0) {
            return res.status(400).json({ success: false, message: "Please add non-negative price value" });
        }
        if (numericPrice > 1000000) {
            return res.status(400).json({ success: false, message: "Price should be less than 10 lakh" });
        }

        const variants = getVariants(productVariants);
        if (!variants.length) {
            return res.status(400).json({ success: false, message: "Enter at least one valid variant" });
        }

        const isExists = await productModel.findOne({ productName: trimmedName });
        if (isExists) {
            return res.json({
                success: false,
                message: "Product name is already taken"
            });
        }

        const images = [];
        const MAX_IMAGES = 3;
        for (let i = 1; i <= MAX_IMAGES; i++) {
            const name = `productImage${i}`;
            if (req.files?.[name]) {
                images.push(`/uploads/products/${req.files[name][0].filename}`);
            }
        }

        if (images.length < 3) {
            return res.status(400).json({ success: false, message: "Please upload at least three product images" });
        }

        const result = await productModel.create({
            productName: trimmedName,
            categoryName: productCategory,
            discription: trimmedDesc,
            category: productCategory,
            price: numericPrice,
            motorType: trimmedMotor,
            chassisMaterial: trimmedChassis,
            variant: variants,
            images
        });

        if (!result) {
            return res.status(500).json({ success: false, message: "Something went wrong" });
        }

        return res.status(201).json({ success: true, message: "Product added successfully" });
    } catch (error) {
        console.error("Unable to add product:", error);
        return res.status(500).json({ success: false, message: "Unable to add product" });
    }
};

export const editProduct = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid product ID" });
        }

        const isExists = await productModel.findById(req.params.id);
        if (!isExists) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        const trimmedName = typeof req.body.productName === "string" ? req.body.productName.trim() : "";
        const trimmedDesc = typeof req.body.productDescription === "string" ? req.body.productDescription.trim() : "";
        const trimmedCategory = typeof req.body.productCategory === "string" ? req.body.productCategory.trim() : "";
        const trimmedMotor = typeof req.body.productMotorType === "string" ? req.body.productMotorType.trim() : "";
        const trimmedChassis = typeof req.body.productChassisMaterial === "string" ? req.body.productChassisMaterial.trim() : "";
        const numericPrice = Number(req.body.productPrice);

        if (!trimmedName || !trimmedDesc || !trimmedCategory || !Number.isFinite(numericPrice) || numericPrice < 0 || !trimmedMotor || !trimmedChassis) {
            return res.status(400).json({ success: false, message: "Please fill in all valid product details" });
        }

        const duplicate = await productModel.findOne({
            _id: { $ne: req.params.id },
            productName: trimmedName
        });
        if (duplicate) {
            return res.status(409).json({ success: false, message: "Product name is already taken" });
        }

        const MAX_IMAGES = 3;
        const images = [...(isExists.images || [])];

        for (let i = 1; i <= MAX_IMAGES; i++) {
            const field = `productImage${i}`;
            if (req.files?.[field]) {
                images[i - 1] = `/uploads/products/${req.files[field][0].filename}`;
            }
        }

        const variants = getVariants(req.body.productVariants);
        if (!variants.length) {
            return res.status(400).json({ success: false, message: "Add at least one valid variant" });
        }

        const result = await productModel.findByIdAndUpdate(
            req.params.id,
            {
                productName: trimmedName,
                discription: trimmedDesc,
                category: trimmedCategory,
                categoryName: trimmedCategory,
                price: numericPrice,
                motorType: trimmedMotor,
                chassisMaterial: trimmedChassis,
                variant: variants,
                images
            },
            { returnDocument: "after" }
        );

        if (!result) {
            return res.status(500).json({
                success: false,
                message: "Something went wrong"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Saved success"
        });
    } catch (error) {
        console.error("editProduct error:", error);
        return res.status(500).json({ success: false, message: "Unable to update product" });
    }
};

export const deleteProduct = async (req, res) => {
    try {
        const productId = req.params.id;
        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ success: false, message: "Invalid product ID" });
        }

        const result = await productModel.findByIdAndDelete(productId);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Delete failed"
            });
        }

        return res.json({
            success: true,
            message: "Delete success"
        });
    } catch (error) {
        console.error("deleteProduct error:", error);
        return res.status(500).json({ success: false, message: "Delete failed" });
    }
};

export const active = async (req, res) => {
    try {
        const productId = req.params.id;
        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ success: false, message: "Invalid product ID" });
        }

        const result = await productModel.findByIdAndUpdate(productId, { status: "list" });
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "listing failed"
            });
        }

        return res.json({
            success: true,
            message: "listing success"
        });
    } catch (error) {
        console.error("active product error:", error);
        return res.status(500).json({ success: false, message: "listing failed" });
    }
};

export const block = async (req, res) => {
    try {
        const productId = req.params.id;
        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ success: false, message: "Invalid product ID" });
        }

        const result = await productModel.findByIdAndUpdate(productId, { status: "unlist" });
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "unlist failed"
            });
        }

        return res.json({
            success: true,
            message: "unlist success"
        });
    } catch (error) {
        console.error("block product error:", error);
        return res.status(500).json({ success: false, message: "unlist failed" });
    }x
};

export const adminSearchProducts = async (req, res) => {
    try {
        const searchValue = req.query.search || "";
        let pageNumber = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = 6;
        const searchQuery = { productName: { $regex: searchValue, $options: "i" } };

        const totalProducts = await productModel.countDocuments(searchQuery);
        const totalPages = Math.max(1, Math.ceil(totalProducts / limit));
        pageNumber = Math.min(pageNumber, totalPages);

        const products = await productModel.find(searchQuery)
            .limit(limit)
            .skip((pageNumber - 1) * limit);

        return res.status(200).json({
            success: true,
            products,
            currentPage: pageNumber,
            totalPages,
            totalProducts,
            limit
        });

    } catch (error) {
        console.error("adminSearchProducts error:", error);
        return res.status(500).json({ success: false, message: "Search failed" });
    }
}
