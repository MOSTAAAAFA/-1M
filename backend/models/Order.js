const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
    },
    name: String,
    brand: String,
    price: Number,
    quantity: { type: Number, default: 1 },
    image: String,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    items: [orderItemSchema],
    subtotal: { type: Number },
    tax: { type: Number },
    total: { type: Number, required: true },
    currency: { type: String, default: "usd" },
    status: {
      type: String,
      enum: ["pending", "processing", "shipped", "delivered", "cancelled", "completed"],
      default: "pending",
    },
    // Payment is tracked separately from fulfilment: an order can be delivered
    // while a refund is pending, and a paid order still needs to be shipped.
    paymentStatus: {
      type: String,
      enum: ["unpaid", "paid", "failed", "refunded"],
      default: "unpaid",
      index: true,
    },
    paymentIntentId: { type: String, index: true },
    paymentMethod: { type: String },
    paidAt: { type: Date },
    refundedAt: { type: Date },
    customer: {
      name: String,
      email: String,
      phone: String,
    },
  },
  { timestamps: true }
);

orderSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Order", orderSchema);