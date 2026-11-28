import { cartModel } from "../../models/cars.js";
import addressModel from "../../models/address.js";
import { createCODorderService, createRazorpayOrderService } from "../../services/user/orderService.js";
import {updateCouponDbService} from "../../services/user/couponService.js";
import { generateOrderId } from "../../utils/genOrderId.js";
import { orderModel } from "../../models/order.js";
import { productModel } from "../../models/product.js";
import { couponModal } from "../../models/coupon.js";
import razorpay from "../../config/razorpay.js";
import crypto from "crypto";
import { walletModel } from "../../models/wallet.js";
import { walletTransactionSuccessService } from "../../services/user/walletService.js";

export const getOrderPage = async (req, res) => {
    const userId = req.session.user.id;
    const orders = await orderModel.find({userId : userId, orderStatus : {$ne : "PENDING"}}).sort({createdAt : -1})
    
    return res.render("user/order", {
        orders, 
        orderId : orders.orderId
    })
};

export const getSuccessOrderPage = async (req, res) => {
    const orderId = req.params.orderId;
    const order = await orderModel.findOne({orderId});
    const {totalAmount, paymentMethod} = order;

    const arrivingDate = order.createdAt;
    arrivingDate.setDate(arrivingDate.getDate() + 5);

    if(!order){
        return
    };

    return res.render("user/orderSuccess" , {
        orderId,
        totalAmount,
        paymentMethod,
        placedAt : order.createdAt,
        arrivedAt : arrivingDate
    })
}

export const orderCanceled = async (req, res) => {
    const orderId = req.query.orderId;
    const order = orderId ? await orderModel.findOne({ orderId, userId: req.session.user.id }): null;

    return res.render("user/orderCancel",{
        orderId: order?.orderId || "",
        totalAmount: order?.totalAmount ?? "",
        paymentMethod: order?.paymentMethod || ""
    })
}

export const createCODorder = async (req, res) => {
    try {
        const {addressId, paymentMethod, cartItems, coupon} = req.body;

        const address = await addressModel.findOne({_id : addressId});
        if(!address) {
            return res.json({success : false, message : "address not found"})
        }

        const cart = await cartModel.findOne({userId : req.session.user.id});
        if(!cart) {
            return res.json({success : false, message : "Cart does not found"})
        }
        const userId = req.session.user.id;
        let totalAmount = cart?.items.reduce((total, item) => {
            return total += item.offerStatus == "active" ? item.discountPrice : item.price * item.quantity
        }, 10)

        const findCoupon = await couponModal.findOne({couponCode : coupon});

        if(findCoupon){
            if(findCoupon.discountType == "percentage"){
                totalAmount = totalAmount - totalAmount * findCoupon.discountValue / 100;
            }else if(findCoupon.discountType == "fixed"){
                totalAmount = totalAmount - discountValue
            }
        }

        const orderId = generateOrderId();

        const result = await createCODorderService(userId, address, cart.items, paymentMethod, totalAmount, orderId, cart._id, coupon);
        
        if(!result){
            setTimeout(() => {
                return res.json({success : false, message : "Order create failed", redirect : "/user/orderCancel"})
            }, 2000)
        };

        if(coupon){
            const couponUpdate = await updateCouponDbService(coupon, req.session.user.id);
            if(!couponUpdate){
                return res.status(400).json({success : false, message : "Coupon is invalid or its usage limit has been reached"});
            }
        }
        cart.items = [];
        cart.save();

        setTimeout(() => {
            return res.json({success : true, message : "Order create success", redirect : `/user/orderSuccess/${orderId}`})
        }, 3000)
    }catch (error) {
        console.error("Error in createCODorder:", error);
}
}


