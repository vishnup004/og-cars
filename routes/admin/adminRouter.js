import express from "express";
const router = express.Router();
import { adminLogin, adminLogout } from "../../controllers/admin/adminAuthController.js";
import { usersManage, blockUser, unblockUser } from "../../controllers/admin/manageUser.js";
import { isAdminAuth, isAdminLogin } from "../../middleware/adminMiddleware.js";
import {
    getCategoryPage,
    addNewCategory,
    editNewCategory,
    deleteCategory,
    list,
    unlist,
    searchCategory,
    filterCategory
} from "../../controllers/admin/category.js";
import {
    listProduct,
    getAddProductPage,
    getEditProductPage,
    addProduct,
    editProduct,
    deleteProduct,
    active,
    block,
    adminSearchProducts
} from "../../controllers/admin/product.js";
import { categoryUploads } from "../../config/categoryMulter.js";
import { productUploads } from "../../config/productMulter.js";
import {
    addNewOffer,
    getOfferProducts,
    loadOfferPage,
    deleteOffer,
    searchOffers,
    updateOffer,
    updateOfferStatus
} from "../../controllers/admin/offer.js";
import {
    createNewCoupon,
    getCouponPage,
    deleteCoupon,
    editCoupon,
    listCoupon,
    unlistCoupon,
    searchCoupon
} from "../../controllers/admin/coupon.js";
import { getOrdersList, updateOrderStatus, getOrderViewPage } from "../../controllers/admin/order.js";
import {
    returnController,
    getReturnView,
    returnRequestApproveController,
    returnRequestRejectController,
    markReturnReceivedController,
    markReturnRefundedController,
    pickupSchedulingController,
    getScheduledData,
    deleteScheduledDateController
} from "../../controllers/admin/return.js";
import { adminHome, salesReportController } from "../../controllers/admin/adminHome.js";
import { getSalesReportPage, getSalesReportData } from "../../controllers/admin/salesReport.js";

router.get("/admin/login", isAdminLogin, (req, res) => res.render("admin/loginAdmin"));
router.post("/admin/login", isAdminLogin, adminLogin);
router.get("/admin/logout", adminLogout);
router.post("/admin/logout", adminLogout);

router.get("/admin/user", isAdminAuth, usersManage);
router.patch("/admin/user/block/:id", isAdminAuth, blockUser);
router.patch("/admin/user/unblock/:id", isAdminAuth, unblockUser);

router.get("/admin/category", isAdminAuth, getCategoryPage);
router.get("/admin/categories", isAdminAuth, (req, res) => res.redirect("/admin/category"));
router.post(
    "/admin/category/add",
    isAdminAuth,
    categoryUploads.single("categoryImage"),
    addNewCategory
);
router.put(
    "/admin/category/edit/:catId",
    isAdminAuth,
    categoryUploads.single("categoryImage"),
    editNewCategory
);
router.delete("/admin/category/delete/:id", isAdminAuth, deleteCategory);
router.patch("/admin/category/list/:id", isAdminAuth, list);
router.patch("/admin/category/unlist/:id", isAdminAuth, unlist);

router.get("/admin/categories/search", isAdminAuth, searchCategory);
router.get("/admin/categories/filter", isAdminAuth, filterCategory);

router.get("/admin/profile", isAdminAuth, (req, res) => res.render("admin/adminProfile"));
router.get("/admin/settings", isAdminAuth, (req, res) => res.redirect("/admin/profile"));

router.get("/admin/product", isAdminAuth, listProduct);
router.get("/admin/product/add-new", isAdminAuth, getAddProductPage);
router.get("/admin/product/edit/:id", isAdminAuth, getEditProductPage);
router.post(
    "/admin/product/add",
    isAdminAuth,
    productUploads.fields([
        { name: "productImage1", maxCount: 1 },
        { name: "productImage2", maxCount: 1 },
        { name: "productImage3", maxCount: 1 }
    ]),
    addProduct
);

router.put(
    "/admin/product/edit/:id",
    isAdminAuth,
    productUploads.fields([
        { name: "productImage1", maxCount: 1 },
        { name: "productImage2", maxCount: 1 },
        { name: "productImage3", maxCount: 1 }
    ]),
    editProduct
);
router.delete("/admin/product/delete/:id", isAdminAuth, deleteProduct);
router.patch("/admin/product/list/:id", isAdminAuth, active);
router.patch("/admin/product/unlist/:id", isAdminAuth, block);

router.get("/admin/offer", isAdminAuth, loadOfferPage);
router.get("/admin/offer/search", isAdminAuth, searchOffers);
router.get("/admin/offer/products", isAdminAuth, getOfferProducts);
router.post("/admin/offer/add", isAdminAuth, addNewOffer);
router.delete("/admin/offer/delete/:id", isAdminAuth, deleteOffer);
router.put("/admin/offer/edit/:id", isAdminAuth, updateOffer);
router.patch("/admin/offer/status/:id", isAdminAuth, updateOfferStatus);

router.get("/admin/coupon", isAdminAuth, getCouponPage);
router.get("/admin/coupons", isAdminAuth, (req, res) => res.redirect("/admin/coupon"));
router.get("/admin/coupons/search", isAdminAuth, searchCoupon);
router.post("/admin/coupon/add", isAdminAuth, createNewCoupon);
router.delete("/admin/coupon/delete/:id", isAdminAuth, deleteCoupon);
router.put("/admin/coupon/edit/:id", isAdminAuth, editCoupon);
router.patch("/admin/coupon/list/:id", isAdminAuth, listCoupon);
router.patch("/admin/coupon/unlist/:id", isAdminAuth, unlistCoupon);
router.get("/admin/coupon/search", isAdminAuth, searchCoupon);

router.get("/admin/orders", isAdminAuth, (req, res) => res.render("admin/orderPage"));
router.get("/admin/orders/list", isAdminAuth, getOrdersList);

router.get("/admin/singleOrder", isAdminAuth, (req, res) => res.redirect("/admin/orders"));
router.patch("/admin/orders/status/:id", isAdminAuth, updateOrderStatus);
router.get("/admin/orders/viewLink/:id", isAdminAuth, getOrderViewPage);

router.get("/admin/returns", isAdminAuth, (req, res) => res.render("admin/returnPage"));
router.get("/admin/returns/list", isAdminAuth, returnController);
router.get("/admin/returnView", isAdminAuth, (req, res) => res.redirect("/admin/returns"));
router.get("/admin/return/view", isAdminAuth, getReturnView);

router.get("/admin/home", isAdminAuth, adminHome);
router.get("/admin/sales-report", isAdminAuth, getSalesReportPage);
router.get("/admin/salesReport", isAdminAuth, getSalesReportPage);
router.get("/admin/sales-report/data", isAdminAuth, getSalesReportData);

router.patch("/admin/returns/approve/:id", isAdminAuth, returnRequestApproveController);
router.patch("/admin/returns/reject/:id", isAdminAuth, returnRequestRejectController);
router.patch("/admin/returns/receive/:id", isAdminAuth, markReturnReceivedController);
router.patch("/admin/returns/refund/:id", isAdminAuth, markReturnRefundedController);

router.post("/admin/returns/:id/pickup", isAdminAuth, pickupSchedulingController);
router.get("/admin/returns/:id/pickup", isAdminAuth, getScheduledData);
router.delete("/admin/returns/:id/pickup", isAdminAuth, deleteScheduledDateController);

router.get("/sales-report/download", isAdminAuth, salesReportController);

router.get("/admin/products/search", isAdminAuth, adminSearchProducts)

export default router;
