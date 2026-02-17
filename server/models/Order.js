const mongoose = require("mongoose");

const orderItemSchema = new mongoose.Schema(
  {
    menuItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MenuItem",
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    price: {
      type: Number,
      required: true,
      min: 0
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1
    },
    status: {
      type: String,
      enum: ["PENDING", "DONE"],
      default: "PENDING"
    }
  },
  { _id: true }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: Number,
      required: true
    },
    orderDateKey: {
      type: String,
      required: true,
      index: true
    },
    tableNumber: {
      type: Number,
      required: true,
      min: 1
    },
    status: {
      type: String,
      enum: ["OPEN", "COMPLETED", "CANCELED"],
      default: "OPEN"
    },
    items: {
      type: [orderItemSchema],
      default: []
    },
    subtotal: {
      type: Number,
      default: 0
    },
    total: {
      type: Number,
      default: 0
    },
    closedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
