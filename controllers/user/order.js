import { cartModel } from "../../models/cars.js";
import addressModel from "../../models/address.js";
import { createCODorderService, createRazorpayOrderService } from "../../services/user/orderService.js";
import { updateCouponDbService } from "../../services/user/couponService.js";
import { generateOrderId } from "../../utils/genOrderId.js";
import { orderModel } from "../../models/order.js";
import { productModel } from "../../models/product.js";
import { couponModal } from "../../models/coupon.js";
import razorpay from "../../config/razorpay.js";
import crypto from "crypto";
import { walletModel } from "../../models/wallet.js";
import { walletTransactionSuccessService } from "../../services/user/walletService.js";

const TAX_AMOUNT = 10;

async function decrementOrderStock(items) {
    for (const item of items) {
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
}

async function buildValidatedOrderItems(cartItems) {
    let subtotal = 0;
    const resolvedItems = [];

    for (const item of cartItems) {
        const product = await productModel.findOne({ _id: item.productId, status: "list" });
        if (!product) {
            return { error: `${item.productName || "A product"} is no longer available.` };
        }

        const variant = product.variant?.find(
            (v) => v.color === item.color && v.scale === item.scale
        );
        if (!variant || Number(variant.stock) < Number(item.quantity)) {
            return { error: `Insufficient stock for ${product.productName}.` };
        }

        const hasOffer =
            product.offerStatus === "active" &&
            product.discountPrice != null &&
            Number.isFinite(Number(product.discountPrice)) &&
            Number(product.discountPrice) < Number(product.price);
        const unitPrice = Number((hasOffer ? Number(product.discountPrice) : Number(product.price)).toFixed(2));

        subtotal += unitPrice * Number(item.quantity);
        resolvedItems.push({
            productId: product._id,
            productName: product.productName,
            quantity: Number(item.quantity),
            color: item.color,
            scale: item.scale,
            image: product.images?.[0] || item.image || "",
            price: unitPrice
        });
    }

    return { subtotal, resolvedItems };
}

async function computeCouponDiscount(couponCode, subtotal, userId) {
    if (!couponCode) return { discount: 0, code: null };
    const normalizedCode = String(couponCode).trim().toUpperCase();
    const now = new Date();

    let foundCoupon = await couponModal.findOne({
        couponCode: normalizedCode,
        couponType: "referal",
        newUser: userId,
        status: "active",
        $expr: { $lt: [{ $ifNull: ["$couponUsedCount", 0] }, "$usageLimit"] }
    });

    if (!foundCoupon) {
        foundCoupon = await couponModal.findOne({
            couponCode: normalizedCode,
            couponType: "general",
            status: "active",
            startDate: { $lte: now },
            $or: [{ endDate: null }, { endDate: { $gte: now } }],
            $expr: { $lt: [{ $ifNull: ["$couponUsedCount", 0] }, "$usageLimit"] }
        });
    }

    if (!foundCoupon) {
        return { error: "Coupon is invalid, expired, or its usage limit has been reached." };
    }

    if (
        foundCoupon.couponType === "general" &&
        (subtotal < Number(foundCoupon.minOrderLimit || 0) ||
            (Number(foundCoupon.maxOrderLimit) > 0 && subtotal > Number(foundCoupon.maxOrderLimit)))
    ) {
        return { error: "Your order does not meet this coupon's order limit." };
    }

    let discount = 0;
    if (foundCoupon.discountType === "percentage") {
        discount = (subtotal * Number(foundCoupon.discountValue)) / 100;
    } else if (foundCoupon.discountType === "fixed") {
        discount = Number(foundCoupon.discountValue);
    }

    discount = Math.min(Math.max(0, discount), subtotal);
    return { discount, code: foundCoupon.couponCode };
}

export const getOrderPage = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const orders = await orderModel
            .find({
                userId,
                $or: [
                    { orderStatus: { $ne: "PENDING" } },
                    { paymentStatus: "FAILED" }
                ]
            })
            .sort({ createdAt: -1 });

        return res.render("user/order", {
            orders
        });
    } catch (error) {
        console.error("getOrderPage error:", error);
        return res.status(500).send("Unable to load orders");
    }
};

