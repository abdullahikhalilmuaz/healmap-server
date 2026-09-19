const mongoose = require("mongoose");

const hospitalSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Hospital name is required"],
      trim: true,
    },
    slug: { type: String, unique: true, lowercase: true, index: true },
    address: {
      type: String,
      required: [true, "Address is required"],
      trim: true,
    },
    city: { type: String, default: "", trim: true },
    state: { type: String, default: "", trim: true },
    phone: { type: String, required: [true, "Phone is required"], trim: true },
    emergencyContact: { type: String, default: "", trim: true },
    email: { type: String, default: "", lowercase: true, trim: true },
    website: { type: String, default: "" },
    description: { type: String, default: "" },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },
    type: {
      type: String,
      enum: ["hospital", "clinic", "pharmacy", "specialist", "emergency"],
      default: "hospital",
    },
    departments: [{ type: String, trim: true }],
    services: [{ type: String, trim: true }],
    openingHours: { type: String, default: "24/7" },
    hasEmergency: { type: Boolean, default: false },
    hasParking: { type: Boolean, default: false },
    acceptsInsurance: { type: Boolean, default: false },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
      },
    ],
    verified: { type: Boolean, default: false },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

hospitalSchema.index({ location: "2dsphere" });
hospitalSchema.index({
  name: "text",
  address: "text",
  description: "text",
  departments: "text",
});

hospitalSchema.pre("save", function () {
  if (this.isModified("name") || !this.slug) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }
});

module.exports = mongoose.model("Hospital", hospitalSchema);
