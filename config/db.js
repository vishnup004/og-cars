import mongoose from "mongoose";
import "dotenv/config";

export const connectDB = async () => {
    try{
    await mongoose.connect(process.env.MONGO_URL);
    console.log("Mongo Atless connected successfully")
    }catch(error){
        console.log("Mongo Atless connection failed")
        console.log(error.message)
    }
}
