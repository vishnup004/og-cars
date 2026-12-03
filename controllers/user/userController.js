import { userModel } from "../../models/user.js";
import {
    validatingUser,
    savingUserOnDB,
    sendOtpEmail,
    resetUserPassword,
    checkingLoginCredential
} from "../../services/user/userService.js";
import { walletModel } from "../../models/wallet.js";
import { generateReferralCode } from "../../utils/genRefferCode.js";
import { couponModal } from "../../models/coupon.js";
import { walletTransactionSuccessService } from "../../services/user/walletService.js";

export let signup = async (req, res) => {
    const rawName = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const rawEmail = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const trimmedRef = typeof req.body.refferCode === "string" ? req.body.refferCode.trim().toUpperCase() : "";

    try {
        delete req.session.refferCode;

        if (trimmedRef.length > 0) {
            const isMatch = await userModel.findOne({ refferCode: trimmedRef, status: "active" });
            if (!isMatch) {
                return res.render("user/signup", { message: "Invalid referral code, try again" });
            }
            req.session.refferCode = trimmedRef;
        }

        const nameRegex = /^(?=.*\p{L})[\p{L}\p{M} .'-]{2,50}$/u;
        if (!rawName || !nameRegex.test(rawName)) {
            return res.render("user/signup", { message: "Enter valid name" });
        }

        const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
        if (!rawEmail || !emailRegex.test(rawEmail)) {
            return res.render("user/signup", { message: "Enter valid email" });
        }

        if (!password || password.length < 8) {
            return res.render("user/signup", { message: "Password must be at least 8 characters" });
        }

        const result = await validatingUser({
            name: rawName,
            email: rawEmail,
            password
        });
        if (!result.success) {
            return res.render("user/signup", { message: result.message });
        }

        const otp = await sendOtpEmail(rawEmail);

        console.log("otp : ", otp);

        req.session.otpExpiry = Date.now() + 5 * 60 * 1000;
        req.session.otp = otp;
        req.session.userData = {
            name: rawName,
            email: rawEmail,
            password
        };

        req.session.save((err) => {
            if (err) {
                console.log(`this error occuring session saving in the signup function(contorller) =: ${err}`);
                return res.render("user/signup", { message: "Session error, please try again" });
            }
            return res.redirect("/signupOtp");
        });
    } catch (err) {
        console.log(err);
        return res.status(500).render("user/signup", { message: "Unable to process signup. Please try again." });
    }
};

export const varifyOTP = async (req, res) => {
    try {
        const enteredOtp = typeof req.body.otp === "string" ? req.body.otp.trim() : "";
        if (!req.session.userData || !req.session.otp || !req.session.otpExpiry) {
            return res.status(400).json({
                success: false,
                message: "Signup session expired. Please sign up again."
            });
        }

        if (Date.now() > req.session.otpExpiry) {
            return res.json({
                success: false,
                message: "Otp Expired"
            });
        }

        if (enteredOtp !== req.session.otp) {
            return res.json({
                success: false,
                message: "Invalid OTP"
            });
        }

        const refferCode = generateReferralCode();
        const newUser = await savingUserOnDB(req.session.userData, refferCode);
        req.session.user = {
            id: newUser._id,
            name: newUser.name,
            email: newUser.email,
            role: "user"
        };

        delete req.session.otp;
        delete req.session.userData;
        delete req.session.otpExpiry;

        await walletModel.findOneAndUpdate(
            { userId: req.session.user.id },
            { $setOnInsert: { userId: req.session.user.id, balance: 0, status: "ACTIVE" } },
            { upsert: true }
        );

        if (req.session?.refferCode) {
            const refercode = req.session.refferCode;
            const referrer = await userModel.findOne({ refferCode: refercode });
            if (referrer) {
                await walletModel.findOneAndUpdate(
                    { userId: referrer._id },
                    { $inc: { balance: 500 }, $setOnInsert: { status: "ACTIVE" } },
                    { upsert: true, returnDocument: "after" }
                );
                await walletTransactionSuccessService(
                    referrer._id,
                    500,
                    `REF-${newUser._id.toString().slice(-6).toUpperCase()}`,
                    `Referral bonus for inviting ${newUser.name}`,
                    "CREDIT"
                );
                await userModel.updateOne({ _id: referrer._id }, { $inc: { refferCount: 1 } });

                await couponModal.create({
                    couponCode: "REFERAL-COUPON",
                    discountType: "percentage",
                    discountValue: 10,
                    minOrderLimit: 0,
                    maxOrderLimit: 0,
                    usageLimit: 1,
                    startDate: new Date(),
                    status: "active",
                    couponType: "referal",
                    assignedUser: referrer._id,
                    newUser: req.session.user.id
                });
            }
            delete req.session.refferCode;
        }

        return res.json({
            success: true,
            message: "Verification success",
            redirect: "/home"
        });
    } catch (error) {
        console.log(error);
        return res.status(500).json({ success: false, message: "Something went wrong" });
    }
};

export const verifyEmail = async (req, res) => {
    try {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        const user = await userModel.findOne({ email });
        if (!user) {
            return res.json({
                success: false,
                message: "Email not found!"
            });
        }

        const OTP = await sendOtpEmail(email);

        console.log("varify email otp :" , OTP)

        req.session.forgetPassOtp = OTP;
        req.session.varifyEmail = email;
        req.session.forgetPassOtpExpiry = Date.now() + 5 * 60 * 1000;
        req.session.forgetPassOtpVerified = false;
        req.session.userId = user._id;

        return res.json({ success: true, message: "Email verification success", redirectUrl: "/forgetPassOtp" });
    } catch (error) {
        console.log(`this error comes from verifyEmail function =: ${error}`);
        return res.status(500).json({
            success: false,
            message: "Something went wrong"
        });
    }
};

export const varifyOTP2 = async (req, res) => {
    try {
        const userOTP = typeof req.body.otp === "string"
            ? req.body.otp.trim()
            : [req.body.otp1, req.body.otp2, req.body.otp3, req.body.otp4, req.body.otp5, req.body.otp6].join("");

        if (!/^\d{6}$/.test(userOTP)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 6-digit OTP"
            });
        }

        if (!req.session.forgetPassOtp || !req.session.forgetPassOtpExpiry) {
            return res.status(400).json({
                success: false,
                message: "OTP session expired. Please request a new code."
            });
        }

        if (Date.now() > req.session.forgetPassOtpExpiry) {
            delete req.session.forgetPassOtp;
            delete req.session.forgetPassOtpExpiry;
            return res.status(400).json({
                success: false,
                message: "OTP has expired. Please request a new code."
            });
        }

        if (userOTP !== req.session.forgetPassOtp) {
            return res.json({
                success: false,
                message: "Wrong Otp"
            });
        }

        req.session.forgetPassOtpVerified = true;
        delete req.session.forgetPassOtp;
        delete req.session.forgetPassOtpExpiry;

        return res.json({
            success: true,
            redirect: "/resetPass"
        });
    } catch (err) {
        console.log(`this error happened on verifyOTP2 function =: ${err}`);
        return res.status(500).json({
            success: false,
            message: "internal error"
        });
    }
};

