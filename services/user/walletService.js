import { type } from "os";
import { walletModel } from "../../models/wallet.js";
import { walletTransactionModel } from "../../models/walletTransaction.js";
import { generateOrderId } from "../../utils/genOrderId.js";
import { json } from "stream/consumers";

export const addAmountToWalletService = async (amount, userId) => {
    return await walletModel.updateOne({userId : userId}, {
        $inc : {
            balance : Number(amount)
        },
    },{$upsert : true});
}

export const walletTransactionSuccessService = async (userId, amount, orderId, description) => {
    const wallet = await walletModel.findOne({userId});
    const transactionId = orderId

    const result = await walletTransactionModel.create({
        userId,
        transactionId : transactionId,
        walletId : wallet._id,
        description,
        orderId,
        type : "DEBIT",
        amount,
        status : "SUCCESS"
    });
    return result
}