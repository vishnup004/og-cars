import mongoose from "mongoose";
import { orderModel } from "../../models/order.js";
import { productModel } from "../../models/product.js";
import addressModel from "../../models/address.js";
import { cartModel } from "../../models/cars.js";

export const createCODorderService = async (
    userId,
    address,
    orderItems,
    paymentMethod,
    totalAmount,
    orderId,
    cartId,
    coupon
) => {
    const normalizedItems = orderItems.map((item) => ({
        productId: new mongoose.Types.ObjectId(item.productId),
        productName: item.productName,
        image: item.image || "",
        color: item.color,
        scale: item.scale,
        quantity: item.quantity,
        price: Number(item.price)
    }));

    const res = await orderModel.create({
        userId: new mongoose.Types.ObjectId(userId),
        orderId,
        cartId,
        items: normalizedItems,
        shippingAddress: {
            name: address.name,
            phone: address.phoneNumber,
            addressLine: address.addressLine,
            city: address.city,
            state: address.state,
            pincode: address.pincode
        },
        coupon: coupon || null,
        orderStatus: "PROCESSING",
        totalAmount,
        paymentMethod
    });

    for (const item of normalizedItems) {
        await productModel.updateOne(
            {
                _id: item.productId,
                variant: {
                    $elemMatch: {
                        color: item.color,
                        scale: item.scale
                    }
                }
            },
            {
                $inc: { "variant.$.stock": -item.quantity }
            }
        );
    }

    return res;
};

export const createRazorpayOrderService = async (
    orderId,
    userId,
    addressId,
    orderItems,
    paymentMethod,
    _amountInPaise,
    cartId,
    totalAmount,
    coupon
) => {
    const address = await addressModel.findOne({ _id: addressId, userId });
    if (!address) return null;

    const result = await orderModel.create({
        userId: new mongoose.Types.ObjectId(userId),
        orderId,
        cartId,
        items: orderItems.map((item) => ({
            productId: new mongoose.Types.ObjectId(item.productId),
            productName: item.productName,
            quantity: item.quantity,
            price: Number(item.price),
            color: item.color,
            scale: item.scale,
            image: item.image || ""
        })),
        shippingAddress: {
            name: address.name,
            phone: address.phoneNumber,
            addressLine: address.addressLine,
            city: address.city,
            state: address.state,
            pincode: address.pincode
        },
        coupon: coupon || null,
        paymentMethod,
        totalAmount
    });

    if (!result) {
        return null;
    }

    for (const item of orderItems) {
        await productModel.updateOne(
            {
                _id: item.productId,
                variant: {
                    $elemMatch: {
                        color: item.color,
                        scale: item.scale
                    }
                }
            },
            {
                $inc: { "variant.$.stock": -item.quantity }
            }
        );
    }

    return result;
};
