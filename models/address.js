import mongoose from "mongoose";

const addressSchema = new mongoose.Schema({
    userId : {
        type : mongoose.Schema.Types.ObjectId,
        required : true
    },

    name : {
        type : String,
        required : true
    },

    phoneNumber : {
        type : String,
        required : true
    },

    addressLine : {
        type : String,
        required : true
    },

    district : {
        type : String,
        required : true
    },

    city : {
        type : String,
        required : true
    },

    state : {
        type : String,
        required : true
    },

    pincode : {
        type : String,
        required : true
    },

    label : {
        type : String,
        required : true
    },

    isDefault : {
        type : Boolean,
        default : false,
        required : true
    }

})

let addressModel = mongoose.model("Address", addressSchema);
export default addressModel;