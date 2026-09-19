const express = require("express");
const router = express.Router();
const {
  getStats,
  listUsers,
  blockUser,
  deleteUser,
  listAllReviews,
  moderateReview,
  deleteReview,
  listAllEmergency,
  getTopHospitals,
} = require("../controllers/adminController");
const { protect, authorize } = require("../middleware/authMiddleware");

router.use(protect, authorize("admin"));

router.get("/stats", getStats);
router.get("/top-hospitals", getTopHospitals);

router.get("/users", listUsers);
router.put("/users/:id/block", blockUser);
router.delete("/users/:id", deleteUser);

router.get("/reviews", listAllReviews);
router.put("/reviews/:id", moderateReview);
router.delete("/reviews/:id", deleteReview);

router.get("/emergency", listAllEmergency);

module.exports = router;
