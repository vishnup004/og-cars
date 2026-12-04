import { userModel } from "../../models/user.js";
import { updateNewData, profileImageUploadService } from "../../services/user/profile.js";
import { sendOtpEmail } from "../../services/user/userService.js";

export const profilePage = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const value = await userModel.findById(userId);

        if (!value) {
            return res.redirect("/login");
        }
        return res.render("user/profile", {
            value
        });
    } catch (error) {
        console.error("profilePage error:", error);
        return res.redirect("/home");
    }
};

export const uploadProfileImage = async (req, res) => {
    try {
        const userId = req.session.user.id;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No image file provided"
            });
        }

        const imagePath = `/uploads/profile/${req.file.filename}`;
        const updatedUser = await profileImageUploadService(userId, imagePath);
        if (!updatedUser) {
            return res.status(500).json({
                success: false,
                message: "Profile image upload failed"
            });
        }

        if (req.headers["x-requested-with"] === "XMLHttpRequest" || req.headers.accept?.includes("application/json")) {
            return res.json({ success: true, profileImage: imagePath });
        }
        return res.redirect("/profile");
    } catch (error) {
        console.log(`this error occuring from uploadProfileImage : ${error}`);
        return res.status(500).json({
            success: false,
            message: "Unable to upload profile image"
        });
    }
};

export const editProfile = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
        const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : "";
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";

        const user = await userModel.findById(userId);
        if (!user) {
            return res.redirect("/profile");
        }

        if (!name || !email) {
            return res.render("user/profile", {
                value: user,
                success: false,
                message: "Name and email are required",
                showOtpModal: false
            });
        }

        const emailChanged = user.email !== email;

        if (!emailChanged) {
            const result = await updateNewData(userId, { name, phone });
            if (result) {
                req.session.user.name = result.name;
            }
            return res.redirect("/profile");
        }

        const existsUser = await userModel.findOne({ email, _id: { $ne: userId } });
        if (existsUser) {
            return res.render("user/profile", {
                value: user,
                success: false,
                message: "This email already taken",
                showOtpModal: false
            });
        }

        const otp = await sendOtpEmail(email);

        console.log("otp generated for email verification: ", otp);

        req.session.changedEmailOtp = otp;
        req.session.emailExp = Date.now() + 5 * 60 * 1000;
        req.session.pendingEmail = email;
        req.session.pendingProfile = { name, phone };

        return res.render("user/profile", {
            value: user,
            showOtpModal: true,
            otpError: ""
        });
    } catch (err) {
        console.log("this error comes from editProfile function : ", err);
        return res.redirect("/profile");
    }
};

export const verifyEmailOtp = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const otp = typeof req.body.otp === "string" ? req.body.otp.trim() : "";
        const user = await userModel.findById(userId);

        if (!user) {
            return res.redirect("/login");
        }

        if (!req.session.changedEmailOtp || !req.session.pendingProfile || !req.session.pendingEmail) {
            return res.redirect("/profile");
        }

        if (req.session.emailExp < Date.now()) {
            return res.render("user/profile", {
                value: user,
                success: false,
                showOtpModal: true,
                otpError: "Otp expired"
            });
        }

        if (req.session.changedEmailOtp !== otp) {
            return res.render("user/profile", {
                value: user,
                success: false,
                showOtpModal: true,
                otpError: "Wrong otp"
            });
        }

        const result = await updateNewData(userId, {
            name: req.session.pendingProfile.name,
            phone: req.session.pendingProfile.phone,
            email: req.session.pendingEmail
        });

        if (result) {
            req.session.user.name = result.name;
            req.session.user.email = result.email;
        }

        delete req.session.changedEmailOtp;
        delete req.session.emailExp;
        delete req.session.pendingEmail;
        delete req.session.pendingProfile;

        return res.redirect("/profile");
    } catch (err) {
        console.log(`this error comes from verifyEmailOtp funcion : ${err}`);
        return res.redirect("/profile");
    }
};

export const logout = (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            console.log(`this consoling from session destroy method : ${err}`);
        }
        res.clearCookie("connect.sid");
        return res.redirect("/login");
    });
};
