import mongoose from "mongoose";
import { cartModel } from "../../models/cars.js";
import { productModel } from "../../models/product.js";
import { orderModel } from "../../models/order.js";
import {
    relatedProductsService,
    cartItemRemoveService,
    cartDrawerItemRemoveService,
    cartDrawerProductRemoveService,
    findCartWithFilter,
    cartDrawerQtyUpdate,
    udpateQuantityMainCartService,
    removeCartService,
    removeWishlistItemService
} from "../../services/user/cartService.js";

const validId = (id) => mongoose.isValidObjectId(id);

export const getCartItmes = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const cart = await cartModel.findOne({ userId });
        let items = cart?.items || [];

        if (cart) {
            const isExists = await orderModel.findOne({
                cartId: cart._id,
                paymentStatus: "PAID",
                orderStatus: "PROCESSING"
            });

            if (isExists) {
                await removeCartService(cart._id);
                items = [];
            }
        }

        const updateItems = [];
        for (const item of items) {
            const product = await productModel.findById(item.productId);
            if (!product || product.status === "unlist") {
                await cartItemRemoveService(userId, item._id);
                continue;
            }

            updateItems.push({
                ...item.toObject(),
                productName: product.productName,
                image: product.images?.[0] || "",
                price: product.price,
                stock: Number(
                    product.variant?.find(
                        (variant) => variant.color === item.color && variant.scale === item.scale
                    )?.stock || 0
                ),
                offerStatus: product.offerStatus,
                discountPrice: product.discountPrice
            });
        }

        const productIds = updateItems.map((item) => new mongoose.Types.ObjectId(item.productId));
        if (productIds.length > 0) {
            await removeWishlistItemService(productIds, userId);
        }

        const totalAmount = updateItems.reduce((total, item) => {
            const unitPrice =
                item.offerStatus === "active" &&
                item.discountPrice != null &&
                Number.isFinite(Number(item.discountPrice)) &&
                Number(item.discountPrice) < Number(item.price)
                    ? Number(item.discountPrice)
                    : Number(item.price);
            return total + unitPrice * Number(item.quantity);
        }, 0);

        return res.json({
            success: true,
            items: updateItems,
            totalAmount
        });
    } catch (error) {
        console.error("getCartItmes error:", error);
        return res.status(500).json({ success: false, message: "Unable to load cart" });
    }
};

export const getCartSuggestions = async (req, res) => {
    try {
        const cart = await cartModel.findOne({ userId: req.session.user.id });
        const inCartIds = (cart?.items || []).map((i) => i.productId);
        const products = await productModel
            .find({ status: "list", _id: { $nin: inCartIds } })
            .sort({ createdAt: -1 })
            .limit(6)
            .lean();
        return res.json({ success: true, products });
    } catch (error) {
        console.error("getCartSuggestions error:", error);
        return res.status(500).json({ success: false, products: [] });
    }
};

export const getCartMainPage = async (req, res) => {
    try {
        const cart = await cartModel.findOne({ userId: req.session.user.id });
        const limit = 9;
        const price = cart?.items?.[0]?.price;
        const query = {
            status: "list",
            price: { $lt: Number(price) + 10000, $gt: Math.max(0, Number(price) - 10000) }
        };
        const relatedProduct = price === undefined ? [] : await relatedProductsService(query, limit);

        return res.render("user/mainCart", {
            relatedProduct: relatedProduct || []
        });
    } catch (error) {
        console.error("getCartMainPage error:", error);
        return res.status(500).send("Unable to load cart");
    }
};

export const cartItemRemove = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const itemId = req.params.id;
        if (!validId(itemId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid cart item"
            });
        }

        const result = await cartItemRemoveService(userId, itemId);
        if (!result.modifiedCount) {
            return res.status(404).json({
                success: false,
                message: "Cart item not found"
            });
        }

        return res.json({ success: true });
    } catch (error) {
        console.error("cartItemRemove error:", error);
        return res.status(500).json({ success: false, message: "Unable to remove item" });
    }
};

