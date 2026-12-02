import { userModel } from "../../models/user.js";

export const updateNewData = async (userId, userData) => {
    try {
        const updates = {};
        if (userData.name !== undefined) updates.name = userData.name;
        if (userData.email !== undefined) updates.email = userData.email;
        if (userData.phone !== undefined) updates.phoneNumber = userData.phone;

        const result = await userModel.findByIdAndUpdate(
            userId,
            { $set: updates },
            { returnDocument: "after" }
        );
        return result;
    } catch (err) {
        console.log(`this error happened on updateNewData function profile service file : ${err}`);
        return null;
    }
};

export const profileImageUploadService = async (userId, imageFile) => {
    try {
        const result = await userModel.findByIdAndUpdate(
            userId,
            { $set: { profileImage: imageFile } },
            { returnDocument: "after" }
        );
        return result;
    } catch (error) {
        console.log(`profileImageUploadService error : ${error}`);
        return null;
    }
};
