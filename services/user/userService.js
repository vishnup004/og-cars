import bcrypt from "bcrypt";
import { userModel } from "../../models/user.js";
import transporter from "../../config/mail.js";
import { generateOtp } from "../../utils/otpGeneratore.js";

export const validatingUser = async (userData) => {
    const existingUser = await userModel.findOne({ email: userData.email });

    if (existingUser) {
        return {
            success: false,
            message: "Email already exists"
        };
    }

    return { success: true };
};

export const savingUserOnDB = async (data, refferCode) => {
    const hashedPass = await bcrypt.hash(data.password, 10);
    const user = new userModel({
        name: data.name,
        email: data.email,
        password: hashedPass,
        refferCode
    });
    await user.save();
    return user;
};

export const sendOtpEmail = async (email) => {
    const otp = generateOtp();
    await transporter.sendMail({
        from: process.env.EMAIL,
        to: email,
        subject: "Email Verification",
        text: `Your verification code is ${otp}. It expires in 5 minutes.`
    });
    return otp;
};

export const resetUserPassword = async (password, userId) => {
    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await userModel.findOneAndUpdate(
            { _id: userId },
            { password: hashedPassword },
            { returnDocument: "after" }
        );

        if (!user) {
            return {
                success: false,
                message: "User not found"
            };
        }

        return {
            success: true,
            message: "Password updated successfully"
        };
    } catch (error) {
        console.log(`this error comes from resetUserPassword function =: ${error}`);
        return {
            success: false,
            message: "Internal error"
        };
    }
};

export const checkingLoginCredential = async (email, password) => {
    try {
        const user = await userModel.findOne({ email });

        if (!user) {
            return {
                success: false,
                message: "User not found"
            };
        }

        if (!user.password) {
            return {
                success: false,
                message: "This account uses Google sign-in. Please continue with Google."
            };
        }

        const isTrue = await bcrypt.compare(password, user.password);

        if (!isTrue) {
            return {
                success: false,
                message: "Invalid credentials"
            };
        }

        return {
            success: true,
            message: "Login success"
        };
    } catch (error) {
        console.log(`this error comes from checkingLoginCredential fun from service : ${error}`);
        return {
            success: false,
            message: "Internal error"
        };
    }
};
