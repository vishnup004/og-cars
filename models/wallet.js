import mongoose from "mongoose";

const walletSchema = new mongoose.Schema({
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        ref : "User",
        required : true,
        unique : true
    },

    balance : {
        type : Number,
        default : 0,
        min : 0
    },

    status : {
        type : String,
        enum : ["ACTIVE", "BLOCKED"],
        default : "ACTIVE"
    }
}, {timestamps : true});

export const walletModel = mongoose.model("Wallet", walletSchema)