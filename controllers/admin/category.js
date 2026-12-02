import mongoose from "mongoose";
import { categoryModal } from "../../models/category.js";
import { productModel } from "../../models/product.js";

export const getCategoryPage = async (req, res) => {
    try {
        const limit = 4;
        const totalCategory = await categoryModal.countDocuments();
        const totalPage = Math.max(1, Math.ceil(totalCategory / limit));
        let page = Math.max(1, parseInt(req.query.page, 10) || 1);

        if (page > totalPage) page = totalPage;
        const skip = (page - 1) * limit;

        const category = await categoryModal.find().limit(limit).skip(skip);

        return res.render("admin/category", {
            category,
            currentPage: page,
            limit,
            totalCategory,
            totalPage
        });
    } catch (error) {
        console.log(`this error comes from getCategoryPage : ${error}`);
        return res.status(500).send("Unable to load categories");
    }
};

export const addNewCategory = async (req, res) => {
    try {
        const categoryName = typeof req.body.categoryName === "string" ? req.body.categoryName.trim() : "";
        const categoryDescription = typeof req.body.categoryDescription === "string" ? req.body.categoryDescription.trim() : "";

        if (!categoryName || categoryName.length < 2) {
            return res.status(400).json({
                success: false,
                field: "name",
                message: "Category name must be at least 2 characters"
            });
        }

        const isAvailable = await categoryModal.findOne({
            name: {
                $regex: `^${categoryName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                $options: "i"
            }
        });

        if (isAvailable) {
            return res.json({
                success: false,
                message: "This name is already taken"
            });
        }

        const imagePath = req.file ? `/uploads/category/${req.file.filename}` : "";

        const result = await categoryModal.create({
            name: categoryName,
            discription: categoryDescription,
            image: imagePath
        });

        if (!result) {
            return res.status(500).json({
                success: false,
                message: "Failed to store category"
            });
        }

        return res.json({
            success: true,
            message: "Category added"
        });
    } catch (error) {
        console.log(`this error occured by addNewCategory function : ${error}`);
        return res.status(500).json({
            success: false,
            message: "Unable to add category"
        });
    }
};

export const editNewCategory = async (req, res) => {
    try {
        const categoryId = req.body.categoryId || req.params.catId;
        const categoryName = typeof req.body.categoryName === "string" ? req.body.categoryName.trim() : "";
        const categoryDescription = typeof req.body.categoryDescription === "string" ? req.body.categoryDescription.trim() : "";

        if (!mongoose.isValidObjectId(categoryId)) {
            return res.status(400).json({ success: false, message: "Invalid category ID" });
        }

        if (!categoryName || categoryName.length < 2) {
            return res.status(400).json({
                success: false,
                field: "name",
                message: "Category name must be at least 2 characters"
            });
        }

        const existingCategory = await categoryModal.findById(categoryId);
        if (!existingCategory) {
            return res.status(404).json({ success: false, message: "Category not found" });
        }

        const duplicate = await categoryModal.findOne({
            _id: { $ne: categoryId },
            name: {
                $regex: `^${categoryName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`,
                $options: "i"
            }
        });
        if (duplicate) {
            return res.json({
                success: false,
                message: "This Category name is already taken"
            });
        }

        const updates = {
            name: categoryName,
            discription: categoryDescription
        };
        if (req.file) {
            updates.image = `/uploads/category/${req.file.filename}`;
        }

        const updated = await categoryModal.findByIdAndUpdate(
            categoryId,
            { $set: updates },
            { returnDocument: "after" }
        );

        if (existingCategory.name !== categoryName) {
            await productModel.updateMany(
                { category: existingCategory.name },
                { $set: { category: categoryName, categoryName } }
            );
        }

        if (updated) {
            return res.json({
                success: true,
                message: "Updated successfully"
            });
        }
        return res.status(500).json({ success: false, message: "Update failed" });
    } catch (error) {
        console.log(`this error from editNewCategory function : ${error}`);
        return res.status(500).json({ success: false, message: "Unable to update category" });
    }
};

export const deleteCategory = async (req, res) => {
    try {
        const categoryId = req.params.id;
        if (!mongoose.isValidObjectId(categoryId)) {
            return res.status(400).json({ success: false, message: "Invalid category ID" });
        }

        const result = await categoryModal.findByIdAndDelete(categoryId);
        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Delete category failed"
            });
        }

        return res.json({
            success: true,
            message: "Delete category successfull"
        });
    } catch (error) {
        console.error("deleteCategory error:", error);
        return res.status(500).json({ success: false, message: "Delete category failed" });
    }
};

export const list = async (req, res) => {
    try {
        const categoryId = req.params.id;
        if (!mongoose.isValidObjectId(categoryId)) {
            return res.status(400).json({ success: false, message: "Invalid category ID" });
        }

        const result = await categoryModal.findByIdAndUpdate(
            categoryId,
            { status: "active" },
            { returnDocument: "after" }
        );

        if (!result) {
            return res.status(404).json({
                success: false,
                message: "active status failed"
            });
        }

        await productModel.updateMany({ category: result.name }, { $set: { status: "list" } });

        return res.json({
            success: true,
            message: "active status success"
        });
    } catch (error) {
        console.error("list category error:", error);
        return res.status(500).json({ success: false, message: "Unable to list category" });
    }
};

export const unlist = async (req, res) => {
    try {
        const categoryId = req.params.id;
        if (!mongoose.isValidObjectId(categoryId)) {
            return res.status(400).json({ success: false, message: "Invalid category ID" });
        }

        const result = await categoryModal.findByIdAndUpdate(
            categoryId,
            { status: "blocked" },
            { returnDocument: "after" }
        );

        if (!result) {
            return res.status(404).json({
                success: false,
                message: "blocked status failed"
            });
        }

        await productModel.updateMany({ category: result.name }, { $set: { status: "unlist" } });

        return res.json({
            success: true,
            message: "blocked status success"
        });
    } catch (error) {
        console.error("unlist category error:", error);
        return res.status(500).json({ success: false, message: "Unable to unlist category" });
    }
};

export const searchCategory = async (req, res) => {
    try {
        const search = String(req.query.search || "").trim();
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const query = escaped ? { name: { $regex: escaped, $options: "i" } } : {};

        const searchResult = await categoryModal.find(query);

        return res.json({
            success: true,
            categories: searchResult
        });
    } catch (error) {
        console.error("searchCategory error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to search categories",
            categories: []
        });
    }
};

export const filterCategory = async (req, res) => {
    try {
        const search = String(req.query.search || "").trim();
        const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const query = escaped ? { name: { $regex: escaped, $options: "i" } } : {};
        const categories = await categoryModal.find(query);
        return res.json({ success: true, categories });
    } catch (error) {
        console.error("filterCategory error:", error);
        return res.status(500).json({ success: false, message: "Unable to filter categories" });
    }
};
