const mongoose = require("mongoose");

const cafeConfigSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      default: "main"
    },
    totalTables: {
      type: Number,
      required: true,
      min: 1,
      default: 12
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("CafeConfig", cafeConfigSchema);
