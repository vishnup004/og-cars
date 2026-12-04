import { userModel } from "../../models/user.js";
import { changeOldPassword, updateNewPasswordService } from "../../services/user/changePassword.js";
import { sendOtpEmail } from "../../services/user/userService.js";
import bcrypt from "bcrypt";

export const changePassword = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const { currentPassword, newPassword, confirmPassword } = req.body;
        const user = await userModel.findById(userId);

        if (!user) {
            return res.redirect("/login");
        }

        if (!user.password) {
            return res.render("user/changePassword", {
                success: false,
                message: "This account uses Google sign-in. Use Forgot Password to set a password."
            });
        }

        if (!currentPassword || !newPassword || !confirmPassword) {
            return res.render("user/changePassword", {
                success: false,
                message: "All password fields are required"
            });
        }

        if (newPassword !== confirmPassword) {
            return res.render("user/changePassword", {
                success: false,
                message: "New password and confirm password do not match"
            });
        }

        const compare = await bcrypt.compare(currentPassword, user.password);
        if (!compare) {
            return res.render("user/changePassword", {
                success: false,
                message: "Incorrect password"
            });
        }

        const result = await changeOldPassword(newPassword, userId);
        if (!result) {
            return res.render("user/changePassword", {
                success: false,
                message: "Something went wrong"
            });
        }

        return res.render("user/changePassword", {
            success: true,
            message: "Change password successfully"
        });
    } catch (error) {
        console.error("changePassword error:", error);
        return res.render("user/changePassword", {
            success: false,
            message: "Unable to change password"
        });
    }
};

export const getOtpPage = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const user = await userModel.findById(userId);
        if (!user) return res.redirect("/login");

        const otp = await sendOtpEmail(user.email);
        console.log("change password otp : ", otp);

        req.session.otp = otp;
        req.session.expDate = Date.now() + 5 * 60 * 1000;
        req.session.rePassOtpVerified = false;

        return res.render("user/otp");
    } catch (error) {
        console.error("getOtpPage error:", error);
        return res.redirect("/change-password");
    }
};

export const vOtp = (req, res) => {
    const userOtp = typeof req.body.otp === "string" && req.body.otp.trim()
        ? req.body.otp.trim()
        : [req.body.otp1, req.body.otp2, req.body.otp3, req.body.otp4, req.body.otp5, req.body.otp6]
            .map((v) => v || "")
            .join("");

    const createdOtp = req.session.otp;
    const expDate = req.session.expDate;

    if (!createdOtp || !expDate) {
        return res.render("user/otp", {
            message: "OTP session expired. Please request a new code."
        });
    }

    if (Date.now() > expDate) {
        return res.render("user/otp", {
            message: "OTP has expired. Please request a new code."
        });
    }

    if (userOtp !== createdOtp) {
        return res.render("user/otp", {
            message: "Wrong otp"
        });
    }

    req.session.rePassOtpVerified = true;
    delete req.session.otp;
    delete req.session.expDate;

    return res.redirect("/rePassword");
};

export const updateNewPass = async (req, res) => {
    try {
        if (!req.session.rePassOtpVerified) {
            return res.redirect("/change-password/forgot-password");
        }

        const { password } = req.body;
        if (!password || password.length < 8) {
            return res.render("user/rePassword", {
                message: "Password must be at least 8 characters"
            });
        }

        const userId = req.session.user.id;
        const hashed = await bcrypt.hash(password, 10);
        const result = await updateNewPasswordService(userId, hashed);

        if (!result) {
            return res.status(500).render("user/rePassword", {
                message: "Unable to update password"
            });
        }

        delete req.session.rePassOtpVerified;
        return res.redirect("/change-password");
    } catch (error) {
        console.error("updateNewPass error:", error);
        return res.redirect("/change-password");
    }
};

export const rePassResendOtp = async (req, res) => {
    try {
        const email = req.session.user.email;
        const otp = await sendOtpEmail(email);
        console.log("Resent OTP for password reset: ", otp);

        req.session.otp = otp;
        req.session.expDate = Date.now() + 5 * 60 * 1000;
        req.session.rePassOtpVerified = false;

        return res.redirect("/otp");
    } catch (error) {
        console.error("rePassResendOtp error:", error);
        return res.redirect("/otp");
    }
};
