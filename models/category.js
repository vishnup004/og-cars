import mongoose from "mongoose";

const Category = mongoose.Schema({
    name : {
        type : String,
        required : true,
        unique : true,
    },

    discription : {
        type : String,
    },

    image : {
        type : String
    },

    status : {
        type : String,
        enum : ["active", "blocked"],
        default : "active"
    }

}, {timestamps: true })

export const categoryModal = mongoose.model("category", Category);