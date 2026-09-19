const express = require("express");
const router = express.Router();
const { uploadImage, deleteImage } = require("../controllers/uploadController");
const upload = require("../middleware/uploadMiddleware");
const { protect, authorize } = require("../middleware/authMiddleware");

router.post(
  "/image",
  protect,
  authorize("admin"),
  upload.single("image"),
  uploadImage
);
router.delete("/image", protect, authorize("admin"), deleteImage);

module.exports = router;
