import passport from "passport";
import "dotenv/config";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { userModel } from "../models/user.js";
import { walletModel } from "../models/wallet.js";
import { generateReferralCode } from "../utils/genRefferCode.js";

const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CALLBACK_URL } = process.env;

if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
    passport.use(
        new GoogleStrategy(
            {
                clientID: GOOGLE_CLIENT_ID,
                clientSecret: GOOGLE_CLIENT_SECRET,
                callbackURL: GOOGLE_CALLBACK_URL || "/auth/google/callback"
            },
            async (accessToken, refreshToken, profile, done) => {
                const email = profile.emails?.[0]?.value;
                if (!email) {
                    return done(null, false, {
                        message: "Google account email not available"
                    });
                }

                try {
                    let user = await userModel.findOne({ googleId: profile.id });

                    if (!user) {
                        user = await userModel.findOne({ email });
                        if (user) {
                            user.googleId = profile.id;
                            if (!user.refferCode) {
                                user.refferCode = generateReferralCode();
                            }
                            await user.save();
                        } else {
                            user = await userModel.create({
                                googleId: profile.id,
                                name: profile.displayName || email.split("@")[0],
                                email,
                                refferCode: generateReferralCode()
                            });
                        }
                    }

                    await walletModel.findOneAndUpdate(
                        { userId: user._id },
                        { $setOnInsert: { userId: user._id, balance: 0, status: "ACTIVE" } },
                        { upsert: true }
                    );

                    done(null, user);
                } catch (error) {
                    done(error, null);
                }
            }
        )
    );
} else {
    console.warn(
        "Google OAuth is disabled. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in .env to enable it."
    );
}

passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const user = await userModel.findById(id);
        done(null, user);
    } catch (error) {
        done(error, null);
    }
});
