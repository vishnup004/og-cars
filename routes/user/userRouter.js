import express from "express";
import { profileUpload } from "../../config/profileMulter.js";
import passport from "passport";
const router = express.Router();
import { walletModel } from "../../models/wallet.js";

import { signup, verifyEmail, varifyOTP, varifyOTP2, forgetPasswordUpdate, login, signupResendOtp, forgetPassResendOtp } from "../../controllers/user/userController.js";
import { isAuth, isLoggedIn, requireVerifiedForgetPassOtp } from "../../middleware/userAuth.js";
import { profilePage, uploadProfileImage, editProfile, verifyEmailOtp, logout } from "../../controllers/user/profile.js";
import { adderssPage, addAndEditAddress, deleteAddress, setDefaultAddress } from "../../controllers/user/address.js";
import { changePassword, getOtpPage, vOtp, updateNewPass, rePassResendOtp } from "../../controllers/user/changePassword.js";
import { productListing } from "../../controllers/user/category.js";
import { productPage, addToCart } from "../../controllers/user/product.js";
import { getCartItmes, getCartSuggestions, cartItemRemove, getCartMainPage, cartDrawerItemRemove, cartDrawerUpdate, updateQuantityMainCart } from "../../controllers/user/cart.js";
import { getWishlist, getWishlistCount, addWishlist, deleteWishlistItem } from "../../controllers/user/whishlist.js";
import { getCheckoutPage } from "../../controllers/user/checkout.js";
import { getOrderPage, createCODorder, getSuccessOrderPage, orderCanceled, getSerchOrderDetails, returnEntireOrder, verifyRazorpayPayment, createRazorpayOrder, createWalletOrder, markRazorpayPaymentFailed, getPaymentFailedPage } from "../../controllers/user/order.js";
import { getTrackOrderPage, cancelItemTrackOrder, cancelAllItems } from "../../controllers/user/trackOrder.js";
import { downloadInvoice } from "../../controllers/user/pdfController.js";
import { downloadReturnInvoice } from "../../controllers/user/returnInvoice.js";
import { getWallet, topUpWallet, verifyTopup, failedTopup } from "../../controllers/user/wallet.js";
import { getRefferAndEarnPaga } from "../../controllers/user/refferel.js";

router.get("/", isLoggedIn, (req, res) => res.render("user/login"));
router.get("/signup", isLoggedIn, (req, res) => res.render("user/signup"));
router.post("/signup", signup);
router.post("/verify-otp", isLoggedIn, varifyOTP);
router.get("/home", isAuth, (req, res) => res.render("user/home"));
router.get("/signupOtp", isLoggedIn, (req, res) => res.render("user/signupOtp"));
router.get("/login", isLoggedIn, (req, res) => res.render("user/login"));
router.get("/forget", isLoggedIn, (req, res) => res.render("user/forgetPassEmail"));
router.post("/verify-email", isLoggedIn, verifyEmail);
router.post("/verify-otp2", isLoggedIn, varifyOTP2);
router.get("/resetPass", isLoggedIn, requireVerifiedForgetPassOtp, (req, res) => res.render("user/resetPass"));
router.post("/login", isLoggedIn, login);
router.post("/signup/resendOtp", isLoggedIn, signupResendOtp);
router.post("/forgetPassOtp/resendOtp", isLoggedIn, forgetPassResendOtp);
router.post("/reset-password", isLoggedIn, requireVerifiedForgetPassOtp, forgetPasswordUpdate);

router.post(
    "/profile/upload",
    isAuth,
    profileUpload.single("profileImage"),
    uploadProfileImage
);
router.get("/profile", isAuth, profilePage);
router.patch("/edit-profile", isAuth, editProfile);
router.post("/change/email/otp", isAuth, verifyEmailOtp);
router.get("/forgetPassOtp", isLoggedIn, (req, res) => {
    if (!req.session.forgetPassOtp || Date.now() > req.session.forgetPassOtpExpiry) {
        return res.redirect("/forget");
    }
    res.render("user/forgetPassOtp");
});
router.post("/logout", isAuth, logout);

router.get("/address", isAuth, adderssPage);
router.post("/add/address", isAuth, addAndEditAddress);
router.post("/profile/address/default", isAuth, setDefaultAddress);
router.delete("/address/delete", isAuth, deleteAddress);

