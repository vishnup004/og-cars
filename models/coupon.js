import mongoose from "mongoose";
import { type } from "os";

const couponSchema = new mongoose.Schema({
    couponCode : {
      type : String,
      required : true
    },

    discountType : {
        type : String,
        enum : ["fixed", "percentage"],
        required : true
    },

    discountValue : {
        type : Number,
        required : true,
        min : 0
    },

    minOrderLimit: {
      type: Number,
      required: true,
      min: 0,
    },

    maxOrderLimit: {
      type: Number,
      required: true,
      min: 0,
    },

    usageLimit: {
      type: Number,
      required: true,
      min: 1,
    },

    couponUsedCount : {
      type : Number,
      min : 0,
      default : 0
    },

    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
    },

    status: {
      type: String,
      enum: ["active", "inactive", "expired"],
      default: "inactive",
    },

    couponType : {
      type : String,
      enum : ["general", "referal"],
      default : "general"
    },

    newUser : {
      type : mongoose.Schema.Types.ObjectId,
      ref : "User",
      default : null
    },

    assignedUser : {
      type : mongoose.Schema.Types.ObjectId,
      ref : "User",
      default : null
    },

    isSingleUse : {
      type : Boolean,
      default : false
    }
}, {
    timesTamps : true,
})

export const couponModal = mongoose.model("coupon", couponSchema)