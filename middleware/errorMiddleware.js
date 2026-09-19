const errorHandler = (err, req, res, next) => {
  console.error("❌", err.message);

  let status = err.status || 500;
  let message = err.message || "Server Error";

  if (err.name === "CastError") {
    status = 400;
    message = "Invalid ID format";
  }
  if (err.code === 11000) {
    status = 400;
    const field = Object.keys(err.keyValue || {})[0] || "field";
    message = `Duplicate value for ${field}`;
  }
  if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(", ");
  }

  res.status(status).json({ success: false, message });
};

module.exports = errorHandler;
