import mongoose from "mongoose";
import { type } from "os";

const walletTransanction = mongoose.Schema({
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "User",
        required : true
    },

    transactionId : {
        type : String,
    },

    walletId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "Wallet",
        required : true
    },

    description : {
        type : String
    },

    orderId : {
        type : String,
        ref : "Order",
        default : null,
    },

    type : {
        type : String,
        enum : ["CREDIT", "DEBIT", "FAILED"],
        required : true
    },

    amount : {
        type : Number,
        required : true,
        min : 0
    },

    status : {
        type : String,
        enum : ["SUCCESS", "FAILED", "PENDING"],
        default : "SUCCESS"
    },

}, {timestamps : true});

export const walletTransactionModel = mongoose.model("walletTransanction", walletTransanction)