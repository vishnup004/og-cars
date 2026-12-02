import { userModel } from "../../models/user.js";

export const getRefferAndEarnPaga = async (req, res) => {
    try {
        const user = await userModel.findById(req.session.user.id);
        const reffercode = user?.refferCode || "";

        return res.render("user/referEarn", {
            reffercode
        });
    } catch (error) {
        console.error("getRefferAndEarnPaga error:", error);
        return res.redirect("/home");
    }
};
