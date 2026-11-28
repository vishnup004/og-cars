import { walletModel } from "../../models/wallet.js";
import { walletTransactionModel } from "../../models/walletTransaction.js";
import { walletTopupModel } from "../../models/walletTopUp.js";
import { addAmountToWalletService } from "../../services/user/walletService.js";
import razorpay from "../../config/razorpay.js";
import crypto from "crypto"
import mongoose from "mongoose";


export const getWallet = async (req, res) => {
    try {
        if(!req.session.user.id){
            return res.json({success : false, message : "You cant make a transaction without login"})
        }
        const wallet = await walletModel.findOne({userId : req.session.user.id});

        if(!wallet){
            console.log("wallet not found")
            return res.json({success : false, message : "Wallet not found"})
        }

        const walletTransaction = await walletTransactionModel.find({ userId : req.session.user.id }).sort({createdAt : -1});

        return res.render("user/wallet", {
            wallet,
            walletTransaction
        })
    } catch (error) {
        console.error("error dectacted from getWallet fun :", error)
    }
};

export const topUpWallet = async (req, res) => {
    const {amount} = req.body;
    const topupAmount = Number(amount);

    if(amount > 20000){
        return res.json({
            success : false,
            message : "Maximum top-up amount is ₹20000"
        })
    }

    if(!Number.isFinite(topupAmount) || topupAmount < 100) {
        return res.status(400).json({success : false, message : "Top-up amount must be at least ₹100."});
    }

    const wallet = await walletModel.findOne({userId : req.session.user.id, status : "ACTIVE"})

    if(!wallet) {
        return res.json({success : false, message : "Wallet not available"})
    }

    const razorpayOrder = await razorpay.orders.create({
        amount : Math.round(topupAmount * 100),
        currency : "INR",
        receipt : `Wallet_${Date.now()}`

    })

    const walletTopupCreate = await walletTopupModel.create({
        userId : req.session.user.id,
        walletId : wallet._id,
        razorpayOrderId : razorpayOrder.id,
        amount : topupAmount,
        status : "PENDING"
    })

    console.log("wallet topup created data :", walletTopupCreate)

    return res.json({
        success : true,
        message: "Wallet payment order created",
        orderId : razorpayOrder.id,
        amount : razorpayOrder.amount,
        currency : razorpayOrder.currency,
        key: process.env.RAZORPAY_KEY_ID
    });
}

export const verifyTopup = async (req, res) => {
    const {razorpay_order_id, razorpay_payment_id, razorpay_signature} = req.body;
    const userId = req.session.user.id;

    if(!razorpay_order_id || ! razorpay_payment_id || !razorpay_signature){
        return res.json({success : false, message : "Payment detials are missing"})
    }
    
    const topup = await walletTopupModel.findOne({userId, razorpayOrderId : razorpay_order_id});

    if(!topup){
        console.error("top up variable was empty")
        return res.json({success : false, message : "Wallet topup recored not found"})
    }

    if(topup.status === "CREDITED"){
        console.log("topup status have to be created")
        return res.status(200).json({
            success : true,
            message : "Amount was already credited",
            redirect : "/user/wallet"
        })
    };

    if(topup.status !== "PENDING"){
        console.log("topup status had to be pending")
        return res.json({
            success : false,
            message : "This top-up cannot be processed"
        })
    }

    const body = `${topup.razorpayOrderId}|${razorpay_payment_id}`;

    const expectedSignature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(body).digest("hex");

    const receivedBuffer = Buffer.from(razorpay_signature, "hex");
    const expectedBuffer = Buffer.from(expectedSignature, "hex");

    if(receivedBuffer.length !== expectedBuffer.length ||
        !crypto.timingSafeEqual(receivedBuffer, expectedBuffer)
    ){
        return res.json({
            success : false, 
            message : "Invalid payment signature"
        })
    }

    const payment = await razorpay.payments.fetch(razorpay_payment_id)

    if(
        payment.order_id !== topup.razorpayOrderId ||
        payment.amount !== Math.round(topup.amount * 100) ||
        payment.currency !== "INR" ||
        payment.status !== "captured"
    ){
        return res.status(400).json({
            success : false,
            message : "Payment verification failed"
        })
    }

    const mongoSession = await mongoose.startSession();

    try{
        await mongoSession.withTransaction(async () => {

            //DB OPERATION ONE
            const updatedTopup = await walletTopupModel.findOneAndUpdate(
                {
                    _id : topup._id ,
                    userId : userId,
                    status: "PENDING"
                },

                {
                    $set : {
                        status : "CREDITED",
                        razorpayPaymentId : razorpay_payment_id
                    }
                },

                {
                    session : mongoSession,
                    returnDocument: "after"
                }
            )

            if(!updatedTopup){
                console.log('DB OPERATION ONE FAILED')
                throw new Error("TOPUP_ALRAEDY_PROCESSED")
            }

            //DB OPERATION TWO
            const updateWallet = await walletModel.findOneAndUpdate({
                _id : topup.walletId,
                userId,
                status : "ACTIVE"
            }, {
                $inc : {
                    balance : topup.amount
                }
            }, {
                session : mongoSession,
                returnDocument : "after"
            })

            if(!updateWallet){
                console.log("DB OPERATION TWO FAILED");
                throw new Error("WALLET_NOT_AVAILABLE")
            }

            //DB OPERATION THREE
            const transaction = await walletTransactionModel.create(
                [{
                    userId : userId,
                    walletId : topup.walletId,
                    type : "CREDIT",
                    amount : topup.amount,
                    description : "Wallet top-up through Razorpay",
                    transactionId: razorpay_payment_id,
                    status : "SUCCESS"
                }]
            ,{
                session : mongoSession
            })

            if(!transaction){
                console.log("transaction creating failed")
            }
            console.log("transaction created done : ", transaction)
        })
    }finally{
        await mongoSession.endSession();
    }

    return res.status(200).json({
        success : true,
        message : "Wallet topped up successfully"
    })
};

export const failedTopup = async (req, res) => {
    const {razorpay_order_id, razorpay_payment_id} = req.body;
    const userId = req.session.user.id;

    if(!razorpay_order_id || !razorpay_payment_id){
        return res.json({
            success : false,
            message : "Payment details are missing"
        })
    }

    const topup = await walletTopupModel.findOne({userId, razorpayOrderId : razorpay_order_id, status : "PENDING"});

    if(!topup) {
        return  res.status(404).json({
            success : false,
            message : "Pending wallet top-up not found"
        })
    };

    const payment = await razorpay.payments.fetch(razorpay_payment_id);

    if(
        payment.order_id != razorpay_order_id ||
        payment.amount != Math.round(topup.amount * 100) ||
        payment.currency != "INR" || 
        payment.status != "failed"
     ){
        return res.status(400).json({
            success : false,
            message : "Invalid failed payment details"
        })
     }

    const existingTransaction = await walletTransactionModel.findOne({
        transactionId : razorpay_payment_id
    })

    if(existingTransaction) {
        return res.json({
            success : true,
            message : "Failed transaction already recorded"
        })
    }

    const walletTransaction = await walletTransactionModel.create({
        userId : userId,
        walletId : topup.walletId,
        type : "CREDIT",
        amount : topup.amount,
        description : "Failed wallet top-up through Razorpay",
        transactionId : razorpay_payment_id,
        status : "FAILED"
    });

    if(!walletTransaction){
        console.log("failed transaction added failed");
        return
    }

    console.log("failed transaction added done")

    return res.json({
        success : true,
        message : "Failed payment recorded successfully"
    })
}