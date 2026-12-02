import mongoose from "mongoose";
import { cartModel } from "../../models/cars.js";
import { productModel } from "../../models/product.js";
import wishlistModal from "../../models/wishlist.js";

export const createNewCart = async (data) => {
    try {
        const result = await cartModel.create({
            userId: data.userId,
            items: [
                {
                    productId: data.productId,
                    productName: data.productName,
                    quantity: data.quantity,
                    color: data.color,
                    scale: data.scale,
                    image: data.image,
                    price: data.price
                }
            ]
        });
        return result;
    } catch (error) {
        console.error("createNewCart error:", error);
        return null;
    }
};

export const updateProductQuantityService = async (userId, itemId, qty) => {
    try {
        const result = await cartModel.findOneAndUpdate(
            {
                userId,
                "items._id": itemId
            },
            {
                $set: { "items.$.quantity": qty }
            },
            { returnDocument: "after" }
        );
        return result;
    } catch (error) {
        console.error("updateProductQuantityService error:", error);
        return null;
    }
};

export const updateCartService = async (cartId, product) => {
    try {
        const res = await cartModel.findByIdAndUpdate(
            cartId,
            {
                $push: {
                    items: {
                        productId: product.productId,
                        productName: product.productName,
                        quantity: product.quantity,
                        color: product.color,
                        scale: product.scale,
                        image: product.image,
                        price: product.price
                    }
                }
            },
            { returnDocument: "after" }
        );
        return res;
    } catch (error) {
        console.error("updateCartService error:", error);
        return null;
    }
};

export const relatedProductsService = async (query, limit) => {
    try {
        const result = await productModel.find(query).limit(limit);
        return result;
    } catch (error) {
        console.error("relatedProductsService error:", error);
        return [];
    }
};

export const cartItemRemoveService = async (userId, itemId) => {
    return await cartModel.updateOne(
        { userId, "items._id": itemId },
        { $pull: { items: { _id: itemId } } }
    );
};

export const cartDrawerItemRemoveService = async (itemId, userId) => {
    return await cartModel.updateOne(
        { userId, "items._id": itemId },
        { $pull: { items: { _id: itemId } } }
    );
};

export const cartDrawerProductRemoveService = async (userId, productId) => {
    return await cartModel.updateOne(
        { userId, "items.productId": productId },
        { $pull: { items: { productId } } }
    );
};

export const findCartWithFilter = async (userId, itemFilter) => {
    return await cartModel.findOne({
        userId,
        items: { $elemMatch: itemFilter }
    });
};

export const cartDrawerQtyUpdate = async (userId, itemId, qty) => {
    return await cartModel.updateOne(
        { userId, "items._id": itemId },
        { $set: { "items.$.quantity": qty } }
    );
};

export const udpateQuantityMainCartService = async (cartId, itemId, qty) => {
    return await cartModel.findOneAndUpdate(
        {
            _id: new mongoose.Types.ObjectId(cartId),
            "items._id": itemId
        },
        { $set: { "items.$.quantity": qty } },
        { returnDocument: "after" }
    );
};

export const removeCartService = async (cartId) => {
    return await cartModel.deleteOne({ _id: cartId });
};

export const removeWishlistItemService = async (productIds, userId) => {
    return await wishlistModal.updateOne(
        { user: new mongoose.Types.ObjectId(userId) },
        { $pull: { products: { $in: productIds } } }
    );
};
