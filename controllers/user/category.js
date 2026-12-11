import { categoryModal } from "../../models/category.js";
import { productModel } from "../../models/product.js";
import wishlistModal from "../../models/wishlist.js";

export const productListing = async (req, res) => {
    try {
        const limit = 6;
        const searchValue = req.query.search?.trim() || "";
        let filterCategory = req.query.category || [];
        const minPriceRaw = req.query.minPrice;
        const maxPriceRaw = req.query.maxPrice;
        const sort = req.query.sort;

        if (!Array.isArray(filterCategory)) {
            filterCategory = String(filterCategory).split(",");
        }

        filterCategory = filterCategory
            .map((category) => category.trim())
            .filter((category) => category !== "");

        const category = await categoryModal.find({ status: "active" });

        const query = { status: "list" };

        const minPrice = minPriceRaw !== undefined && minPriceRaw !== "" ? Number(minPriceRaw) : null;
        const maxPrice = maxPriceRaw !== undefined && maxPriceRaw !== "" ? Number(maxPriceRaw) : null;

        if ((Number.isFinite(minPrice) && minPrice > 0) || (Number.isFinite(maxPrice) && maxPrice > 0)) {
            query.price = {};
            if (Number.isFinite(minPrice) && minPrice >= 0) {
                query.price.$gte = minPrice;
            }
            if (Number.isFinite(maxPrice) && maxPrice > 0) {
                query.price.$lte = maxPrice;
            }
        }

        if (searchValue) {
            query.productName = { $regex: searchValue, $options: "i" };
        }

        if (filterCategory.length > 0) {
            query.category = { $in: filterCategory };
        }

        let sortQuery = { createdAt: -1 };
        if (sort === "price-desc") sortQuery = { price: -1 };
        else if (sort === "price-asc") sortQuery = { price: 1 };
        else if (sort === "name-desc") sortQuery = { productName: -1 };
        else if (sort === "name-asc") sortQuery = { productName: 1 };

        const countResult = await productModel.aggregate([
            { $lookup: { from: "categories", localField: "category", foreignField: "name", as: "categoryDetials" } },
            { $unwind: "$categoryDetials" },
            { $match: { "categoryDetials.status": "active", ...query } },
            { $count: "total" }
        ]);
        const productsCount = countResult[0]?.total || 0;

        const totalPages = Math.max(1, Math.ceil(productsCount / limit));
        let page = parseInt(req.query.page, 10) || 1;
        if (page > totalPages) page = totalPages;
        else if (page < 1) page = 1;

        const skip = (page - 1) * limit;
        const products = await productModel.aggregate([
            { $lookup: { from: "categories", localField: "category", foreignField: "name", as: "categoryDetials" } },
            { $unwind: "$categoryDetials" },
            { $match: { "categoryDetials.status": "active", ...query } },
            { $sort: sortQuery },
            { $skip: skip },
            { $limit: limit }
        ]);

        const userId = req.session.user?.id;
        const userWishlist = userId
            ? await wishlistModal.findOne({ user: userId }, { products: 1 }).lean()
            : null;
        const wishlistedIds = (userWishlist?.products || []).map((id) => String(id));

        const ajax = req.headers["x-requested-with"] === "XMLHttpRequest";
        if (ajax) {
            return res.json({
                success: true,
                products,
                currentPage: page,
                totalPage: totalPages,
                totalProduct: productsCount,
                searchValue,
                category,
                wishlistedIds
            });
        }

        return res.render("user/category", {
            products,
            currentPage: page,
            totalPage: totalPages,
            totalProduct: productsCount,
            searchValue,
            category,
            wishlistedIds
        });
    } catch (error) {
        console.log("error :", error);
        if (req.headers["x-requested-with"] === "XMLHttpRequest") {
            return res.status(500).json({
                success: false,
                message: "Failed to load product page"
            });
        }
        return res.status(500).send("Failed to load product page");
    }
};
