const User = require("../models/User");
const Hospital = require("../models/Hospital");
const Review = require("../models/Review");
const EmergencyRequest = require("../models/EmergencyRequest");
const { recalculateRating } = require("./hospitalController");

exports.getStats = async (req, res, next) => {
  try {
    const [
      totalUsers,
      totalHospitals,
      verifiedHospitals,
      totalReviews,
      pendingReviews,
      totalEmergency,
    ] = await Promise.all([
      User.countDocuments({ role: "user" }),
      Hospital.countDocuments(),
      Hospital.countDocuments({ verified: true }),
      Review.countDocuments(),
      Review.countDocuments({ status: "pending" }),
      EmergencyRequest.countDocuments(),
    ]);

    // Monthly growth for last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const monthlyUsers = await User.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const monthlyHospitals = await Hospital.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    const monthlyReviews = await Review.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m", date: "$createdAt" } },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    res.json({
      success: true,
      stats: {
        totalUsers,
        totalHospitals,
        verifiedHospitals,
        totalReviews,
        pendingReviews,
        totalEmergency,
      },
      charts: {
        monthlyUsers,
        monthlyHospitals,
        monthlyReviews,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ---------- USERS ----------
exports.listUsers = async (req, res, next) => {
  try {
    const users = await User.find().sort("-createdAt");
    res.json({ success: true, count: users.length, users });
  } catch (err) {
    next(err);
  }
};

exports.blockUser = async (req, res, next) => {
  try {
    const { blocked } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isBlocked: Boolean(blocked) },
      { new: true }
    );
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    res.json({ success: true, message: "User deleted" });
  } catch (err) {
    next(err);
  }
};

// ---------- REVIEW MODERATION ----------
exports.listAllReviews = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status) filter.status = status;

    const reviews = await Review.find(filter)
      .populate("user", "name email")
      .populate("hospital", "name slug")
      .sort("-createdAt");

    res.json({ success: true, count: reviews.length, reviews });
  } catch (err) {
    next(err);
  }
};

exports.moderateReview = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!["approved", "rejected", "pending"].includes(status)) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid status" });
    }

    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { status, moderatedBy: req.user._id, moderatedAt: new Date() },
      { new: true }
    );

    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }

    await recalculateRating(review.hospital);
    res.json({ success: true, review });
  } catch (err) {
    next(err);
  }
};

exports.deleteReview = async (req, res, next) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }
    await recalculateRating(review.hospital);
    res.json({ success: true, message: "Review deleted" });
  } catch (err) {
    next(err);
  }
};

// ---------- EMERGENCY LOG ----------
exports.listAllEmergency = async (req, res, next) => {
  try {
    const requests = await EmergencyRequest.find()
      .populate("user", "name email")
      .populate("nearestHospital", "name address")
      .sort("-createdAt")
      .limit(200);
    res.json({ success: true, count: requests.length, requests });
  } catch (err) {
    next(err);
  }
};

// ---------- REPORTS ----------
exports.getTopHospitals = async (req, res, next) => {
  try {
    const top = await Hospital.find()
      .sort("-rating -reviewCount")
      .limit(10)
      .select("name slug rating reviewCount images address type verified");
    res.json({ success: true, hospitals: top });
  } catch (err) {
    next(err);
  }
};
