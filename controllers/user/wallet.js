import { walletModel } from "../../models/wallet.js";
import { walletTransactionModel } from "../../models/walletTransaction.js";
import { walletTopupModel } from "../../models/walletTopUp.js";
import razorpay from "../../config/razorpay.js";
import crypto from "crypto";
import mongoose from "mongoose";

export const getWallet = async (req, res) => {
    try {
        const userId = req.session.user?.id;
        if (!userId) {
            return res.redirect("/login");
        }

        let wallet = await walletModel.findOne({ userId });
        if (!wallet) {
            wallet = await walletModel.create({ userId, balance: 0, status: "ACTIVE" });
        }

        const walletTransaction = await walletTransactionModel
            .find({ userId })
            .sort({ createdAt: -1 });

        return res.render("user/wallet", {
            wallet,
            walletTransaction
        });
    } catch (error) {
        console.error("error dectacted from getWallet fun :", error);
        return res.status(500).send("Unable to load wallet");
    }
};

export const topUpWallet = async (req, res) => {
    try {
        const { amount } = req.body;
        const topupAmount = Number(amount);

        if (!Number.isFinite(topupAmount) || topupAmount < 100) {
            return res.status(400).json({ success: false, message: "Top-up amount must be at least ₹100." });
        }

        if (topupAmount > 20000) {
            return res.status(400).json({
                success: false,
                message: "Maximum top-up amount is ₹20000"
            });
        }

        const wallet = await walletModel.findOne({ userId: req.session.user.id, status: "ACTIVE" });
        if (!wallet) {
            return res.status(404).json({ success: false, message: "Wallet not available" });
        }

        const razorpayOrder = await razorpay.orders.create({
            amount: Math.round(topupAmount * 100),
            currency: "INR",
            receipt: `Wallet_${Date.now()}`
        });

        await walletTopupModel.create({
            userId: req.session.user.id,
            walletId: wallet._id,
            razorpayOrderId: razorpayOrder.id,
            amount: topupAmount,
            status: "PENDING"
        });

        return res.json({
            success: true,
            message: "Wallet payment order created",
            orderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            key: process.env.RAZORPAY_KEY_ID
        });
    } catch (error) {
        console.error("topUpWallet error:", error);
        return res.status(500).json({ success: false, message: "Unable to create wallet top-up order" });
    }
};

async function applyWalletCredit(topup, userId, razorpay_payment_id, mongoSession = null) {
    const opts = mongoSession ? { session: mongoSession, returnDocument: "after" } : { returnDocument: "after" };

    const updatedTopup = await walletTopupModel.findOneAndUpdate(
        {
            _id: topup._id,
            userId,
            status: "PENDING"
        },
        {
            $set: {
                status: "CREDITED",
                razorpayPaymentId: razorpay_payment_id
            }
        },
        opts
    );

    if (!updatedTopup) {
        throw new Error("TOPUP_ALREADY_PROCESSED");
    }

    const updateWallet = await walletModel.findOneAndUpdate(
        {
            _id: topup.walletId,
            userId,
            status: "ACTIVE"
        },
        {
            $inc: { balance: topup.amount }
        },
        opts
    );

    if (!updateWallet) {
        throw new Error("WALLET_NOT_AVAILABLE");
    }

    const txDocs = [
        {
            userId,
            walletId: topup.walletId,
            type: "CREDIT",
            amount: topup.amount,
            description: "Wallet top-up through Razorpay",
            transactionId: razorpay_payment_id,
            status: "SUCCESS"
        }
    ];
    if (mongoSession) {
        await walletTransactionModel.create(txDocs, { session: mongoSession });
    } else {
        await walletTransactionModel.create(txDocs[0]);
    }
}

