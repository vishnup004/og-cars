import { userModel } from "../../models/user.js"

export const getRefferAndEarnPaga = async (req, res) => {
    const user = await userModel.findOne({_id : req.session.user.id});

    const reffercode = user.refferCode;
    
    return res.render("user/referEarn", {
        reffercode
    })
}