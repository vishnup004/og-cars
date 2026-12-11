import mongoose from "mongoose";
import wishlistModal from "../../models/wishlist.js";
import { addNewProductToWishlist } from "../../services/user/wishlist.js";

export const getWishlist = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const wishlist = await wishlistModal
            .findOne({ user: new mongoose.Types.ObjectId(userId) })
            .populate("products");

        let message = null;
        const rawProducts = wishlist?.products || [];
        const validProducts = rawProducts.filter(Boolean);

        const unavailableProductIds = validProducts
            .filter((product) => product.status === "unlist")
            .map((product) => product._id);
        const availablePro = validProducts.filter((product) => product.status === "list");

        if (wishlist && unavailableProductIds.length > 0) {
            message = "Some products are unavailable and have been removed from your wishlist.";
            await wishlistModal.findByIdAndUpdate(wishlist._id, {
                $pull: { products: { $in: unavailableProductIds } }
            });
        }

        return res.render("user/wishList", {
            wishlist: { products: availablePro },
            message,
            totalAvailableProducts: availablePro.length
        });
    } catch (error) {
        console.error("getWishlist error:", error);
        return res.status(500).send("Unable to load wishlist");
    }
};

export const getWishlistCount = async (req, res) => {
    try {
        const wishlist = await wishlistModal.findOne(
            { user: new mongoose.Types.ObjectId(req.session.user.id) },
            { products: 1 }
        );

        return res.json({ success: true, count: wishlist?.products?.length || 0 });
    } catch (error) {
        console.error("getWishlistCount error:", error);
        return res.json({ success: false, count: 0 });
    }
};

export const addWishlist = async (req, res) => {
    try {
        const productId = req.body.productId;
        const userId = req.session.user?.id;

        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ success: false, message: "Invalid product" });
        }

        if (!userId) {
            return res.status(401).json({ success: false, message: "User not logged in" });
        }

        const existsWishlist = await wishlistModal.findOne({ user: new mongoose.Types.ObjectId(userId) });

        if (existsWishlist) {
            const result = await addNewProductToWishlist(existsWishlist._id, productId);
            if (!result) {
                return res.json({ success: false, message: "Failed to add product to wishlist" });
            }
            return res.json({
                success: true,
                wishlisted: true,
                count: result.products?.length || 0,
                message: "Product added to wishlist"
            });
        }

        const isNew = await wishlistModal.create({
            user: new mongoose.Types.ObjectId(userId),
            products: [new mongoose.Types.ObjectId(productId)]
        });

        if (!isNew) {
            return res.json({ success: false, message: "Failed to add product to wishlist" });
        }

        return res.json({
            success: true,
            wishlisted: true,
            count: isNew.products?.length || 1,
            message: "Product added to wishlist"
        });
    } catch (error) {
        console.error("addWishlist error:", error);
        return res.status(500).json({ success: false, message: "Unable to add product to wishlist" });
    }
};

export const deleteWishlistItem = async (req, res) => {
    try {
        const productId = req.params.id;
        const userId = req.session.user?.id;

        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({ success: false, message: "Invalid product" });
        }

        if (!userId) {
            return res.status(401).json({ success: false, message: "User not logged in" });
        }

        const wishlist = await wishlistModal.findOne({ user: new mongoose.Types.ObjectId(userId) });
        if (!wishlist) {
            return res.json({
                success: true,
                wishlisted: false,
                count: 0,
                message: "Item removed from wishlist"
            });
        }

        const updatedWishlist = await wishlistModal.findByIdAndUpdate(
            wishlist._id,
            { $pull: { products: new mongoose.Types.ObjectId(productId) } },
            { returnDocument: "after" }
        );

        if (!updatedWishlist) {
            return res.json({ success: false, message: "Failed to remove product from wishlist" });
        }

        return res.json({
            success: true,
            wishlisted: false,
            count: updatedWishlist.products?.length || 0,
            message: "Item removed from wishlist"
        });
    } catch (error) {
        console.error("deleteWishlistItem error:", error);
        return res.status(500).json({ success: false, message: "Unable to remove item from wishlist" });
    }
};