export const createRazorpayOrder = async (req, res) => {
    try {
        const {addressId, paymentMethod, coupon} = req.body;
        let totalAmount = 10;

        const cartItems = await cartModel.findOne({userId : req.session.user.id});

        if(!addressId || !paymentMethod || !cartItems){
            return res.json({success : false, message : "Invalid request"})
        }

        for(const item of cartItems.items){
            const product = await productModel.findOne({_id : item.productId});

            if(!product){
                return res.json({success : false, message : "Product not found"})
            }

            totalAmount += item.price * item.quantity;
        }

        // calculate totalAmount if user choose a coupon
        if(coupon){
            const coupon = await couponModal.findOne({couponCode : req.body.coupon});
            if(!coupon){
                return res.json({success : false, message : "Coupon not found"})
            }

            if(coupon.discountType === "fixed"){
                totalAmount = totalAmount - coupon.discountValue;
            }

            if(coupon.discountType === "percentage"){
                totalAmount = totalAmount - (totalAmount * coupon.discountValue / 100);
            }
        }

        if(totalAmount <= 0){
            return res.json({success : false, message : "Total amount cannot be zero or negative"})
        }

        const amountInPaise = Math.round(totalAmount * 100); // Convert to paise

        const options = {
            amount : amountInPaise ,
            currency : "INR",
            receipt : `OGC_${Date.now()}`,
        }

        const razorpayOrder = await razorpay.orders.create(options);

        if(!razorpayOrder){
            return res.json({success : false, message : "order creating failed"})
        }

        let orderId ;

        if(razorpayOrder.status === "created"){
            orderId = razorpayOrder.id;

            const cartId = await cartModel.findOne({userId : req.session.user.id})
            const createOrder = await createRazorpayOrderService(orderId, req.session.user.id, addressId, cartItems.items, paymentMethod, amountInPaise, cartId._id, totalAmount, coupon);

            if(!createOrder){
                return res.status(500).json({success : false, message : "Internal error"})
            };          
        };

        // update coupon database if user selected coupon
        if(coupon){
            const result = await updateCouponDbService(coupon, req.session.user.id);

            if(!result){
                return res.status(400).json({success : false, message : "Coupon is invalid or its usage limit has been reached"})
            }
        }

        return res.json({
            success : true,
            orderId : razorpayOrder.id,
            amount : razorpayOrder.amount,
            currency : razorpayOrder.currency,
            key : process.env.RAZORPAY_KEY_ID,
        })
    } catch (error) {
        console.error("Failed to create razorpay order error :", error)
    }
}


export const verifyRazorpayPayment = async (req, res) => {
    try {
        const {orderId, razorpay_order_id, razorpay_payment_id, razorpay_signature} = req.body;

        const order = await orderModel.findOne({orderId : orderId, userId : req.session.user.id});
        if(!order){
            return res.json({success : false, message : "Order not found", redirect : `/user/paymentFailed`})
        };

        if(order.orderId !== razorpay_order_id){
            return res.status(400).json({
                success : false,
                message : "Invalid Razorpay order ID",
                redirect : "/user/paymentFialed"
            })
        }

        if(order.paymentStatus === "PAID"){
            return res.status(200).json({
                success : true, 
                message : "Payment already verified",
                orderId : order.orderId
            })
        }

        const generatedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest("hex")

        const isAuthentic = generatedSignature === razorpay_signature;

        if(!isAuthentic){
            return res.status(400).json({
                success : false,
                message : "Payment verification failed",
                redirect : "/user/paymentFailed"
            })
        }

        order.razorpayPaymentId = razorpay_payment_id;
        order.razorpaySignature = razorpay_signature;
        order.paymentStatus = "PAID";
        order.orderStatus = "PROCESSING";

        await order.save();

        await cartModel.findOneAndUpdate(
            {userId : req.session.user.id},
            {$set : {items : []}}
        );

        return res.status(200).json({
            success : true,
            message : "Payment verified successfully",
            orderId : order._id,
            redirect : `/user/orderSuccess/${orderId}`
        })
    } catch (error) {
        console.error("Failed to verify razorpay payment error :", error)
    }
}


export const getSerchOrderDetails = async(req, res) => {
    const {search} = req.query;
    try {
        const searchResult = await orderModel.find({
            userId : req.session.user.id,
            orderId : {
                $regex : search, $options : "i"
            }
        });
        
        if(searchResult.length === 0){
            return res.json({success : true, message : "Result not found"})
        };

        return res.json({success : true, message : "Result found", orders : searchResult})
    }catch(error){
        console.error("Failed to get order search error :", error)
    }
};

export const returnEntireOrder = async (req, res) => {
    try {
        const orderId = req.params.orderId;
        const userId = req.session.user.id;
        const order = await orderModel.findOne({userId, orderId});

        if(!order){
            return res.status(404).json({success: false, message: "Order not found."});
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

            returnItems = [{
                orderItemId: item._id,
                productName: item.productName,
                quantity: returnQuantity,
                itemAmount : item.price
            }];
        } else {
            returnItems = order.items
                .filter((item) => item.quantity > 0)
                .map((item) => ({
                    orderItemId: item._id,
                    productName: item.productName,
                    quantity: item.quantity,
                    itemAmount : item.price
                }));
        };

        if (returnItems.length === 0) {
            return res.status(400).json({
                success: false,
                message: "There are no order items available to return."
            });
        };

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
                    "returnRequest.items": returnItems,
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

        req.flash("success", "Your return request is confirmed.")

        return res.json({
            success: true,
            message: "Your return request is confirmed.",
            redirectUrl: `/user/trackOrder/${encodeURIComponent(orderId)}`
        });
    } catch (error) {
        console.error("error from return entire order controller error :", error)
    }
};


