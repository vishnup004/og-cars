import crypto from "crypto";

export const generateReferralCode = () => {

    const randomCode = crypto
        .randomBytes(4)
        .toString("hex")
        .toUpperCase();

    return `OG${randomCode}`;
};