export const getSuccessOrderPage = async (req, res) => {
    try {
        const orderId = req.params.orderId;
        const order = await orderModel.findOne({ orderId, userId: req.session.user.id });

        if (!order) {
            return res.redirect("/user/order");
        }

        const { totalAmount, paymentMethod } = order;
        const arrivingDate = new Date(order.createdAt || Date.now());
        arrivingDate.setDate(arrivingDate.getDate() + 5);

        return res.render("user/orderSuccess", {
            orderId,
            totalAmount,
            paymentMethod,
            placedAt: order.createdAt,
            arrivedAt: arrivingDate
        });
    } catch (error) {
        console.error("getSuccessOrderPage error:", error);
        return res.redirect("/user/order");
    }
};

export const orderCanceled = async (req, res) => {
    try {
        const orderId = req.query.orderId;
        const order = orderId ? await orderModel.findOne({ orderId, userId: req.session.user.id }) : null;

        return res.render("user/orderCancel", {
            orderId: order?.orderId || orderId || "",
            totalAmount: order?.totalAmount ?? req.query.totalAmount ?? "",
            paymentMethod: order?.paymentMethod || req.query.paymentMethod || ""
        });
    } catch (error) {
        console.error("orderCanceled error:", error);
        return res.redirect("/user/order");
    }
};

export const createCODorder = async (req, res) => {
    try {
        const { addressId, paymentMethod, coupon } = req.body;
        const userId = req.session.user.id;

        const address = await addressModel.findOne({ _id: addressId, userId });
        if (!address) {
            return res.status(400).json({ success: false, message: "Address not found" });
        }

        const cart = await cartModel.findOne({ userId });
        if (!cart || !cart.items || cart.items.length === 0) {
            return res.status(400).json({ success: false, message: "Cart is empty" });
        }

        const validation = await buildValidatedOrderItems(cart.items);
        if (validation.error) {
            return res.status(400).json({ success: false, message: validation.error });
        }

        const couponResult = await computeCouponDiscount(coupon, validation.subtotal, userId);
        if (couponResult.error) {
            return res.status(400).json({ success: false, message: couponResult.error });
        }

        const totalAmount = Math.max(0, Number((validation.subtotal + TAX_AMOUNT - couponResult.discount).toFixed(2)));

        if (couponResult.code) {
            const couponUpdate = await updateCouponDbService(couponResult.code, userId);
            if (!couponUpdate) {
                return res.status(400).json({
                    success: false,
                    message: "Coupon is invalid or its usage limit has been reached"
                });
            }
        }

        const orderId = generateOrderId();
        const result = await createCODorderService(
            userId,
            address,
            validation.resolvedItems,
            paymentMethod,
            totalAmount,
            orderId,
            cart._id,
            couponResult.code
        );

        if (!result) {
            return res.status(500).json({
                success: false,
                message: "Order creation failed",
                redirect: "/user/orderCancel"
            });
        }

        cart.items = [];
        await cart.save();

        return res.json({
            success: true,
            message: "Order create success",
            redirect: `/user/orderSuccess/${encodeURIComponent(orderId)}`
        });
    } catch (error) {
        console.error("Error in createCODorder:", error);
        return res.status(500).json({ success: false, message: "Unable to create order" });
    }
};

export const createRazorpayOrder = async (req, res) => {
    try {
        const { addressId, paymentMethod, coupon } = req.body;
        const userId = req.session.user.id;

        const cart = await cartModel.findOne({ userId });
        if (!addressId || !paymentMethod || !cart || !cart.items || cart.items.length === 0) {
            return res.status(400).json({ success: false, message: "Invalid request or empty cart" });
        }

        const address = await addressModel.findOne({ _id: addressId, userId });
        if (!address) {
            return res.status(400).json({ success: false, message: "Address not found" });
        }

        const validation = await buildValidatedOrderItems(cart.items);
        if (validation.error) {
            return res.status(400).json({ success: false, message: validation.error });
        }

        const couponResult = await computeCouponDiscount(coupon, validation.subtotal, userId);
        if (couponResult.error) {
            return res.status(400).json({ success: false, message: couponResult.error });
        }

        const totalAmount = Math.max(0, Number((validation.subtotal + TAX_AMOUNT - couponResult.discount).toFixed(2)));
        if (totalAmount <= 0) {
            return res.status(400).json({ success: false, message: "Total amount cannot be zero or negative" });
        }

        const amountInPaise = Math.round(totalAmount * 100);
        const razorpayOrder = await razorpay.orders.create({
            amount: amountInPaise,
            currency: "INR",
            receipt: `OGC_${Date.now()}`
        });

        if (!razorpayOrder || razorpayOrder.status !== "created") {
            return res.status(500).json({ success: false, message: "Order creating failed" });
        }

        if (couponResult.code) {
            const couponUpdated = await updateCouponDbService(couponResult.code, userId);
            if (!couponUpdated) {
                return res.status(400).json({
                    success: false,
                    message: "Coupon is invalid or its usage limit has been reached"
                });
            }
        }

        const createOrder = await createRazorpayOrderService(
            razorpayOrder.id,
            userId,
            addressId,
            validation.resolvedItems,
            paymentMethod,
            amountInPaise,
            cart._id,
            totalAmount,
            couponResult.code
        );

        if (!createOrder) {
            return res.status(500).json({ success: false, message: "Internal error" });
        }

        return res.json({
            success: true,
            orderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            key: process.env.RAZORPAY_KEY_ID
        });
    } catch (error) {
        console.error("Failed to create razorpay order error :", error);
        return res.status(500).json({ success: false, message: "Unable to create Razorpay order" });
    }
};

