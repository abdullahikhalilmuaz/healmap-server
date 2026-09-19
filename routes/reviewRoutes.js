const express = require("express");
const router = express.Router();
const {
  listByHospital,
  createReview,
  updateOwnReview,
  deleteOwnReview,
  listMyReviews,
} = require("../controllers/reviewController");
const { protect } = require("../middleware/authMiddleware");

router.get("/hospital/:hospitalId", listByHospital);
router.post("/hospital/:hospitalId", protect, createReview);
router.get("/mine", protect, listMyReviews);
router.put("/:id", protect, updateOwnReview);
router.delete("/:id", protect, deleteOwnReview);

module.exports = router;
