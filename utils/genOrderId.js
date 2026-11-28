import { randomBytes } from "crypto";

export function generateOrderId() {
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, "");

    const randomString = randomBytes(3)
        .toString("hex")
        .toUpperCase();

    return `OGC-${date}-${randomString}`;
}