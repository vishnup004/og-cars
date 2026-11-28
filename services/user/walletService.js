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

export const walletTransactionSuccessService = async (userId, amount, orderId, description, type = "DEBIT") => {
    let wallet = await walletModel.findOne({userId});
    if (!wallet) {
        wallet = await walletModel.create({ userId, balance: 0, status: "ACTIVE" });
    }
    const transactionId = `${type === "CREDIT" ? "REFUND-" : ""}${orderId}-${Date.now()}`;

    const result = await walletTransactionModel.create({
        userId,
        transactionId : transactionId,
        walletId : wallet._id,
        description,
        orderId,
        type,
        amount,
        status : "SUCCESS"
    });
    return result
}