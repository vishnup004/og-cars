import PDFDocument from "pdfkit";
import { orderModel } from "../../models/order.js";

export const downloadReturnInvoice = async (req, res) => {
    try {
        const { id } = req.params;

        const order = await orderModel.findOne({
            orderId: id,
            userId: req.session.user.id,
            orderStatus: "DELIVERED",
            "returnRequest.status": "REFUNDED"
        });

        if (!order) {
            return res.status(404).send("Return invoice not found");
        }

        const doc = new PDFDocument({
            size: "A4",
            margin: 40,
            compress: true
        });

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename=return-invoice-${order.orderId}.pdf`
        );

        doc.pipe(res);

        const startX = 40;
        const tableWidth = 515;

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

        // Return Invoice details
        const ret = order.returnRequest || {};
        doc.font("Helvetica-Bold")
           .fontSize(14)
           .text("RETURN / REFUND INVOICE");

        doc.moveDown(0.5);

        doc.font("Helvetica")
           .fontSize(10)
           .text(`Order ID: ${order.orderId}`)
           .text(`Order Date: ${order.createdAt ? new Date(order.createdAt).toDateString() : "N/A"}`)
           .text(`Return Status: ${ret.status || "REFUNDED"}`)
           .text(`Return Scope: ${ret.scope || "ORDER"}`)
           .text(`Requested Date: ${ret.requestedAt ? new Date(ret.requestedAt).toDateString() : "N/A"}`)
           .text(`Return Reason: ${ret.reason || "N/A"}`, { width: tableWidth })
           .text(`Payment Method: ${order.paymentMethod || "N/A"}`)
           .text(`Payment Status: ${order.paymentStatus || "N/A"}`);

        doc.moveDown(1);

        // Customer / Pickup details
        doc.font("Helvetica-Bold")
           .fontSize(12)
           .text("Customer & Pickup Details");

        doc.moveDown(0.3);

        const addr = order.shippingAddress || {};
        doc.font("Helvetica")
           .fontSize(10)
           .text(`Name: ${addr.name || "N/A"}`)
           .text(`Phone: ${ret.contactPhone || addr.phone || addr.phoneNumber || "N/A"}`)
           .text(`Pickup Address: ${ret.pickupAddress || addr.addressLine || "N/A"}`, { width: tableWidth });

        if (ret.courierPartner) {
            doc.text(`Courier Partner: ${ret.courierPartner}`);
        }

        doc.moveDown(1.2);

        // Returned Items
        doc.font("Helvetica-Bold")
           .fontSize(12)
           .text("Returned Items");

        doc.moveDown(0.5);

        const columns = {
            product: startX,
            qty: 340,
            amount: 430
        };

        const headerY = doc.y;
        doc.font("Helvetica-Bold").fontSize(10);
        doc.text("Product", columns.product, headerY, { width: 285 });
        doc.text("Qty", columns.qty, headerY, { width: 60, align: "right" });
        doc.text("Refund Amount", columns.amount, headerY, { width: 125, align: "right" });

        doc.moveTo(startX, headerY + 15)
           .lineTo(startX + tableWidth, headerY + 15)
           .stroke();

        doc.y = headerY + 22;

        doc.font("Helvetica").fontSize(9);

        const returnItems = Array.isArray(ret.items) && ret.items.length > 0
            ? ret.items
            : (order.items || []).map(item => ({
                productName: item.productName,
                quantity: item.quantity,
                itemAmount: (Number(item.quantity) || 0) * (Number(item.price) || 0)
            }));

        let totalRefunded = 0;

        returnItems.forEach(item => {
            const productName = item.productName || "Item";
            const qty = Number(item.quantity) || 0;
            const itemAmount = Number(item.itemAmount) || 0;
            totalRefunded += itemAmount;

            const nameHeight = doc.heightOfString(productName, { width: 285 });
            const rowHeight = Math.max(nameHeight, 14) + 8;

            if (doc.y + rowHeight > 760) {
                doc.addPage();
                doc.y = 40;
            }

            const rowY = doc.y;

            doc.text(productName, columns.product, rowY, { width: 285 });
            doc.text(String(qty), columns.qty, rowY, { width: 60, align: "right" });
            doc.text(`Rs. ${itemAmount.toFixed(2)}`, columns.amount, rowY, { width: 125, align: "right" });

            doc.y = rowY + rowHeight;
        });

        doc.moveTo(startX, doc.y)
           .lineTo(startX + tableWidth, doc.y)
           .stroke();

        doc.moveDown(0.8);

        const finalRefundAmount = ret.scope === "ORDER" && totalRefunded === 0
            ? (Number(order.totalAmount) || 0)
            : totalRefunded;

        doc.font("Helvetica-Bold")
           .fontSize(12)
           .text(
               `Total Refunded: Rs. ${finalRefundAmount.toFixed(2)}`,
               startX,
               doc.y,
               { width: tableWidth, align: "right" }
           );

        doc.end();
    } catch (error) {
        console.error("Return Invoice Download Error:", error);

        if (!res.headersSent) {
            res.status(500).send("Unable to generate return invoice");
        }
    }
};
