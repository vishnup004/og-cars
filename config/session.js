import session from "express-session";
import "dotenv/config";

export const sessionConfig = session({
    secret : process.env.SESSION_SECRET || "og_cars_default_session_secret_key",
    resave : false,
    saveUninitialized : false,
    cookie : {
        maxAge : 1000 * 60 * 60,
        httpOnly : true,
    }
})
