import nodemailer from "nodemailer";
import "dotenv/config";

const transporter = nodemailer.createTransport({
    service : "gmail",
    auth : {
        user : (process.env.EMAIL || "").trim(),
        pass : (process.env.EMAIL_PASSWORD || "").replace(/[_\s]+/g, "")
    }
});

export default transporter;