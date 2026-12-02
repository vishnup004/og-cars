import { walletModel } from "../../models/wallet.js";
import { walletTransactionModel } from "../../models/walletTransaction.js";

export const addAmountToWalletService = async (amount, userId) => {
    return await walletModel.updateOne(
        { userId },
        {
            $inc: { balance: Number(amount) },
            $setOnInsert: { status: "ACTIVE" }
        },
        { upsert: true }
    );
};

export const walletTransactionSuccessService = async (userId, amount, orderId, description, type = "DEBIT") => {
    let wallet = await walletModel.findOne({ userId });
    if (!wallet) {
        wallet = await walletModel.create({ userId, balance: 0, status: "ACTIVE" });
    }
    const transactionId = `${type === "CREDIT" ? "REFUND-" : ""}${orderId}-${Date.now()}`;

    return await walletTransactionModel.create({
        userId,
        transactionId,
        walletId: wallet._id,
        description,
        orderId,
        type,
        amount,
        status: "SUCCESS"
    });
};