export const verifyTopup = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const userId = req.session.user.id;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ success: false, message: "Payment details are missing" });
        }

        const topup = await walletTopupModel.findOne({ userId, razorpayOrderId: razorpay_order_id });
        if (!topup) {
            return res.status(404).json({ success: false, message: "Wallet topup record not found" });
        }

        if (topup.status === "CREDITED") {
            return res.status(200).json({
                success: true,
                message: "Amount was already credited",
                redirect: "/user/wallet"
            });
        }

        if (topup.status !== "PENDING") {
            return res.status(400).json({
                success: false,
                message: "This top-up cannot be processed"
            });
        }

        if (!process.env.RAZORPAY_KEY_SECRET) {
            return res.status(500).json({ success: false, message: "Payment verification unavailable" });
        }

        const body = `${topup.razorpayOrderId}|${razorpay_payment_id}`;
        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(body)
            .digest("hex");

        const receivedBuffer = Buffer.from(razorpay_signature, "hex");
        const expectedBuffer = Buffer.from(expectedSignature, "hex");

        if (
            receivedBuffer.length !== expectedBuffer.length ||
            !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment signature"
            });
        }

        const payment = await razorpay.payments.fetch(razorpay_payment_id);
        if (
            payment.order_id !== topup.razorpayOrderId ||
            payment.amount !== Math.round(topup.amount * 100) ||
            payment.currency !== "INR" ||
            payment.status !== "captured"
        ) {
            return res.status(400).json({
                success: false,
                message: "Payment verification failed"
            });
        }

        const mongoSession = await mongoose.startSession();
        try {
            await mongoSession.withTransaction(async () => {
                await applyWalletCredit(topup, userId, razorpay_payment_id, mongoSession);
            });
        } catch (txError) {
            const msg = String(txError?.message || "");
            if (msg.includes("Transaction numbers are only allowed on a replica set") || txError?.code === 20) {
                await applyWalletCredit(topup, userId, razorpay_payment_id, null);
            } else {
                throw txError;
            }
        } finally {
            await mongoSession.endSession();
        }

        return res.status(200).json({
            success: true,
            message: "Wallet topped up successfully"
        });
    } catch (error) {
        console.error("verifyTopup error:", error);
        if (error?.message === "TOPUP_ALREADY_PROCESSED") {
            return res.status(200).json({
                success: true,
                message: "Amount was already credited",
                redirect: "/user/wallet"
            });
        }
        return res.status(500).json({
            success: false,
            message: "Unable to verify wallet top-up"
        });
    }
};

export const failedTopup = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id } = req.body;
        const userId = req.session.user.id;

        if (!razorpay_order_id || !razorpay_payment_id) {
            return res.status(400).json({
                success: false,
                message: "Payment details are missing"
            });
        }

        const topup = await walletTopupModel.findOne({
            userId,
            razorpayOrderId: razorpay_order_id,
            status: "PENDING"
        });

        if (!topup) {
            return res.status(404).json({
                success: false,
                message: "Pending wallet top-up not found"
            });
        }

        const payment = await razorpay.payments.fetch(razorpay_payment_id);
        if (
            payment.order_id != razorpay_order_id ||
            payment.amount != Math.round(topup.amount * 100) ||
            payment.currency != "INR" ||
            payment.status != "failed"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid failed payment details"
            });
        }

        const existingTransaction = await walletTransactionModel.findOne({
            transactionId: razorpay_payment_id
        });

        if (existingTransaction) {
            return res.json({
                success: true,
                message: "Failed transaction already recorded"
            });
        }

        const walletTransaction = await walletTransactionModel.create({
            userId,
            walletId: topup.walletId,
            type: "CREDIT",
            amount: topup.amount,
            description: "Failed wallet top-up through Razorpay",
            transactionId: razorpay_payment_id,
            status: "FAILED"
        });

        if (!walletTransaction) {
            return res.status(500).json({
                success: false,
                message: "Failed to record transaction"
            });
        }

        return res.json({
            success: true,
            message: "Failed payment recorded successfully",
            redirect: "/user/paymentFailedW"
        });
    } catch (error) {
        console.error("failedTopup error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to record failed payment"
        });
    }
};
