const mongoose = require("mongoose");

const departmentSchema = new mongoose.Schema(
  {
    hospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      required: true,
      index: true,
    },
    name: { type: String, required: [true, "Department name is required"], trim: true },
    description: { type: String, default: "" },
    head: { type: String, default: "" },
    phone: { type: String, default: "" },
    available24h: { type: Boolean, default: false },
  },
  { timestamps: true }
);

departmentSchema.index({ hospital: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Department", departmentSchema);
