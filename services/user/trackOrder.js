import mongoose from "mongoose";
import { orderModel } from "../../models/order.js";
import { walletModel } from "../../models/wallet.js";
import { walletTransactionSuccessService } from "./walletService.js";
import { productModel } from "../../models/product.js";
import { couponModal } from "../../models/coupon.js";

export const cancelItemTrackOrderService = async (quantity, cancelId, orderId, item, reason) => {
    let canceledPrice = item.price * quantity;
    const order = await orderModel.findOne({orderId});

    if(order.coupon != null){
        const usedCoupon = await couponModal.findOne({couponCode : order.coupon});

        let discountAmount = 0;
        if(usedCoupon.discountType === "percentage"){
            discountAmount = order.items.reduce((total, item) => {
                total += item.price
                return total
            }, 0) * usedCoupon.discountValue / 100;

            canceledPrice = canceledPrice - discountAmount * quantity;
        }else if(usedCoupon.discountType === "fixed"){
            discountAmount = usedCoupon.discountValue

            canceledPrice = canceledPrice - discountAmount * quantity
        }
    }

    const result = await orderModel.updateOne(
        {
            orderId,
            "items._id" : new mongoose.Types.ObjectId(cancelId)
        }, {
            $inc : {
                "items.$.quantity" : -quantity,
                totalAmount : -canceledPrice
            },

            $push : { 
                cancelItems : {
                    productId : cancelId, 
                    quantity,
                    reason, 
                }
            }
        });

        const productResult = await productModel.updateOne(
            {
                _id : item.productId,
                variant : {
                    $elemMatch : {
                        color : item.color,
                        scale : item.scale,
                    }
                }

            }, {
            $inc : {
                "variant.$.stock" : quantity
            }}
        )
    return result;
} 

export const updateOrderStatusCanceled = async (orderId) => {
    await orderModel.updateOne({orderId : orderId}, {
        $set : {orderStatus : "CANCELLED"}
    })
}

export const cancelAllitemsService = async (orderId, userId) => {
    const order = await orderModel.findOne({userId, orderId})
    const result = await orderModel.updateOne({userId , orderId } , {
        $set : {orderStatus : "CANCELLED"},
        $push : {
            cancelItems : order.items
        }
    });

    if(order.paymentMethod === "wallet" || order.paymentMethod === "razorpay"){
        await walletModel.updateOne({userId}, {
            $inc : {
                balance : order.totalAmount
            }
        });

        await walletTransactionSuccessService(userId, order.totalAmount, orderId, `Refund for cancelled order ${orderId}`, "CREDIT");
    }

    for(let product of order.items){
        const result = await productModel.updateOne({
            _id : product.productId,
            variant : {
                $elemMatch : {
                    color : product.color,
                    scale : product.scale,
                }
            }
        }, {
            $inc : {
                "variant.$.stock" : product.quantity
            }
        })
    }
    return result;
}