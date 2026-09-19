const Review = require("../models/Review");
const Hospital = require("../models/Hospital");
const { recalculateRating } = require("./hospitalController");

exports.listByHospital = async (req, res, next) => {
  try {
    const reviews = await Review.find({
      hospital: req.params.hospitalId,
      status: "approved",
    })
      .populate("user", "name avatar")
      .sort("-createdAt");
    res.json({ success: true, count: reviews.length, reviews });
  } catch (err) {
    next(err);
  }
};

exports.createReview = async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    const hospital = await Hospital.findById(req.params.hospitalId);
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }

    const existing = await Review.findOne({
      hospital: hospital._id,
      user: req.user._id,
    });
    if (existing) {
      return res
        .status(400)
        .json({ success: false, message: "You already reviewed this hospital" });
    }

    const review = await Review.create({
      hospital: hospital._id,
      user: req.user._id,
      rating,
      comment,
      status: "pending",
    });

    res.status(201).json({
      success: true,
      message: "Review submitted. Awaiting moderation.",
      review,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateOwnReview = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }
    if (review.user.toString() !== req.user._id.toString() && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not your review" });
    }
    const { rating, comment } = req.body;
    if (rating) review.rating = rating;
    if (comment) review.comment = comment;
    review.status = "pending";
    await review.save();
    await recalculateRating(review.hospital);
    res.json({ success: true, review });
  } catch (err) {
    next(err);
  }
};

exports.deleteOwnReview = async (req, res, next) => {
  try {
    const review = await Review.findById(req.params.id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found" });
    }
    if (review.user.toString() !== req.user._id.toString() && req.user.role !== "admin") {
      return res.status(403).json({ success: false, message: "Not your review" });
    }
    const hospitalId = review.hospital;
    await review.deleteOne();
    await recalculateRating(hospitalId);
    res.json({ success: true, message: "Review deleted" });
  } catch (err) {
    next(err);
  }
};

exports.listMyReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({ user: req.user._id })
      .populate("hospital", "name slug images address")
      .sort("-createdAt");
    res.json({ success: true, count: reviews.length, reviews });
  } catch (err) {
    next(err);
  }
};
