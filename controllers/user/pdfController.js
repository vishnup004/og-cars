import PDFDocument from "pdfkit";
import { orderModel } from "../../models/order.js";

export const downloadInvoice = async (req, res) => {
    try {

        const { id } = req.params;

        const order = await orderModel.findOne({
            orderId : id,
            userId: req.session.user.id,
            orderStatus: "DELIVERED"
        });

        if (!order) {
            return res.status(404).send("Invoice not found");
        }

        const doc = new PDFDocument({
            size: "A4",
            margin: 40,
            compress: true
        });

        res.setHeader(
            "Content-Type",
            "application/pdf"
        );

        res.setHeader(
            "Content-Disposition",
            `attachment; filename=invoice-${order.orderId}.pdf`
        );

        doc.pipe(res);

        const startX = 40;
        const tableWidth = 515; // A4 width (595.28) - 2 * 40 margin

        // Company header
        doc.font("Helvetica-Bold")
           .fontSize(20)
           .text("OG_CARS", { align: "center" });

        doc.font("Helvetica")
           .fontSize(10)
           .text("RC Cars E-Commerce Store", { align: "center" });

        doc.moveDown(0.8);
        doc.moveTo(startX, doc.y)
           .lineTo(startX + tableWidth, doc.y)
           .stroke();

        doc.moveDown(1);

        // Invoice details
        doc.font("Helvetica-Bold")
           .fontSize(14)
           .text("TAX INVOICE");

        doc.moveDown(0.5);

        doc.font("Helvetica")
           .fontSize(10)
           .text(`Invoice Number: ${order.orderId}`)
           .text(`Order Date: ${order.createdAt ? new Date(order.createdAt).toDateString() : "N/A"}`)
           .text(`Payment Method: ${order.paymentMethod || "N/A"}`)
           .text(`Payment Status: ${order.paymentStatus || "N/A"}`);

        doc.moveDown(1);

        // Customer details
        doc.font("Helvetica-Bold")
           .fontSize(12)
           .text("Billing / Shipping Details");

        doc.moveDown(0.3);

        const addr = order.shippingAddress || {};
        doc.font("Helvetica")
           .fontSize(10)
           .text(`Name: ${addr.name || "N/A"}`)
           .text(`Phone: ${addr.phone || addr.phoneNumber || "N/A"}`)
           .text(`Address: ${addr.addressLine || "N/A"}`, { width: tableWidth });

        doc.moveDown(1.2);

        // Order Items
        doc.font("Helvetica-Bold")
           .fontSize(12)
           .text("Order Items");

        doc.moveDown(0.5);

        const columns = {
            product: startX,
            qty: 310,
            price: 365,
            total: 460
        };

        // Table header
        const headerY = doc.y;
        doc.font("Helvetica-Bold").fontSize(10);
        doc.text("Product", columns.product, headerY, { width: 255 });
        doc.text("Qty", columns.qty, headerY, { width: 45, align: "right" });
        doc.text("Unit Price", columns.price, headerY, { width: 85, align: "right" });
        doc.text("Total", columns.total, headerY, { width: 95, align: "right" });

        doc.moveTo(startX, headerY + 15)
           .lineTo(startX + tableWidth, headerY + 15)
           .stroke();

        doc.y = headerY + 22;

        // Product rows
        doc.font("Helvetica").fontSize(9);

        let subtotal = 0;
        let totalOfferDiscount = 0;

        (order.items || []).forEach(item => {
            const productName = item.productName || "Item";
            const qty = Number(item.quantity) || 0;
            const price = Number(item.price) || 0;
            const offerAmount = Number(item.offerAmount) || 0;
            const itemTotal = qty * price;

            subtotal += itemTotal;
            totalOfferDiscount += offerAmount;

            const nameHeight = doc.heightOfString(productName, { width: 255 });
            const rowHeight = Math.max(nameHeight, 14) + 8;

            if (doc.y + rowHeight > 760) {
                doc.addPage();
                doc.y = 40;
            }

            const rowY = doc.y;

            doc.text(productName, columns.product, rowY, { width: 255 });
            doc.text(String(qty), columns.qty, rowY, { width: 45, align: "right" });
            doc.text(`Rs. ${price.toFixed(2)}`, columns.price, rowY, { width: 85, align: "right" });
            doc.text(`Rs. ${itemTotal.toFixed(2)}`, columns.total, rowY, { width: 95, align: "right" });

            doc.y = rowY + rowHeight;
        });

        // Bottom line
        doc.moveTo(startX, doc.y)
           .lineTo(startX + tableWidth, doc.y)
           .stroke();

        doc.moveDown(0.8);

        // Totals breakdown (Subtotal, Offer, Coupon, Grand Total)
        const totalAmount = Number(order.totalAmount) || 0;
        const couponDiscount = Math.max(0, subtotal - totalOfferDiscount - totalAmount);

        doc.font("Helvetica").fontSize(10);
        doc.text(`Subtotal: Rs. ${subtotal.toFixed(2)}`, startX, doc.y, {
            width: tableWidth,
            align: "right"
        });

        if (totalOfferDiscount > 0) {
            doc.text(`Offer Discount: - Rs. ${totalOfferDiscount.toFixed(2)}`, startX, doc.y, {
                width: tableWidth,
                align: "right"
            });
        }

        if (order.coupon) {
            const couponLabel = couponDiscount > 0
                ? `Coupon (${order.coupon}): - Rs. ${couponDiscount.toFixed(2)}`
                : `Coupon Applied: ${order.coupon}`;
            doc.text(couponLabel, startX, doc.y, {
                width: tableWidth,
                align: "right"
            });
        } else if (couponDiscount > 0) {
            doc.text(`Discount: - Rs. ${couponDiscount.toFixed(2)}`, startX, doc.y, {
                width: tableWidth,
                align: "right"
            });
        }

        doc.moveDown(0.3);

        // Grand Total
        doc.font("Helvetica-Bold")
           .fontSize(12)
           .text(
               `Grand Total: Rs. ${totalAmount.toFixed(2)}`,
               startX,
               doc.y,
               { width: tableWidth, align: "right" }
           );

        doc.end();

    } catch (error) {

        console.error("Invoice Download Error:", error);

        if (!res.headersSent) {
            res.status(500).send("Unable to generate invoice");
        }

    }
};