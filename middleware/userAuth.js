import { userModel } from "../models/user.js";

const wantsJson = (req) =>
    req.xhr ||
    req.headers["x-requested-with"] === "XMLHttpRequest" ||
    (req.headers.accept && !req.headers.accept.includes("text/html") && req.headers.accept.includes("application/json"));

export const isAuth = async (req, res, next) => {
    try {
        if (!req.session.user?.id) {
            if (wantsJson(req)) {
                return res.status(401).json({ success: false, message: "Please log in to continue." });
            }
            return res.redirect("/login");
        }

        const user = await userModel.findById(req.session.user.id);
        if (!user || user.status === "blocked") {
            req.session.destroy((err) => {
                if (err) console.log(err);
            });
            if (wantsJson(req)) {
                return res.status(401).json({ success: false, message: "Session expired or account blocked." });
            }
            return res.redirect("/login");
        }

        next();
    } catch (error) {
        console.log(`this console from isAuth middleware : ${error}`);
        if (wantsJson(req)) {
            return res.status(500).json({ success: false, message: "Authentication check failed." });
        }
        return res.redirect("/login");
    }
};

export const isLoggedIn = async (req, res, next) => {
    try {
        if (req.session.user?.id) {
            const user = await userModel.findById(req.session.user.id);
            if (!user || user.status === "blocked") {
                delete req.session.user;
                return next();
            }
            if (user.status === "active") {
                return res.redirect("/home");
            }
        }
        next();
    } catch (error) {
        console.log(`this console from isLoggedIn middleware : ${error}`);
        next();
    }
};

export const requireVerifiedForgetPassOtp = (req, res, next) => {
    if (!req.session.forgetPassOtpVerified || !req.session.userId) {
        return res.redirect("/forget");
    }
    next();
};
