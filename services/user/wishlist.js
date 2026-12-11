import wishlistModal from "../../models/wishlist.js";
import mongoose from "mongoose";

export const addNewProductToWishlist = async (userid, productId) => {
    const result = await wishlistModal.findByIdAndUpdate(
        new mongoose.Types.ObjectId(userid),
        {
            $addToSet : {
                products :new mongoose.Types.ObjectId(productId)
            }
        },
        { returnDocument: "after" }
    )
    return result;
}