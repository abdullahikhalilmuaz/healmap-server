const mongoose = require("mongoose");

const emergencyRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    nearestHospital: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Hospital",
      default: null,
    },
    distanceKm: { type: Number, default: 0 },
    etaMinutes: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["initiated", "routed", "completed", "cancelled"],
      default: "initiated",
    },
    deviceInfo: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("EmergencyRequest", emergencyRequestSchema);