export const forgetPasswordUpdate = async (req, res) => {
    try {
        const { password, confirmPassword } = req.body;
        if (!password || password.length < 8 || password !== confirmPassword) {
            return res.redirect("/resetPass");
        }

        const result = await resetUserPassword(password, req.session.userId);
        if (!result?.success) {
            return res.redirect("/forget");
        }

        const existsUser = await userModel.findById(req.session.userId);
        if (!existsUser) {
            return res.redirect("/login");
        }

        req.session.user = {
            id: existsUser._id,
            name: existsUser.name,
            email: existsUser.email,
            role: "user"
        };

        delete req.session.forgetPassOtpVerified;
        delete req.session.varifyEmail;
        delete req.session.userId;

        return res.redirect("/home");
    } catch (err) {
        console.log(`this error comes from forgetPasswordUpdate =: ${err}`);
        return res.status(500).send("Internal error");
    }
};

export const login = async (req, res) => {
    try {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";

        if (!email || !password) {
            return res.render("user/login", {
                success: false,
                message: "Email and password are required"
            });
        }

        const result = await checkingLoginCredential(email, password);
        if (!result.success) {
            return res.render("user/login", {
                success: result.success,
                message: result.message
            });
        }

        const user = await userModel.findOne({ email });
        if (!user) {
            return res.render("user/login", {
                success: false,
                message: "User not found"
            });
        }

        if (user.status === "blocked") {
            return res.render("user/login", {
                blockedMsg: "Your account has been blocked"
            });
        }

        req.session.user = {
            id: user._id,
            name: user.name,
            email: user.email,
            role: "user"
        };

        req.session.save((err) => {
            if (err) {
                console.log(`this error happened on session.save() : ${err}`);
                return res.render("user/login", {
                    success: false,
                    message: "Session error"
                });
            }
            return res.redirect("/home");
        });
    } catch (error) {
        console.log(error);
        return res.render("user/login", {
            success: false,
            message: "Internal error"
        });
    }
};

export const signupResendOtp = async (req, res) => {
    try {
        const email = req.session.userData?.email;
        if (!email) {
            return res.redirect("/signup");
        }

        const otp = await sendOtpEmail(email);

        console.log("singup resend otp :", otp)
        req.session.otp = otp;
        req.session.otpExpiry = Date.now() + 5 * 60 * 1000;
        return res.redirect("/signupOtp");
    } catch (error) {
        console.log("signupResendOtp error:", error);
        return res.redirect("/signupOtp");
    }
};

export const forgetPassResendOtp = async (req, res) => {
    const email = req.session.varifyEmail;

    try {
        if (!email) {
            return res.status(400).json({
                success: false,
                message: "Session expired"
            });
        }

        const otp = await sendOtpEmail(email);

        console.log("forget password resend otp :", otp);
        req.session.forgetPassOtp = otp;
        req.session.forgetPassOtpExpiry = Date.now() + 5 * 60 * 1000;
        req.session.forgetPassOtpVerified = false;
        return res.redirect("/forgetPassOtp");
    } catch (error) {
        console.log(`this error comes from resendotp controll fun: ${error}`);
        return res.status(500).json({
            success: false,
            message: "Unable to resend OTP"
        });
    }
};
