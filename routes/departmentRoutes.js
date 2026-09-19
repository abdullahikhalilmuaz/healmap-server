const express = require("express");
const router = express.Router();
const {
  listByHospital,
  createDepartment,
  updateDepartment,
  deleteDepartment,
} = require("../controllers/departmentController");
const { protect, authorize } = require("../middleware/authMiddleware");

router.get("/hospital/:hospitalId", listByHospital);
router.post("/hospital/:hospitalId", protect, authorize("admin"), createDepartment);
router.put("/:id", protect, authorize("admin"), updateDepartment);
router.delete("/:id", protect, authorize("admin"), deleteDepartment);

module.exports = router;
