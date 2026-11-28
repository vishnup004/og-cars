// models/offer.js

import mongoose from "mongoose";

const offerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      default: ""
    },

    applyTo: {
      type: String,
      enum: ["product", "category"],
      required: true
    },

    discountType: {
      type: String,
      enum: ["percentage", "fixed"],
      required: true
    },

    discountValue: {
      type: Number,
      required: true,
      min: 0
    },

    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "product",
      default: null
    },

    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "category",
      default: null
    },

    startDate: {
      type: Date,
      required: true
    },

    endDate: {
      type: Date,
      required: true
    },

    status: {
      type: String,
      enum: ["active", "expired", "inactive"],
      default: "active"
    }
  },
  {
    timestamps: true
  }
);

const offerModel = mongoose.model("Offer", offerSchema);

export default offerModel;