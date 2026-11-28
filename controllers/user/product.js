import mongoose from "mongoose";
import { productModel } from "../../models/product.js";
import { cartModel } from "../../models/cars.js";
import { updateProductQuantityService, updateCartService, createNewCart } from "../../services/user/cartService.js";
import { relatedProductService } from "../../services/user/productService.js";
import offerModel from "../../models/offer.js";
import { categoryModal } from "../../models/category.js";
import { calculateOfferPrice } from "../../helper/calculateOfferPrice.js";

export const productPage = async (req, res) => {
    const productId = req.params.productId;

    const product = await productModel.findOne({
        _id : productId,
        status : "list"
    });

    if(!product){
        req.flash("error" , "This product is no longer available")
        return res.redirect("/category")
    }

    console.log("product :", product)
    
    const variants = product.variant || [];
    const clrs = [...new Set(variants.map((variant) => variant.color))];
    const price = product.price;

    const query = {
        category: product.category,
        $and: [{ price: { $lt: price + 10000 } }, { price: { $gt: price - 10000 } }]
    }

    const relatedProducts = await relatedProductService(query)

    const isProductOfferAvailable = await offerModel.findOne({productId : productId});
    const category = await categoryModal.findOne({name : product.categoryName})
    const isCategoryOfferAvailable = category ? await offerModel.findOne({categoryId : category._id }) : null;

    const productOfferPrice = calculateOfferPrice(product.price , isProductOfferAvailable);
    const categoryOfferPrice = calculateOfferPrice(product.price, isCategoryOfferAvailable);

    let finalOffer = null;

    if(isProductOfferAvailable && isCategoryOfferAvailable){
        finalOffer = productOfferPrice.discountPrice <= categoryOfferPrice.discountPrice
        ? productOfferPrice 
        : categoryOfferPrice;
    }else if(isProductOfferAvailable){
        finalOffer = productOfferPrice
    }else if(isCategoryOfferAvailable){
        finalOffer = categoryOfferPrice;
    }

    const updateProductOffer = await productModel.findOneAndUpdate({_id : productId}, {
        $set : {
            offerAmount : finalOffer?.discountAmount,
            discountPrice : finalOffer?.discountPrice
        }, 
    }, { returnDocument: "after" })

    res.render("user/product", { 
        product,
        clrs, 
        variants,
        relatedProducts 
    });
};

export const addToCart = async (req, res) => {
    const { productId, quantity, color, scale } = req.body;
    const userId = req.session.user.id;
    const qty = Number(quantity);

    if(qty > 5){
        req.flash("error", "Only 5 quantity purchase at a time");
        return res.redirect("/product")
    }

    if (!mongoose.isValidObjectId(productId)){
        return res.json({ 
            success: false,
            message: "Invalid product" 
        });
    } 

    const product = await productModel.findById(productId);
    if (!product){
        return res.json({ 
            success: false, 
            message: "Product not found" 
        });
    }

    if(product.status === "unlist"){
        return res.json({
            success : false,
            message : "This product is currently unavailable"
        })
    }

    const selectedColor = typeof color === "string" ? color : "";
    const selectedScale = typeof scale === "string" ? scale : "";
    const selectedVariant = product.variant?.find((variant) =>
        variant.color === selectedColor && variant.scale === selectedScale
    );
    if (!selectedVariant) {
        return res.json({ 
            success: false, 
            message: "Please select a valid variant" 
        });
    }
    const cart = await cartModel.findOne({ userId });  

    const existingItem = cart?.items.find((item) =>
        String(item.productId) === productId && item.color === selectedColor && item.scale === selectedScale
    );

    if (Number(existingItem?.quantity || 0) + qty > Number(selectedVariant.stock)) {
        return res.json({ 
            success: false, 
            message: "Quantity greater than stock" 
        });
    }
    
    let updatedCart;
    
    if (existingItem) {
        updatedCart = await updateProductQuantityService(userId, existingItem._id, qty);
        if(!existingItem){
            return res.json({
                success : false , 
                message : "update failed"
            })  
        }
        return res.json({
            success : true, 
            message : "exists cart item updated"
        })
    } 

    let actualPrice = product.offerStatus == "active" ? product.discountPrice : product.price;
    actualPrice = Number(actualPrice.toFixed(2))
    
    if(cart){
        const obj = {
            productId : productId, 
            productName : product.productName, 
            quantity : qty, 
            color : selectedColor, 
            scale : selectedScale, 
            image : product.images?.[0] || "", 
            price : actualPrice
        }
        updatedCart = await updateCartService(cart._id, obj)
    }
    
    if(!cart){
        const obj = {
            userId,
            productId,
            productName : product.productName,
            quantity : qty,
            color : selectedColor,
            scale : selectedScale,
            image : product.images?.[0] || "",
            price : actualPrice,
        }
        updatedCart  = await createNewCart(obj)
    }

    return res.json({
        success: true,
        message: existingItem ? "Product updated" : "Product added to cart",
        items: updatedCart.items
    });
};
