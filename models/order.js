import mongoose from "mongoose";

const order = mongoose.Schema({
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        required : true
    },

    orderId : {
        type : String,
        required : true,
        unique : true
    },

    cartId : {
        type : mongoose.Schema.Types.ObjectId,
        required : true,
    },

    orderStatus: { 
        type: String, 
        enum: [ 
            "PENDING", 
            "PROCESSING", 
            "SHIPPED", 
            "DELIVERED", 
            "CANCELLED",
            "FAILED"
        ], 
        default: "PENDING" 
    },

    returnRequest: {
        status: {
            type: String,
            enum: [
                "NONE", 
                "REQUESTED", 
                "ACCEPTED",
                "REJECTED",
                "PICKUP_SCHEDULED", 
                "RECEIVED", 
                "REFUNDED"
            ],
            default: "NONE"
        },

        scope: {
            type: String,
            enum: ["ORDER", "ITEM"]
        },
        requestedAt: Date,
        reason: String,
        notes: {
            type: String,
            maxlength: 500
        },
        
        items: [{
            orderItemId: {
                type: mongoose.Schema.Types.ObjectId,
                required: true
            },
            productName: {
                type: String,
                required: true
            },

            quantity: {
                type: Number,
                required: true,
                min: 1
            },

            itemAmount : {
                type : Number, 
                required : true,
            }
        }],

        pickupDate : {type : String},
        pickupTimeSlot : {type : String},
        courierPartner : {type : String},
        pickupAddress : {type : String},
        contactPhone : {type : String},
        pickupNotes : {type : String, default : ""}
    },

    items : [
        {
            productId : {
                type : mongoose.Schema.Types.ObjectId,
                required : true
            }, 
            productName: { 
                type: String, 
                required: true 
            },
            image: { 
                type: String,
                required : true 
            },
            color: { 
                type: String, 
                required: true 
            },
            scale: { 
                type: String, 
                required: true 
            },
            quantity: { 
                type: Number, 
                required: true, 
                min: 1 
            },
            price: { 
                type: Number, 
                required: true, 
                min: 0 
            },
            offerAmount : {
                type : Number, 
                min : 0
            }
        }
    ],
    shippingAddress : {
        name: { 
            type: String, 
            required: true 
        },
        phone: { 
            type: String, 
            required: true 
        },
        addressLine: { 
            type: String, 
            required: true 
        },
        city: {
             type: String, 
             required: true 
            },
        state: { 
            type: String, 
            required: true 
        },
        pincode: { 
            type: String, 
            required: true 
        },
    },

    cancelItems : [{
        productId : { type : mongoose.Schema.Types.ObjectId},
        quantity : {type : Number, required : true},
        reason : {type : String, required : true},
        cancelledAt : {type : Date, default : Date.now}
    }],


    totalAmount: { 
        type: Number, 
        required: true, 
        min: 0 
    },

    coupon : {
        type : String,
        default : null
    },

    paymentMethod: { 
        type: String, 
        enum: ["cod", "razorpay", "wallet"], 
        required: true },

    paymentStatus: { 
        type: String, 
        enum: ["PENDING", "PAID", "FAILED", "REFUNDED"], 
        default: "PENDING" 
    },

    razorpayOrderId : {
        type : String,
        default : null
    },

    razorpayPaymentId : {
        type : String,
        default : null
    },

    razorpaySignature  : {
        type : String,
        default : null
    },
},{
    timestamps : true
})

export const orderModel = mongoose.model("order", order)