export const createWalletOrder = async (req, res) => {
    try{
        const {coupon, cartItems, paymentMethod, addressId, amount} = req.body;
        const orderAmount = Number(amount);

        if(!Number.isFinite(orderAmount) || orderAmount <= 0){
            return res.status(400).json({success : false, message : "Total amount must be greater than zero"})
        }

        for(let item of cartItems) {
            const result = await cartModel.findOne({userId : req.session.user.id, "items.productId" : item.productId});

            if(!result) {
                return res.json({success : false, message : "Invalid cart items"})
            }
        }

        if(paymentMethod !== "wallet"){
            return res.json({success : false, message : "Invalid payment method"})
        }

        const address = await addressModel.findOne({userId : req.session.user.id, _id : addressId});

        if(!address) {
            return res.json({success : false, message : "Invalid address"})
        };

        const wallet = await walletModel.findOne({
            userId: req.session.user.id,
            status: "ACTIVE",
            balance: {$gte : orderAmount}
        });

        if(!wallet){
            return res.status(400).json({success : false, message : "Insufficient wallet balance."})
        };

        if(wallet.status === "BLOCKED"){
            return res.json({success : false, message : "Your wallet was blocked can't create an order"})
        }

        const walletBalance = wallet.balance - orderAmount;
        if(walletBalance < 0){
            walletBalance = 0;
        };

        const walletUpdateResult = await walletModel.findOneAndUpdate({userId : req.session.user.id, status : "ACTIVE"},{
            $set : {
                balance : walletBalance
            }
        });
        
        const genOrderId = generateOrderId();
        const cart = await cartModel.findOne({userId : req.session.user.id});
        let cartTotalAmount = 10;

        for(let item of cart.items){
            cartTotalAmount += item.price * item.quantity;
        }

        if(coupon){
            const availCoupon = await couponModal.findOne({couponCode : coupon});
            if(availCoupon.discountType === "percentage"){
                cartTotalAmount = cartTotalAmount - cartTotalAmount * availCoupon.discountValue / 100;
            }else if(availCoupon.discountType === "fixed"){
                cartTotalAmount = cartTotalAmount - availCoupon.discountValue
            }
        }
        
        const createOrder = await orderModel.create({
            userId : req.session.user.id,
            orderId : genOrderId,
            cartId : cart._id,
            orderStatus : "PROCESSING",
            items : cart.items.map(item => ({
                productId : item.productId,
                productName : item.productName,
                image : item.image,
                color : item.color,
                scale : item.scale,
                quantity : item.quantity,
                price : item.price,
            })),
            coupon : coupon ? coupon : null,
            totalAmount : cartTotalAmount,
            paymentMethod : "wallet",
            paymentStatus : "PAID",
            shippingAddress : {
                name : address.name,
                phone : address.phoneNumber,
                addressLine : address.addressLine,
                city : address.city,
                state : address.state,
                pincode : address.pincode
            }
        });

        if(!createOrder){
            return res.json({
                success : false,
                message : "Order creating failed"
            })
        }

        const walletTransaction = walletTransactionSuccessService(req.session.user.id, orderAmount, genOrderId, `Order created ${genOrderId}`);

        if(!walletTransaction){
            console.log("wallet transaction failed");
        }

        if(!walletUpdateResult){
            return res.json({
                success : false,
                message : "Wallet update failed"
            })
        }

        if(coupon){
            const result = await updateCouponDbService(coupon)

            if(!result){
                return res.status(400).json({success : false, message : "Coupon is invalid or its usage limit has been reached"})
            }
        };

        for(let item of cartItems){
            const result = await productModel.findOneAndUpdate({
                _id : item.productId,
                variant : {
                    $elemMatch : {
                        color : item.color,
                        scale : item.scale,
                    }
                }
            }, {
                $inc : {
                    "variant.$.stock" : -item.quantity
                }}
            );
        }

        const orderId = genOrderId;
        setTimeout(() => {
                return res.json({success : true, message : "Order create success", redirect : `/user/orderSuccess/${orderId}`, type : "wallet"})
            }, 3000)
    }catch(error){
        console.error(error)
    }
}