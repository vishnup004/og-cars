import mongoose from "mongoose";

const walletTopup = mongoose.Schema({
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "User",
        required : true,
    },

    walletId: {
        type : mongoose.Schema.Types.ObjectId,
        ref : "Wallet",
        required : true,
    },

    razorpayOrderId : {
        type : String,
        required : true, 
        unique : true,
    },

    razorpayPaymentId : {
        type : String,
        default : null,
    },

    amount : {
        type : Number,
        required : true,
        min : 100,
    },

    status : {
        type : String,
        enum : ["PENDING", "CREDITED", "FAILED"],
        default : "PENDING"
    },

    failureReason : {
        type : String,
        default : null
    }
}, {timestamps : true});

walletTopup.index(
    {razorpayPaymentId : 1},
    {
        unique : true,
        partialFilterExpression : {
            razorpayPaymentId : { $type : "string"}
        }
    }
)

export const walletTopupModel = mongoose.model("WalletTopup", walletTopup)