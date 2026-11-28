import mongoose, { mongo } from "mongoose";
import { orderModel } from "../../models/order.js";
import { productModel } from "../../models/product.js";
import addressModel from "../../models/address.js";
import { cartModel } from "../../models/cars.js";
import { walletModel } from "../../models/wallet.js";
import { couponModal } from "../../models/coupon.js";
import offerModel from "../../models/offer.js";

export const createCODorderService = async (
  userId,
  address,
  cartItems,
  paymentMethod,
  totalAmount,
  orderId,
  cartId,
  coupon
) => {
  const orderItem = cartItems.map((item) => {
    return {
      productId: new mongoose.Types.ObjectId(item.productId),
      productName: item.productName,
      image: item.image,
      color: item.color,
      scale: item.scale,
      quantity: item.quantity,
      price: item.discountPrice && item.offerStatus === "active" ? item.discountPrice : item.price,
    };
  });

  const res = await orderModel.create({
    userId: new mongoose.Types.ObjectId(userId),
    orderId: orderId,
    cartId: cartId,
    items: orderItem,
    shippingAddress: {
      name: address.name,
      phone: address.phoneNumber,
      addressLine: address.addressLine,
      city: address.city,
      state: address.state,
      pincode: address.pincode,
    },
    coupon : coupon ? coupon : null,
    orderStatus : "PROCESSING",
    totalAmount: totalAmount,
    paymentMethod: paymentMethod,
  });

  for (let item of orderItem) {
    await productModel.updateOne(
      {
        _id : item.productId,
        variant: {
          $elemMatch: {
            color: item.color,
            scale: item.scale,
          },
        },
      },
      {
        $inc: { "variant.$.stock": -item.quantity },
      },
    );
  }



  return res;
};


export const createRazorpayOrderService = async (
  orderId,
  userId,
  addressId,
  cartItems,
  paymentMethod,
  totalAmount,
  cartId,
  amount,
  coupon
) => {

  const address = await addressModel.findOne({_id : addressId});

  const result = await orderModel.create({
    userId : new mongoose.Types.ObjectId(userId),
    orderId : orderId,
    cartId : cartId,
    items : cartItems.map((item) => ({
      productId : new mongoose.Types.ObjectId(item.productId),
      productName : item.productName,
      quantity : item.quantity,
      price : item.price,
      color : item.color,
      scale : item.scale,
      image : item.image
    })),
    shippingAddress : {
      name : address.name,
      phone : address.phoneNumber,
      addressLine : address.addressLine,
      city : address.city,
      state : address.state,
      pincode : address.pincode
    },
    coupon : coupon ? coupon : null,
    paymentMethod,
    totalAmount : amount,
  });

  if(!result){
    console.log("order place failed via razorpay")
    return result;
  }else if(result) {

    if(paymentMethod === "wallet"){
    const wallet = await walletModel.findOneAndUpdate({
      userId,
      status: "ACTIVE",
      balance: { $gte: amount },
    }, {
        $inc : {
          balance : -amount
        }
      });

      if(!wallet){
      await orderModel.deleteOne({ _id: result._id });
      return null;
      }

      console.log("wallet updated done")

    }

    const products = await cartModel.findOne({userId : userId});

    for(let product of products.items){
      const updateProduct = await productModel.updateOne({
        _id : product.productId,
        variant: {
          $elemMatch: {
            color: product.color,
            scale: product.scale,
          },
        },
      },
      {
         $inc: { "variant.$.stock": -product.quantity },
      }
    )
    }
  }

  return result;
};