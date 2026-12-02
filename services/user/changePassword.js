import { userModel } from "../../models/user.js";
import bcrypt from "bcrypt";

export const changeOldPassword = async (newPass, userId) => {
    try {
        const encryptPass = await bcrypt.hash(newPass, 10);
        const result = await userModel.findByIdAndUpdate(
            userId,
            { $set: { password: encryptPass } },
            { returnDocument: "after" }
        );
        return result;
    } catch (error) {
        console.log(`this console from changeOldPassword function on service file : ${error}`);
        return null;
    }
};

export const updateNewPasswordService = async (userId, hashPass) => {
    try {
        const result = await userModel.findByIdAndUpdate(
            userId,
            { $set: { password: hashPass } },
            { returnDocument: "after" }
        );
        return result;
    } catch (error) {
        console.log(`updateNewPasswordService error : ${error}`);
        return null;
    }
};
