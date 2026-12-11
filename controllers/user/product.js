import mongoose from "mongoose";
import { productModel } from "../../models/product.js";
import { cartModel } from "../../models/cars.js";
import {
    updateProductQuantityService,
    updateCartService,
    createNewCart
} from "../../services/user/cartService.js";
import { relatedProductService } from "../../services/user/productService.js";
import offerModel from "../../models/offer.js";
import { categoryModal } from "../../models/category.js";
import wishlistModal from "../../models/wishlist.js";
import { calculateOfferPrice } from "../../helper/calculateOfferPrice.js";

const MAX_CART_QTY = 5;

export const productPage = async (req, res) => {
    try {
        const productId = req.params.productId;
        if (!mongoose.isValidObjectId(productId)) {
            req.flash("error", "Product not found");
            return res.redirect("/category");
        }

        let product = await productModel.findOne({
            _id: productId,
            status: "list"
        });

        if (!product) {
            req.flash("error", "This product is no longer available");
            return res.redirect("/category");
        }

        const variants = product.variant || [];
        const clrs = [...new Set(variants.map((variant) => variant.color))];
        const price = product.price;

        const query = {
            _id: { $ne: product._id },
            status: "list",
            category: product.category,
            $and: [{ price: { $lt: price + 10000 } }, { price: { $gt: Math.max(0, price - 10000) } }]
        };

        const relatedProducts = await relatedProductService(query);

        const now = new Date();
        const activeOfferFilter = {
            status: "active",
            startDate: { $lte: now },
            endDate: { $gte: now }
        };

        const isProductOfferAvailable = await offerModel.findOne({
            productId,
            ...activeOfferFilter
        });
        const category = await categoryModal.findOne({ name: product.categoryName });
        const isCategoryOfferAvailable = category
            ? await offerModel.findOne({ categoryId: category._id, ...activeOfferFilter })
            : null;

        let finalOffer = null;
        if (isProductOfferAvailable && isCategoryOfferAvailable) {
            const productOfferPrice = calculateOfferPrice(product.price, isProductOfferAvailable);
            const categoryOfferPrice = calculateOfferPrice(product.price, isCategoryOfferAvailable);
            finalOffer = productOfferPrice.discountPrice <= categoryOfferPrice.discountPrice
                ? productOfferPrice
                : categoryOfferPrice;
        } else if (isProductOfferAvailable) {
            finalOffer = calculateOfferPrice(product.price, isProductOfferAvailable);
        } else if (isCategoryOfferAvailable) {
            finalOffer = calculateOfferPrice(product.price, isCategoryOfferAvailable);
        }

        if (finalOffer && finalOffer.discountAmount > 0) {
            product = await productModel.findOneAndUpdate(
                { _id: productId },
                {
                    $set: {
                        offerStatus: "active",
                        offerAmount: finalOffer.discountAmount,
                        discountPrice: Number(finalOffer.discountPrice.toFixed(2))
                    }
                },
                { returnDocument: "after" }
            ) || product;
        } else if (product.offerStatus === "active") {
            product = await productModel.findOneAndUpdate(
                { _id: productId },
                {
                    $set: {
                        offerStatus: "inactive",
                        offerAmount: null,
                        discountPrice: null
                    }
                },
                { returnDocument: "after" }
            ) || product;
        }

        const userId = req.session.user?.id;
        const userWishlist = userId
            ? await wishlistModal.findOne({ user: userId }, { products: 1 }).lean()
            : null;
        const wishlistedIds = (userWishlist?.products || []).map((id) => String(id));
        const isWishlisted = wishlistedIds.includes(String(product._id));

        return res.render("user/product", {
            product,
            clrs,
            variants,
            relatedProducts,
            wishlistedIds,
            isWishlisted
        });
    } catch (error) {
        console.error("productPage error:", error);
        req.flash("error", "Unable to load product details");
        return res.redirect("/category");
    }
};

export const addToCart = async (req, res) => {
    try {
        const { productId, quantity, color, scale } = req.body;
        const userId = req.session.user.id;
        const qty = Number(quantity);

        if (!Number.isInteger(qty) || qty < 1 || qty > MAX_CART_QTY) {
            return res.status(400).json({
                success: false,
                message: "Quantity must be between 1 and 5"
            });
        }

        if (!mongoose.isValidObjectId(productId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid product"
            });
        }

        const product = await productModel.findById(productId);
        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found"
            });
        }

        if (product.status === "unlist") {
            return res.status(400).json({
                success: false,
                message: "This product is currently unavailable"
            });
        }

        const selectedColor = typeof color === "string" ? color : "";
        const selectedScale = typeof scale === "string" ? scale : "";
        const selectedVariant = product.variant?.find(
            (variant) => variant.color === selectedColor && variant.scale === selectedScale
        );
        if (!selectedVariant) {
            return res.status(400).json({
                success: false,
                message: "Please select a valid variant"
            });
        }

        const cart = await cartModel.findOne({ userId });
        const existingItem = cart?.items.find(
            (item) =>
                String(item.productId) === productId &&
                item.color === selectedColor &&
                item.scale === selectedScale
        );

        if (!existingItem && (cart?.items?.length || 0) >= MAX_CART_QTY) {
            return res.status(400).json({
                success: false,
                code: "CART_LIMIT",
                message: `Maximum ${MAX_CART_QTY} separate products allowed in cart`
            });
        }

        const nextItemQty = Number(existingItem?.quantity || 0) + qty;
        if (nextItemQty > MAX_CART_QTY) {
            return res.status(400).json({
                success: false,
                code: "CART_LIMIT",
                message: `Maximum ${MAX_CART_QTY} quantity allowed per product`
            });
        }

        if (nextItemQty > Number(selectedVariant.stock)) {
            return res.status(400).json({
                success: false,
                message: "Quantity greater than stock"
            });
        }

        if (existingItem) {
            const updatedCart = await updateProductQuantityService(userId, existingItem._id, nextItemQty);
            if (!updatedCart) {
                return res.status(500).json({
                    success: false,
                    message: "Update failed"
                });
            }
            return res.json({
                success: true,
                message: "Cart item updated",
                items: updatedCart.items
            });
        }

        const hasOffer =
            product.offerStatus === "active" &&
            product.discountPrice != null &&
            Number.isFinite(Number(product.discountPrice)) &&
            Number(product.discountPrice) < Number(product.price);

        const actualPrice = Number((hasOffer ? Number(product.discountPrice) : Number(product.price)).toFixed(2));

        let updatedCart;
        if (cart) {
            updatedCart = await updateCartService(cart._id, {
                productId,
                productName: product.productName,
                quantity: qty,
                color: selectedColor,
                scale: selectedScale,
                image: product.images?.[0] || "",
                price: actualPrice
            });
        } else {
            updatedCart = await createNewCart({
                userId,
                productId,
                productName: product.productName,
                quantity: qty,
                color: selectedColor,
                scale: selectedScale,
                image: product.images?.[0] || "",
                price: actualPrice
            });
        }

        if (!updatedCart) {
            return res.status(500).json({
                success: false,
                message: "Could not add product to cart"
            });
        }

        return res.json({
            success: true,
            message: "Product added to cart",
            items: updatedCart.items
        });
    } catch (error) {
        console.error("addToCart error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to add product to cart"
        });
    }
};