export const cartDrawerItemRemove = async (req, res) => {
    try {
        const { itemId, productId } = req.body;
        const userId = req.session.user.id;

        if (validId(itemId)) {
            const result = await cartDrawerItemRemoveService(itemId, userId);
            if (result.modifiedCount === 0) {
                return res.json({
                    success: false,
                    message: "Cart item not found"
                });
            }
            return res.json({
                success: true,
                message: "cart updated"
            });
        }

        if (validId(productId)) {
            const result = await cartDrawerProductRemoveService(userId, productId);
            if (result.modifiedCount === 0) {
                return res.json({
                    success: false,
                    message: "Cart item not found"
                });
            }
            return res.json({
                success: true,
                message: "Updated"
            });
        }

        return res.status(400).json({
            success: false,
            message: "Invalid cart item"
        });
    } catch (error) {
        console.error("cartDrawerItemRemove error:", error);
        return res.status(500).json({ success: false, message: "Unable to remove item" });
    }
};

export const cartDrawerUpdate = async (req, res) => {
    try {
        const { itemId, productId, quantity } = req.body;

        const qty = Number(quantity);
        if (!Number.isInteger(qty) || qty < 1) {
            return res.status(400).json({
                success: false,
                message: "Invalid quantity"
            });
        }

        const itemFilter = validId(itemId) ? { _id: itemId } : validId(productId) ? { productId } : null;
        if (!itemFilter) {
            return res.status(400).json({
                success: false,
                message: "Invalid cart item"
            });
        }

        const userId = req.session.user.id;
        const cart = await findCartWithFilter(userId, itemFilter);

        let item;
        if (itemId && validId(itemId)) {
            item = cart?.items.find((entry) => String(entry._id) === itemId);
        } else if (productId && validId(productId)) {
            item = cart?.items.find((entry) => String(entry.productId) === productId);
        }

        if (!item) {
            return res.json({
                success: false,
                message: "Cart item not found"
            });
        }

        const product = await productModel.findById(item.productId);
        const variant = product?.variant?.find((entry) => entry.color === item.color && entry.scale === item.scale);
        if (!product || !variant || qty > Number(variant.stock)) {
            return res.json({
                success: false,
                message: "Quantity greater than stock"
            });
        }

        const quantityLimit = 5;
        const itemsQuantity = cart?.items.reduce((total, entry) => total + Number(entry.quantity), 0) ?? 0;
        const totalQuantity = itemsQuantity - Number(item.quantity) + qty;

        if (totalQuantity > quantityLimit) {
            return res.json({
                success: false,
                code: "CART_LIMIT",
                message: "Purchase limit reached"
            });
        }

        const result = await cartDrawerQtyUpdate(userId, item._id, qty);
        if (!result.modifiedCount && Number(item.quantity) !== qty) {
            return res.json({
                success: false,
                message: "Cart item not found"
            });
        }

        return res.json({ success: true, quantity: qty });
    } catch (error) {
        console.error("cartDrawerUpdate error:", error);
        return res.status(500).json({ success: false, message: "Unable to update cart" });
    }
};

export const updateQuantityMainCart = async (req, res) => {
    try {
        const itemId = req.params.id;
        const quantity = req.body.quantity;
        const userId = req.session.user.id;

        if (!validId(itemId)) {
            return res.status(400).json({ success: false, message: "Invalid cart item" });
        }

        const cart = await cartModel.findOne({ userId });
        if (!cart) {
            return res.status(404).json({ success: false, message: "Cart not found" });
        }

        const newQuantity = Number(quantity);
        if (!Number.isInteger(newQuantity) || newQuantity < 1) {
            return res.status(400).json({ success: false, message: "Invalid quantity" });
        }

        const item = cart.items.id(itemId);
        if (!item) {
            return res.status(404).json({ success: false, message: "Cart item not found" });
        }

        const product = await productModel.findById(item.productId);
        const variant = product?.variant?.find(
            (entry) => entry.color === item.color && entry.scale === item.scale
        );
        if (!product || !variant || newQuantity > Number(variant.stock)) {
            return res.json({ success: false, message: "Quantity greater than stock" });
        }

        const currentTotal = cart.items.reduce((total, cartItem) => total + Number(cartItem.quantity), 0);
        const newTotal = currentTotal - Number(item.quantity) + newQuantity;
        const MAXQTY = 5;

        if (newTotal > MAXQTY) {
            return res.json({
                success: false,
                message: "Maximum 5 items allowed in cart"
            });
        }

        const result = await udpateQuantityMainCartService(cart._id, item._id, newQuantity);
        if (!result) {
            return res.status(404).json({ success: false, message: "Cart item not found" });
        }

        return res.json({ success: true, quantity: newQuantity });
    } catch (error) {
        console.error("updateQuantityMainCart error:", error);
        return res.status(500).json({ success: false, message: "Unable to update quantity" });
    }
};
