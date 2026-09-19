const EmergencyRequest = require("../models/EmergencyRequest");
const Hospital = require("../models/Hospital");
const { haversineKm, estimateEtaMinutes } = require("../utils/haversine");

exports.findNearest = async (req, res, next) => {
  try {
    const { lat, lng, deviceInfo = "" } = req.body;
    if (!lat || !lng) {
      return res
        .status(400)
        .json({ success: false, message: "lat and lng required" });
    }

    // First try emergency-capable hospitals within 20km
    let hospitals = await Hospital.find({
      hasEmergency: true,
      location: {
        $near: {
          $geometry: { type: "Point", coordinates: [Number(lng), Number(lat)] },
          $maxDistance: 20000,
        },
      },
    }).limit(1);

    // Fallback: any hospital within 50km
    if (!hospitals.length) {
      hospitals = await Hospital.find({
        location: {
          $near: {
            $geometry: { type: "Point", coordinates: [Number(lng), Number(lat)] },
            $maxDistance: 50000,
          },
        },
      }).limit(1);
    }

    if (!hospitals.length) {
      return res
        .status(404)
        .json({ success: false, message: "No hospitals found nearby" });
    }

    const nearest = hospitals[0];
    const [hLng, hLat] = nearest.location.coordinates;
    const distanceKm = haversineKm(Number(lat), Number(lng), hLat, hLng);

    const request = await EmergencyRequest.create({
      user: req.user?._id || null,
      latitude: Number(lat),
      longitude: Number(lng),
      nearestHospital: nearest._id,
      distanceKm: Number(distanceKm.toFixed(2)),
      etaMinutes: estimateEtaMinutes(distanceKm),
      status: "routed",
      deviceInfo,
    });

    res.json({
      success: true,
      request,
      hospital: nearest,
      distanceKm: Number(distanceKm.toFixed(2)),
      etaMinutes: estimateEtaMinutes(distanceKm),
    });
  } catch (err) {
    next(err);
  }
};

exports.listMyRequests = async (req, res, next) => {
  try {
    const requests = await EmergencyRequest.find({ user: req.user._id })
      .populate("nearestHospital", "name address phone emergencyContact location")
      .sort("-createdAt");
    res.json({ success: true, count: requests.length, requests });
  } catch (err) {
    next(err);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const request = await EmergencyRequest.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (!request) {
      return res.status(404).json({ success: false, message: "Request not found" });
    }
    res.json({ success: true, request });
  } catch (err) {
    next(err);
  }
};
