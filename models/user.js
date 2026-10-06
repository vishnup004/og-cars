import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
{
    name : {
        type : String,
        require : true,
    },
    email : {
        type : String, 
        require : true,
        unique : true,
    },
    password : {
        type : String,
        // require : true,
    },
    // isBlocked : {
    //     type : Boolean,
    //     default : false
    // },
    googleId : {
        type : String,
    },
    phoneNumber : {
        type : String,
        default : null,
        trim : true,
    },
    status : {
        type : String,
        enaum : ["active" , "blocked"],
        default : "active",
    }
},{
    timestamps : true
}
);
let userModel = mongoose.model("User", userSchema)
export default userModel;