router.get("/change-password", isAuth, (req, res) => res.render("user/changePassword"));
router.post("/change-password", isAuth, changePassword);
router.get("/change-password/forgot-password", isAuth, getOtpPage);
router.post("/v-otp", isAuth, vOtp);
router.get("/rePassword", isAuth, (req, res) => {
    if (!req.session.rePassOtpVerified) {
        return res.redirect("/change-password/forgot-password");
    }
    return res.render("user/rePassword");
});
router.post("/resetPass", isAuth, updateNewPass);
router.post("/rePassword/resendOtp", isAuth, rePassResendOtp);
router.get("/otp", isAuth, (req, res) => res.render("user/otp"));

router.get(
    "/auth/google",
    (req, res, next) => {
        if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
            req.flash("error", "Google sign-in is not configured yet. Please use email and password.");
            return res.redirect("/login");
        }
        next();
    },
    passport.authenticate("google", {
        scope: ["profile", "email"]
    })
);

router.get(
    "/auth/google/callback",
    (req, res, next) => {
        if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
            return res.redirect("/login");
        }
        next();
    },
    passport.authenticate("google", {
        failureRedirect: "/login"
    }),
    async (req, res) => {
        req.session.user = {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: "user"
        };

        await walletModel.findOneAndUpdate(
            { userId: req.session.user.id },
            { $setOnInsert: { userId: req.session.user.id, balance: 0, status: "ACTIVE" } },
            { upsert: true, returnDocument: "after" }
        );

        req.session.save((err) => {
            if (err) {
                console.log("SESSION SAVE ERROR:", err);
                return res.redirect("/login");
            }
            res.redirect("/home");
        });
    }
);

router.get("/category", isAuth, productListing);
router.get("/product/:productId", isAuth, productPage);
router.post("/cart/add", isAuth, addToCart);
router.get("/cart", isAuth, getCartItmes);
router.get("/cart/suggestions", isAuth, getCartSuggestions);
router.get("/mainCart", isAuth, getCartMainPage);
router.delete("/cart/remove/:id", isAuth, cartItemRemove);
router.post("/cartDrawer", isAuth, cartDrawerItemRemove);
router.post("/cartDrawer/update", isAuth, cartDrawerUpdate);
router.patch("/cart/update/:id", isAuth, updateQuantityMainCart);

router.get("/wishlist", isAuth, getWishlist);
router.get("/wishlist/count", isAuth, getWishlistCount);
router.post("/wishlist/add", isAuth, addWishlist);
router.delete("/wishlist/remove/:id", isAuth, deleteWishlistItem);

router.get("/user/checkout", isAuth, getCheckoutPage);
router.get("/checkout", isAuth, (req, res) => res.redirect("/user/checkout"));
router.post("/checkout/create-order", isAuth, (req, res, next) => {
    if (req.body.paymentMethod === "cod") {
        return createCODorder(req, res, next);
    }
    if (req.body.paymentMethod === "razorpay") {
        return createRazorpayOrder(req, res, next);
    }
    if (req.body.paymentMethod === "wallet") {
        return createWalletOrder(req, res, next);
    }
    return res.status(400).json({ success: false, message: "Invalid payment method" });
});

router.get("/user/orderSuccess/:orderId", isAuth, getSuccessOrderPage);
router.get("/user/orderCancel", isAuth, orderCanceled);

router.get("/user/order", isAuth, getOrderPage);
router.get("/orders", isAuth, (req, res) => res.redirect("/user/order"));
router.get("/order/search", isAuth, getSerchOrderDetails);

router.get("/user/trackOrder/:orderId", isAuth, getTrackOrderPage);
router.post("/user/trackOrder/cancelItem/:id", isAuth, cancelItemTrackOrder);
router.post("/user/trackOrder/cancel-order/:orderId", isAuth, cancelAllItems);

router.post("/user/order/return-item/:orderId", isAuth, returnEntireOrder);
router.post("/user/order/return/:orderId", isAuth, returnEntireOrder);
router.get("/user/order/invoice/:id", isAuth, downloadInvoice);
router.get("/user/order/return-invoice/:id", isAuth, downloadReturnInvoice);

router.post("/user/checkout/verify-payment", isAuth, verifyRazorpayPayment);
router.post("/user/checkout/payment-failed", isAuth, markRazorpayPaymentFailed);

router.get("/user/wellet", isAuth, getWallet);
router.get("/user/wallet", isAuth, getWallet);
router.get("/wallet", isAuth, (req, res) => res.redirect("/user/wallet"));
router.post("/user/wallet/topup/create-order", isAuth, topUpWallet);
router.post("/user/wallet/topup/verify", isAuth, verifyTopup);
router.post("/user/wallet/topup/failed", isAuth, failedTopup);

router.get("/refer-earn", isAuth, getRefferAndEarnPaga);
router.get("/user/paymentFailed", isAuth, getPaymentFailedPage);

export default router;
