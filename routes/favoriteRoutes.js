const express = require("express");
const router = express.Router();
const {
  listFavorites,
  toggleFavorite,
} = require("../controllers/favoriteController");
const { protect } = require("../middleware/authMiddleware");

router.get("/", protect, listFavorites);
router.post("/:hospitalId", protect, toggleFavorite);

module.exports = router;
