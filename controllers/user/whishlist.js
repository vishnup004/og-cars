import mongoose from "mongoose";
import wishlistModal from "../../models/wishlist.js";
import { addNewProductToWishlist } from "../../services/user/wishlist.js";
import { cartModel } from "../../models/cars.js";

export const getWishlist = async (req, res) => {
    const userId = req.session.user.id;;
    const wishlist = await wishlistModal.findOne({user : new mongoose.Types.ObjectId(userId)}).populate("products")
    const cart = await cartModel.findOne({userId : new mongoose.Types.ObjectId(userId)});

    let message = null;

    const unavailableProductIds = wishlist?.products
        ?.filter(product => product.status === "unlist")
        ?.map(product => product._id)
    const availablePro = wishlist?.products?.filter(product => product.status === "list");

    if(unavailableProductIds?.length > 0){
        message = "Some products are unavailable and have been removed from your wishlist.";
        await wishlistModal.findByIdAndUpdate({_id : wishlist._id}, {
                $pull : {products : {$in : unavailableProductIds}}
            }
        )
    }

    let wishlistProducts = []

    // for(let x of availablePro){
    //    const alreadyInCart = cart?.items?.some(item => item.productId.toString() === x._id.toString());

    //    if(!alreadyInCart){
    //     wishlistProducts.push(x)
    //    }
    // }

    const totalAvailableProducts = availablePro?.length;
    
 
    return res.render("user/wishlist", {wishlist : {products : availablePro}, message, totalAvailableProducts});
}

export const getWishlistCount = async (req, res) => {
    const wishlist = await wishlistModal.findOne(
        { user: new mongoose.Types.ObjectId(req.session.user.id) },
        { products: 1 }
    );

    return res.json({ success: true, count: wishlist?.products?.length || 0 });
};

export const addWishlist = async (req, res) => {
    const productId = req.body.productId;
    const userId = req.session.user.id;
    const productExistInCart = await cartModel.findOne({"items.productId" : new mongoose.Types.ObjectId(productId)})

    if(!new mongoose.isValidObjectId(productId)){
        return res.json({success : false, message : "Invalid product"})
    };

    if(!userId){
        return res.json({success : false, message : "User not logged in"})
    };

    const existsWishlist = await wishlistModal.findOne({user : new mongoose.Types.ObjectId(userId)});

    if(existsWishlist){
        const result = await addNewProductToWishlist(existsWishlist._id, productId)
        if(!result){
            console.log("something made false");
            return res.json({success : false, message : "Failed to add product to wishlist"})
        }

        console.log("product added to existsing wishlist");
        return res.json({success : true, message : "Product added to wishlist"})
    }

    const isNew = await wishlistModal.create({
        user : new mongoose.Types.ObjectId(userId),
        products : [new mongoose.Types.ObjectId(productId)]
    })

    if(!isNew){
        console.log("Failed to create new wishlist");
        return res.json({success : false, message : "Failed to add product to wishlist"})
    }

    console.log("product added to new wishlist");
    return res.json({success : true, message : "Product added to wishlist"})
};

export const deleteWishlistItem = async (req, res) => {
    const productId = req.params.id;
    const userId = req.session.user.id;

    if(!new mongoose.isValidObjectId(productId)){
        return res.json({success : false, message : "Invalid product"})
    }

    if(!userId){
        return res.json({success : false, message : "User not logged in"})
    }

    const wishlist = await wishlistModal.findOne({user : new mongoose.Types.ObjectId(userId)});

    if(!wishlist){
        return res.json({success : false, message : "Wishlist not found"})
    }

    const updatedWishlist = await wishlistModal.findByIdAndUpdate(
        wishlist._id,
        { $pull: { products: new mongoose.Types.ObjectId(productId) } },
    );

    if(!updatedWishlist){
        return res.json({success : false, message : "Failed to remove product from wishlist"})
    }

    console.log("PRODUCT REMOVED FROM WHSLIST:", productId);
    return res.json({success : true, message : "Item removed from wishlist"})
}