export const verifyRazorpayPayment = async (req, res) => {
    try {
        const { orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const userId = req.session.user.id;

        const order = await orderModel.findOne({ orderId, userId });
        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found",
                redirect: "/user/paymentFailed"
            });
        }

        if (order.orderId !== razorpay_order_id) {
            return res.status(400).json({
                success: false,
                message: "Invalid Razorpay order ID",
                redirect: "/user/paymentFailed"
            });
        }

        if (order.paymentStatus === "PAID") {
            return res.status(200).json({
                success: true,
                message: "Payment already verified",
                orderId: order.orderId,
                redirect: `/user/orderSuccess/${encodeURIComponent(order.orderId)}`
            });
        }

        if (!razorpay_payment_id || !razorpay_signature || !process.env.RAZORPAY_KEY_SECRET) {
            await orderModel.updateOne(
                { _id: order._id, paymentStatus: "PENDING" },
                { $set: { paymentStatus: "FAILED", orderStatus: "FAILED" } }
            );
            return res.status(400).json({
                success: false,
                message: "Payment verification details missing",
                redirect: `/user/paymentFailed?orderId=${encodeURIComponent(order.orderId)}`
            });
        }

        const generatedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest("hex");

        if (generatedSignature !== razorpay_signature) {
            await orderModel.updateOne(
                { _id: order._id, paymentStatus: "PENDING" },
                { $set: { paymentStatus: "FAILED", orderStatus: "FAILED" } }
            );
            return res.status(400).json({
                success: false,
                message: "Payment verification failed",
                redirect: `/user/paymentFailed?orderId=${encodeURIComponent(order.orderId)}`
            });
        }

        const updatedOrder = await orderModel.findOneAndUpdate(
            { _id: order._id, userId, paymentStatus: { $ne: "PAID" } },
            {
                $set: {
                    razorpayPaymentId: razorpay_payment_id,
                    razorpaySignature: razorpay_signature,
                    paymentStatus: "PAID",
                    orderStatus: "PROCESSING"
                }
            },
            { returnDocument: "after" }
        );

        if (!updatedOrder) {
            return res.status(200).json({
                success: true,
                message: "Payment already verified",
                orderId: order.orderId,
                redirect: `/user/orderSuccess/${encodeURIComponent(order.orderId)}`
            });
        }

        await decrementOrderStock(updatedOrder.items);
        await cartModel.findOneAndUpdate({ userId }, { $set: { items: [] } });

        return res.status(200).json({
            success: true,
            message: "Payment verified successfully",
            orderId: updatedOrder.orderId,
            redirect: `/user/orderSuccess/${encodeURIComponent(orderId)}`
        });
    } catch (error) {
        console.error("Failed to verify razorpay payment error :", error);
        return res.status(500).json({
            success: false,
            message: "Unable to verify payment",
            redirect: "/user/paymentFailed"
        });
    }
};

export const markRazorpayPaymentFailed = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { orderId, razorpay_order_id, razorpay_payment_id } = req.body || {};
        const targetOrderId = razorpay_order_id || orderId;

        if (!targetOrderId) {
            return res.status(400).json({ success: false, message: "Order ID is required" });
        }

        const updateFields = {
            paymentStatus: "FAILED",
            orderStatus: "FAILED"
        };
        if (razorpay_payment_id) {
            updateFields.razorpayPaymentId = razorpay_payment_id;
        }

        const order = await orderModel.findOneAndUpdate(
            {
                userId,
                orderId: targetOrderId,
                paymentMethod: "razorpay",
                paymentStatus: "PENDING"
            },
            { $set: updateFields },
            { returnDocument: "after" }
        );

        if (!order) {
            const existing = await orderModel.findOne({ userId, orderId: targetOrderId });
            if (!existing) {
                return res.status(404).json({ success: false, message: "Order not found" });
            }
            return res.json({
                success: true,
                message: "Order status already recorded",
                orderId: existing.orderId
            });
        }

        return res.json({
            success: true,
            message: "Failed order recorded",
            orderId: order.orderId
        });
    } catch (error) {
        console.error("markRazorpayPaymentFailed error:", error);
        return res.status(500).json({ success: false, message: "Unable to record failed payment" });
    }
};

