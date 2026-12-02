import addressModel from "../../models/address.js";
import {
    addAddressService,
    editAddressService,
    getAddressesWithDefault,
    setDefaultAddressService
} from "../../services/user/addressService.js";

export const adderssPage = async (req, res) => {
    try {
        const addresses = await getAddressesWithDefault(req.session.user.id);
        return res.render("user/address", { addresses });
    } catch (error) {
        console.error("Failed to load address page:", error);
        return res.status(500).send("Unable to load addresses");
    }
};

export const addAndEditAddress = async (req, res) => {
    try {
        if(!req.body.name){
            return res.json({success : false, message : "Name is required"})
        };
        
        if(!/^[a-zA-Z\s.'-]{2,50}$/.test(req.body.name.trim())){
            return res.json({success : false, message : "Enter a valid name"})
        }

        // if(!req.body.phoneNumber || !req.body.phone){
        //     return res.json({success : "Phone number is required"})
        // }else if(!/^[6-9]\d{9}$/.test(req.body.phoneNumber.trim())){
        //     return res.json({success : false, message : "Enter valid 10-digit phone number "})
        // }
        const userId = req.session.user.id;
        const address = req.body.addressId
            ? await editAddressService(req.body.addressId, userId, req.body)
            : await addAddressService(userId, req.body);

        if (!address) {
            if (req.is("application/json")) {
                return res.status(404).json({ success: false, message: "Address not found" });
            }
            return res.redirect("/address");
        }

        if (req.is("application/json")) {
            return res.json({ success: true, address });
        }
        return res.redirect("/address");
    } catch (error) {
        console.error("Failed to save address:", error);
        if (req.is("application/json")) {
            return res.status(500).json({ success: false, message: "Unable to save address" });
        }
        return res.status(500).send("Unable to save address");
    }
};

export const setDefaultAddress = async (req, res) => {
    try {
        const { addressId } = req.body;
        if (!addressId) {
            return res.status(400).json({ success: false, message: "Address ID is required" });
        }

        const address = await setDefaultAddressService(addressId, req.session.user.id);
        if (!address) {
            return res.status(404).json({ success: false, message: "Address not found" });
        }

        return res.json({ success: true });
    } catch (error) {
        console.error("Failed to set default address:", error);
        return res.status(500).json({ success: false, message: "Unable to set default address" });
    }
};

export const deleteAddress = async (req, res) => {
    try {
        const userId = req.session.user.id;
        const result = await addressModel.findOneAndDelete({
            _id: req.body.addressId,
            userId
        });

        if (!result) {
            return res.redirect("/address");
        }

        if (result.isDefault) {
            const nextDefault = await addressModel.findOneAndUpdate(
                { userId },
                { $set: { isDefault: true } },
                { returnDocument: "after", sort: { _id: -1 } }
            );
            if (nextDefault) {
                await addressModel.updateMany(
                    { userId, _id: { $ne: nextDefault._id } },
                    { $set: { isDefault: false } }
                );
            }
        }

        return res.redirect("/address");
    } catch (error) {
        console.error("Failed to delete address:", error);
        return res.status(500).send("Unable to delete address");
    }
};
