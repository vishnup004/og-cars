import mongoose from "mongoose";
import { cartModel } from "../../models/cars.js";
import { productModel } from "../../models/product.js";
import { orderModel } from "../../models/order.js";
import { relatedProductsService, cartItemRemoveService, cartDrawerItemRemoveService, cartDrawerProductRemoveService, 
    findCartWithFilter,cartDrawerQtyUpdate, udpateQuantityMainCartService, removeCartService, removeWishlistItemService} from "../../services/user/cartService.js";
const validId = (id) => mongoose.isValidObjectId(id);

export const getCartItmes = async (req, res) => {
    const userId = req.session.user.id

    const cart = await cartModel.findOne({ userId }) || [];
    const items = cart?.items || [];
    const isExists = await orderModel.findOne({cartId : cart._id, paymentStatus : "PAID", orderStatus : "PROCESSING"}) || null;
    
    if(isExists) {
        await removeCartService(cart._id)
    }
    let updateItems = [];

    if(items){
        for(const item of items){
            const product = await productModel.findById(item.productId);
            if(!product){
                await cartItemRemoveService(userId, item._id)
                continue;
            }

            if(product.status === "unlist"){
                await cartItemRemoveService(userId, item._id)
                continue;
            }

            updateItems.push({
                ...item.toObject(),
                productName : product.productName,
                image : product.images?.[0] || "",
                price : product.price,
                stock : Number(product.variant?.find((variant) =>
                    variant.color === item.color && variant.scale === item.scale
                )?.stock || 0),
                offerStatus : product.offerStatus,
                discountPrice : product.discountPrice
            })
        }
    }

    const productIds = updateItems.map(item => new mongoose.Types.ObjectId(item.productId));
    const updateWishlist = await removeWishlistItemService(productIds, req.session.user.id)

    const totalAmount = updateItems.reduce((total, item) => {
        return total + Number(item.discountPrice && item.offerStatus == "active" ? item.discountPrice : item.price) * Number(item.quantity)
    }, 0);

    return res.json({ 
        success: true,
         items: updateItems || [],
          totalAmount
        });
};

export const getCartMainPage = async (req, res) => {
    const MAXQTY = 5;
    const cart = await cartModel.findOne({ userId: req.session.user.id });
    const limit = 9;

    const price = cart?.items?.[0]?.price;
    const query = {
            status : "list" , 
            price: { $lt: price + 10000  , $gt: price - 10000 }  
        }
    const relatedProduct = price === undefined ? [] : await relatedProductsService(query, limit)

    return res.render("user/mainCart", { 
        relatedProduct
     });
};

export const cartItemRemove = async (req, res) => {
    const userId = req.session.user.id;
    const itemId = req.params.id;
    if (!itemId){
        return res.json({ 
            success: false,
            message: "Invalid cart item"
        });
    }

    const result = await cartItemRemoveService(userId, itemId)

    if (!result.modifiedCount){
        return res.json({ 
            success: false, 
            message: "Cart item not found"
        });
    }

    return res.json({ success: true });
};


export const cartDrawerItemRemove = async (req, res) => {
    const { itemId, productId } = req.body;
    const userId = req.session.user.id;

    if (itemId) {
        const result = await cartDrawerItemRemoveService(itemId, userId)

        if (result.modifiedCount === 0) {
            return res.json({
                success: false,
                message: "Cart item not found"
            });
        }

        return res.json({
            success: true,
            message : "cart updated"
        });
    }

    if (productId) {
        const result = await cartDrawerProductRemoveService(userId, productId)

        if (result.modifiedCount === 0) {
            return res.json({
                success: false,
                message: "Cart item not found"
            });
        }

        return res.json({
            success: true,
            message : "Updated"
        });
    }

    return res.json({
        success: false,
        message: "Invalid cart item"
    });
};

export const cartDrawerUpdate = async (req, res) => {
    const { itemId, productId, quantity } = req.body;

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
            success: false,
            message: "Invalid quantity"
        });
    }

    const itemFilter = validId(itemId) ? { _id: itemId } : validId(productId) ? { productId } : null;
    if (!itemFilter){
        return res.status(400).json({ 
            success: false,
             message: "Invalid cart item"
        });
    } 

    const userId = req.session.user.id;
    const cart = await findCartWithFilter(userId, itemFilter)

    let item ;
    if(itemId && validId(itemId)){
        item = cart?.items.find((item) => {
            return String(item._id) === itemId
        })
    }
    
    if (!item){
        return res.json({ 
            success: false,
            message: "Cart item not found"
        });
    } 

    const product = await productModel.findById(item.productId);

    const variant = product?.variant?.find((entry) => entry.color === item.color && entry.scale === item.scale);
    if (!product || !variant || qty > Number(variant.stock)){
        return res.json({ 
            success: false,
            message: "Quantity greater than stock"
        });
    }

    const quantityLimit = 5;
    const itemsQuantity = cart?.items.reduce((total, item) => {
        return total + Number(item.quantity)
    }, 0) ?? 0;

    const totalQuantity = itemsQuantity - Number(item.quantity) + qty;

    if(totalQuantity > quantityLimit){
        return res.json({
            success : false,
            code: "CART_LIMIT",
            message : "Purchase limit reached"
        })
    }

    const result = await cartDrawerQtyUpdate(userId, item._id, qty)

    if (!result.modifiedCount){
        return res.json({ 
            success: false,
             message: "Cart item not found"
            });
    } 

    return res.json({ success: true, quantity: qty });
    
};

export const updateQuantityMainCart = async (req, res) => {
    const itemId = req.params.id;
    const quantity = req.body.quantity;
    const userId = req.session.user.id;

    const cart = await cartModel.findOne({userId});
    if(!cart){
        return res.status(404).json({ success: false, message: "Cart not found" });
    }

    const newQuantity = Number(quantity);
    if (!Number.isInteger(newQuantity) || newQuantity < 1) {
        return res.status(400).json({ success: false, message: "Invalid quantity" });
    }

    const item = cart.items.id(itemId)

    if(!item){
        return res.status(404).json({ success: false, message: "Cart item not found" });
    }

    const product = await productModel.findById(item.productId);
    const variant = product?.variant?.find((entry) =>
        entry.color === item.color && entry.scale === item.scale
    );
    if (!product || !variant || newQuantity > Number(variant.stock)) {
        return res.json({ success: false, message: "Quantity greater than stock" });
    }

    const currentTotal = cart.items.reduce((total, cartItem) => {
        return total + Number(cartItem.quantity)
    }, 0);

    const newTotal = currentTotal - Number(item.quantity) + newQuantity;
    const MAXQTY = 5

    if(newTotal > MAXQTY){
        return res.json({
            success : false,
            message : "Maximum 5 items allowed in cart"
        })
    }

    const result = await udpateQuantityMainCartService(cart._id, item._id, newQuantity)

    if(!result){
        return res.status(404).json({ success: false, message: "Cart item not found" });
    }

    return res.json({ success: true, quantity: newQuantity });
}
