const Favorite = require("../models/Favorite");
const Hospital = require("../models/Hospital");
const User = require("../models/User");

exports.listFavorites = async (req, res, next) => {
  try {
    const favorites = await Favorite.find({ user: req.user._id })
      .populate("hospital", "name slug address images location rating reviewCount type")
      .sort("-createdAt");
    res.json({ success: true, count: favorites.length, favorites });
  } catch (err) {
    next(err);
  }
};

exports.toggleFavorite = async (req, res, next) => {
  try {
    const { hospitalId } = req.params;
    const hospital = await Hospital.findById(hospitalId);
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }

    const existing = await Favorite.findOne({
      user: req.user._id,
      hospital: hospital._id,
    });

    if (existing) {
      await existing.deleteOne();
      await User.findByIdAndUpdate(req.user._id, {
        $pull: { favorites: hospital._id },
      });
      return res.json({ success: true, favorited: false, message: "Removed from favorites" });
    }

    await Favorite.create({ user: req.user._id, hospital: hospital._id });
    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { favorites: hospital._id },
    });
    res.json({ success: true, favorited: true, message: "Added to favorites" });
  } catch (err) {
    next(err);
  }
};