export const getPaymentFailedPage = async (req, res) => {
    try {
        const orderId = String(req.query.orderId || "").trim();
        const order = orderId
            ? await orderModel.findOne({ orderId, userId: req.session.user.id })
            : null;

        return res.render("user/paymentFailed", {
            orderId: order?.orderId || orderId || "",
            totalAmount: order?.totalAmount ?? null
        });
    } catch (error) {
        console.error("getPaymentFailedPage error:", error);
        return res.render("user/paymentFailed");
    }
};

export const getSerchOrderDetails = async (req, res) => {
    try {
        const search = String(req.query.search || "").trim();
        const query = {
            userId: req.session.user.id,
            $and: [
                {
                    $or: [
                        { orderStatus: { $ne: "PENDING" } },
                        { paymentStatus: "FAILED" }
                    ]
                }
            ]
        };
        if (search) {
            const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            query.$and.push({
                $or: [
                    { orderId: { $regex: escaped, $options: "i" } },
                    { "items.productName": { $regex: escaped, $options: "i" } }
                ]
            });
        }

        const searchResult = await orderModel.find(query).sort({ createdAt: -1 });
        return res.json({
            success: true,
            message: searchResult.length ? "Result found" : "Result not found",
            orders: searchResult
        });
    } catch (error) {
        console.error("Failed to get order search error :", error);
        return res.status(500).json({ success: false, message: "Unable to search orders", orders: [] });
    }
};

export const returnEntireOrder = async (req, res) => {
    try {
        const orderId = req.params.orderId;
        const userId = req.session.user.id;
        const order = await orderModel.findOne({ userId, orderId });

        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found." });
        }

        if (order.orderStatus !== "DELIVERED") {
            return res.status(400).json({
                success: false,
                message: "Only delivered orders can be returned."
            });
        }

        if (order.returnRequest?.status && order.returnRequest.status !== "NONE") {
            return res.status(409).json({
                success: false,
                message: "A return request has already been submitted for this order."
            });
        }

        const { reason, notes = "" } = req.body || {};
        const validReasons = [
            "Damaged or defective",
            "Wrong item received",
            "Item does not match description",
            "Changed my mind",
            "Other"
        ];

        if (!validReasons.includes(reason) || typeof notes !== "string" || notes.length > 500) {
            return res.status(400).json({
                success: false,
                message: "Choose a valid return reason and keep additional details under 500 characters."
            });
        }

        const isItemReturn = req.path.includes("/return-item/");
        let returnItems;

        if (isItemReturn) {
            const { itemId, quantity } = req.body;
            const item = order.items.find((orderItem) => orderItem._id.toString() === itemId);
            const returnQuantity = Number(quantity);

            if (!item || !Number.isInteger(returnQuantity) || returnQuantity < 1 || returnQuantity > item.quantity) {
                return res.status(400).json({
                    success: false,
                    message: "Choose a valid item and return quantity."
                });
            }

            returnItems = [
                {
                    orderItemId: item._id,
                    productName: item.productName,
                    quantity: returnQuantity,
                    itemAmount: item.price
                }
            ];
        } else {
            returnItems = order.items
                .filter((item) => item.quantity > 0)
                .map((item) => ({
                    orderItemId: item._id,
                    productName: item.productName,
                    quantity: item.quantity,
                    itemAmount: item.price
                }));
        }

        if (returnItems.length === 0) {
            return res.status(400).json({
                success: false,
                message: "There are no order items available to return."
            });
        }

        const requestedAt = new Date();
        const updatedOrder = await orderModel.findOneAndUpdate(
            {
                userId,
                orderId,
                orderStatus: "DELIVERED",
                $or: [
                    { "returnRequest.status": "NONE" },
                    { "returnRequest.status": null },
                    { "returnRequest.status": { $exists: false } }
                ]
            },
            {
                $set: {
                    "returnRequest.status": "REQUESTED",
                    "returnRequest.scope": isItemReturn ? "ITEM" : "ORDER",
                    "returnRequest.requestedAt": requestedAt,
                    "returnRequest.reason": reason,
                    "returnRequest.notes": notes.trim(),
                    "returnRequest.items": returnItems
                }
            },
            { returnDocument: "after" }
        );

        if (!updatedOrder) {
            return res.status(409).json({
                success: false,
                message: "A return request has already been submitted for this order."
            });
        }

        req.flash("success", "Your return request is confirmed.");

        return res.json({
            success: true,
            message: "Your return request is confirmed.",
            redirectUrl: `/user/trackOrder/${encodeURIComponent(orderId)}`
        });
    } catch (error) {
        console.error("error from return entire order controller error :", error);
        return res.status(500).json({ success: false, message: "Unable to submit return request." });
    }
};

