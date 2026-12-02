import addressModel from "../../models/address.js";

const isTruthy = (value) => value === true || value === "true" || value === "on";

export const getAddressesWithDefault = async (userId) => {
    const addresses = await addressModel.find({ userId }).sort({ isDefault: -1, _id: 1 });
    if (addresses.length === 0) return addresses;

    const defaultAddresses = addresses.filter((address) => address.isDefault);
    if (defaultAddresses.length !== 1) {
        const defaultAddress = defaultAddresses[0] || addresses[0];
        await addressModel.updateMany({ userId }, { $set: { isDefault: false } });
        await addressModel.updateOne(
            { _id: defaultAddress._id, userId },
            { $set: { isDefault: true } }
        );
        addresses.forEach((address) => {
            address.isDefault = address._id.equals(defaultAddress._id);
        });
    }

    return addresses;
};

export const addAddressService = async (userId, data) => {
    const hasAddresses = await addressModel.exists({ userId });
    const isDefault = isTruthy(data.isDefault) || !hasAddresses;
    const result = await addressModel.create({
        userId,
        name: data.name,
        phoneNumber: data.phoneNumber || data.phone,
        addressLine: data.addressLine,
        district: data.district,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        label: data.label || "HOME",
        isDefault
    });

    if (isDefault) {
        await addressModel.updateMany(
            { userId, _id: { $ne: result._id } },
            { $set: { isDefault: false } }
        );
    }

    return result;
};

export const editAddressService = async (addressId, userId, data) => {
    const updates = {
        name: data.name,
        phoneNumber: data.phoneNumber || data.phone,
        addressLine: data.addressLine,
        district: data.district,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        label: data.label
    };

    if (isTruthy(data.isDefault)) {
        updates.isDefault = true;
    }

    const result = await addressModel.findOneAndUpdate(
        { _id: addressId, userId },
        { $set: updates },
        { returnDocument: "after", runValidators: true }
    );

    if (result?.isDefault) {
        await addressModel.updateMany(
            { userId, _id: { $ne: result._id } },
            { $set: { isDefault: false } }
        );
    }

    return result;
};

export const setDefaultAddressService = async (addressId, userId) => {
    const address = await addressModel.findOne({ _id: addressId, userId });
    if (!address) return null;

    await addressModel.updateMany({ userId }, { $set: { isDefault: false } });
    address.isDefault = true;
    await address.save();

    return address;
};
