import express from "express";
import "dotenv/config"
import passport from "passport";
import "./config/passportConfig.js"
import {connectDB} from "./config/db.js"
import {sessionConfig} from "./config/session.js";
import flash from "connect-flash"
import methodOverride from "method-override"
import userRouter from "./routes/user/userRouter.js";
import adminRouter from "./routes/admin/adminRouter.js";
import razorpay from "./config/razorpay.js";
import nocache from "nocache";
connectDB()
const app = express();

const PORT = process.env.PORT || 5000;

app.set("view engine", "ejs")  
app.use(express.static("public"))
app.use(express.urlencoded({extended : true}))
app.use(express.json())
app.use(methodOverride("_method"))
app.use(nocache())

app.use(sessionConfig);
app.use(flash())

app.use(passport.initialize())
app.use(passport.session());
app.use((req, res, next) => {
    res.locals.flashError = req.flash('error')
    res.locals.flashSuccess = req.flash('success')
    next();
})
app.use(userRouter)
app.use(adminRouter);

app.use((req, res) => {
    res.redirect("/home");
});



app.listen(PORT, () => console.log(`server running on ${PORT}`))