export const createWalletOrder = async (req, res) => {
    try {
        const { coupon, paymentMethod, addressId } = req.body;
        const userId = req.session.user.id;

        if (paymentMethod !== "wallet") {
            return res.status(400).json({ success: false, message: "Invalid payment method" });
        }

        const address = await addressModel.findOne({ userId, _id: addressId });
        if (!address) {
            return res.status(400).json({ success: false, message: "Invalid address" });
        }

        const cart = await cartModel.findOne({ userId });
        if (!cart || !cart.items || cart.items.length === 0) {
            return res.status(400).json({ success: false, message: "Cart is empty" });
        }

        const validation = await buildValidatedOrderItems(cart.items);
        if (validation.error) {
            return res.status(400).json({ success: false, message: validation.error });
        }

        const couponResult = await computeCouponDiscount(coupon, validation.subtotal, userId);
        if (couponResult.error) {
            return res.status(400).json({ success: false, message: couponResult.error });
        }

        const cartTotalAmount = Math.max(0, Number((validation.subtotal + TAX_AMOUNT - couponResult.discount).toFixed(2)));
        if (cartTotalAmount <= 0) {
            return res.status(400).json({ success: false, message: "Total amount must be greater than zero" });
        }

        const existingWallet = await walletModel.findOne({ userId });
        if (!existingWallet) {
            return res.status(400).json({ success: false, message: "Wallet not found." });
        }
        if (existingWallet.status === "BLOCKED") {
            return res.status(403).json({ success: false, message: "Your wallet is blocked." });
        }

        const walletUpdateResult = await walletModel.findOneAndUpdate(
            {
                userId,
                status: "ACTIVE",
                balance: { $gte: cartTotalAmount }
            },
            {
                $inc: { balance: -cartTotalAmount }
            },
            { returnDocument: "after" }
        );

        if (!walletUpdateResult) {
            return res.status(400).json({ success: false, message: "Insufficient wallet balance." });
        }

        if (couponResult.code) {
            const couponUpdated = await updateCouponDbService(couponResult.code, userId);
            if (!couponUpdated) {
                await walletModel.updateOne({ userId }, { $inc: { balance: cartTotalAmount } });
                return res.status(400).json({
                    success: false,
                    message: "Coupon is invalid or its usage limit has been reached"
                });
            }
        }

        const genOrderId = generateOrderId();
        const createdOrder = await orderModel.create({
            userId,
            orderId: genOrderId,
            cartId: cart._id,
            orderStatus: "PROCESSING",
            items: validation.resolvedItems,
            coupon: couponResult.code,
            totalAmount: cartTotalAmount,
            paymentMethod: "wallet",
            paymentStatus: "PAID",
            shippingAddress: {
                name: address.name,
                phone: address.phoneNumber,
                addressLine: address.addressLine,
                city: address.city,
                state: address.state,
                pincode: address.pincode
            }
        });

        if (!createdOrder) {
            await walletModel.updateOne({ userId }, { $inc: { balance: cartTotalAmount } });
            return res.status(500).json({
                success: false,
                message: "Order creating failed"
            });
        }

        await walletTransactionSuccessService(
            userId,
            cartTotalAmount,
            genOrderId,
            `Order created ${genOrderId}`,
            "DEBIT"
        );

        await decrementOrderStock(validation.resolvedItems);

        cart.items = [];
        await cart.save();

        return res.json({
            success: true,
            message: "Order create success",
            redirect: `/user/orderSuccess/${encodeURIComponent(genOrderId)}`,
            type: "wallet"
        });
    } catch (error) {
        console.error("createWalletOrder error:", error);
        return res.status(500).json({ success: false, message: "Unable to create wallet order" });
    }
};
