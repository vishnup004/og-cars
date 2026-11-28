import {userModel} from "../models/user.js";
export const isAuth = async (req, res, next) => { 
    try {
        if(!req.session.user){
            return res.redirect("/login")
        }
            const userId = req.session.user.id;
            const user = await userModel.findById(userId)
        if(user.status === "blocked"){
            req.session.destroy((err) => {
                if(err) console.log(err)
            });
            return res.redirect("/login")
        }   
            next();
    } catch (error) {
        console.log(`this console from isAuth middleware : ${error}`)
    }
};

export const isLoggedIn = async (req, res, next) => {
    if(req.session.user){
        const userId = req.session.user.id;
        const user = await userModel.findById(userId)
        if(!user){
            console.log("This user not loggedIn!!!!")
            return res.redirect("/login")
        }
        // if(user.status == "blocked"){
        //     return res.render("user/login", {
        //         success : "error",
        //         blockedMsg : "Your account has been blocked"
        //     })
        // }
        if(user.status === "active"){
            return res.redirect("/home");
        }
    }
    next()
};  

export const requireVerifiedForgetPassOtp = (req, res, next) => {
    if (!req.session.forgetPassOtpVerified || !req.session.userId) {
        return res.redirect("/forget");
    }
    next();
};




 