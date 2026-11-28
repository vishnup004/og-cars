import mongoose from "mongoose";

const product = mongoose.Schema({
    productName : {
        type : String,
        required : true,
        unique : true
    },

    category : {
        type : String,
        required : true
    },

    categoryName : {
        type : String,
        required : true
    },

    price : {
        type : Number,
        required : true
    },

    discription : {
        type : String,
        required : true
    },

    motorType : {
        type : String,
        required : true
    },

    chassisMaterial : {
        type : String,
        required : true
    },

    images : {
        type : [String],
        min : 0
    },

    status : {
        type : String,
        enum : ["list" , "unlist"],
        default : "list"
    },

    variant : [
       {
        color : String,
        scale : String,
        stock : Number
       }
    ],

    offerAmount : {
        type : Number,
        default : null
    },

    offerStatus : {
        type : String,
        enum : [
            "active",
            "inactive",
            "expired",
            "delete"
        ],
        default : null
    },

    discountPrice : {
        type : Number,
        default : null
    }
}, {
    timestamps : true
});

export const productModel = mongoose.model("product", product)