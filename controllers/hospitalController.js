const Hospital = require("../models/Hospital");
const Department = require("../models/Department");
const Review = require("../models/Review");
const Favorite = require("../models/Favorite");
const { haversineKm, estimateEtaMinutes } = require("../utils/haversine");

exports.listHospitals = async (req, res, next) => {
  try {
    const {
      q,
      type,
      city,
      state,
      department,
      verified,
      sort = "-createdAt",
      page = 1,
      limit = 50,
    } = req.query;

    const filter = {};
    if (q) filter.$text = { $search: q };
    if (type) filter.type = type;
    if (city) filter.city = new RegExp(city, "i");
    if (state) filter.state = new RegExp(state, "i");
    if (department) filter.departments = new RegExp(department, "i");
    if (verified === "true") filter.verified = true;

    const skip = (Number(page) - 1) * Number(limit);
    const total = await Hospital.countDocuments(filter);
    const hospitals = await Hospital.find(filter)
      .sort(sort)
      .skip(skip)
      .limit(Number(limit));

    res.json({
      success: true,
      count: hospitals.length,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      hospitals,
    });
  } catch (err) {
    next(err);
  }
};

exports.nearbyHospitals = async (req, res, next) => {
  try {
    const { lat, lng, radius = 10000, type, limit = 20, emergency } = req.query;
    if (!lat || !lng) {
      return res
        .status(400)
        .json({ success: false, message: "lat and lng are required" });
    }

    const filter = {
      location: {
        $near: {
          $geometry: {
            type: "Point",
            coordinates: [Number(lng), Number(lat)],
          },
          $maxDistance: Number(radius),
        },
      },
    };
    if (type) filter.type = type;
    if (emergency === "true") filter.hasEmergency = true;

    const hospitals = await Hospital.find(filter).limit(Number(limit));

    const withDistance = hospitals.map((h) => {
      const [hLng, hLat] = h.location.coordinates;
      const distanceKm = haversineKm(
        Number(lat),
        Number(lng),
        hLat,
        hLng
      );
      return {
        ...h.toObject(),
        distanceKm: Number(distanceKm.toFixed(2)),
        etaMinutes: estimateEtaMinutes(distanceKm),
      };
    });

    res.json({ success: true, count: withDistance.length, hospitals: withDistance });
  } catch (err) {
    next(err);
  }
};

exports.getHospitalBySlug = async (req, res, next) => {
  try {
    const hospital = await Hospital.findOne({ slug: req.params.slug });
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }
    const departments = await Department.find({ hospital: hospital._id });
    const reviews = await Review.find({
      hospital: hospital._id,
      status: "approved",
    })
      .populate("user", "name avatar")
      .sort("-createdAt")
      .limit(20);

    res.json({ success: true, hospital, departments, reviews });
  } catch (err) {
    next(err);
  }
};

exports.getHospitalById = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.id);
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }
    res.json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

exports.createHospital = async (req, res, next) => {
  try {
    const body = { ...req.body };
    const { lat, lng } = body;
    if (!lat || !lng) {
      return res
        .status(400)
        .json({ success: false, message: "lat and lng are required" });
    }
    body.location = {
      type: "Point",
      coordinates: [Number(lng), Number(lat)],
    };
    delete body.lat;
    delete body.lng;
    body.createdBy = req.user._id;

    const hospital = await Hospital.create(body);
    res.status(201).json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

exports.updateHospital = async (req, res, next) => {
  try {
    const body = { ...req.body };
    if (body.lat && body.lng) {
      body.location = {
        type: "Point",
        coordinates: [Number(body.lng), Number(body.lat)],
      };
    }
    delete body.lat;
    delete body.lng;

    const hospital = await Hospital.findByIdAndUpdate(req.params.id, body, {
      new: true,
      runValidators: true,
    });
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }
    res.json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

exports.deleteHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findByIdAndDelete(req.params.id);
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }
    await Department.deleteMany({ hospital: hospital._id });
    await Review.deleteMany({ hospital: hospital._id });
    await Favorite.deleteMany({ hospital: hospital._id });
    res.json({ success: true, message: "Hospital removed" });
  } catch (err) {
    next(err);
  }
};

exports.verifyHospital = async (req, res, next) => {
  try {
    const { verified } = req.body;
    const hospital = await Hospital.findByIdAndUpdate(
      req.params.id,
      { verified: Boolean(verified) },
      { new: true }
    );
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }
    res.json({ success: true, hospital });
  } catch (err) {
    next(err);
  }
};

exports.recalculateRating = async (hospitalId) => {
  const stats = await Review.aggregate([
    { $match: { hospital: hospitalId, status: "approved" } },
    {
      $group: {
        _id: "$hospital",
        avg: { $avg: "$rating" },
        count: { $sum: 1 },
      },
    },
  ]);
  const avg = stats[0]?.avg || 0;
  const count = stats[0]?.count || 0;
  await Hospital.findByIdAndUpdate(hospitalId, {
    rating: Number(avg.toFixed(1)),
    reviewCount: count,
  });
};
