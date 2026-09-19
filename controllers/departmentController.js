const Department = require("../models/Department");
const Hospital = require("../models/Hospital");

exports.listByHospital = async (req, res, next) => {
  try {
    const hospital = await Hospital.findById(req.params.hospitalId);
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }
    const departments = await Department.find({ hospital: hospital._id }).sort("name");
    res.json({ success: true, count: departments.length, departments });
  } catch (err) {
    next(err);
  }
};

exports.createDepartment = async (req, res, next) => {
  try {
    const { hospitalId } = req.params;
    const hospital = await Hospital.findById(hospitalId);
    if (!hospital) {
      return res.status(404).json({ success: false, message: "Hospital not found" });
    }
    const department = await Department.create({
      ...req.body,
      hospital: hospital._id,
    });
    if (!hospital.departments.includes(department.name)) {
      hospital.departments.push(department.name);
      await hospital.save();
    }
    res.status(201).json({ success: true, department });
  } catch (err) {
    next(err);
  }
};

exports.updateDepartment = async (req, res, next) => {
  try {
    const department = await Department.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!department) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }
    res.json({ success: true, department });
  } catch (err) {
    next(err);
  }
};

exports.deleteDepartment = async (req, res, next) => {
  try {
    const department = await Department.findByIdAndDelete(req.params.id);
    if (!department) {
      return res.status(404).json({ success: false, message: "Department not found" });
    }
    await Hospital.findByIdAndUpdate(department.hospital, {
      $pull: { departments: department.name },
    });
    res.json({ success: true, message: "Department removed" });
  } catch (err) {
    next(err);
  }
};
