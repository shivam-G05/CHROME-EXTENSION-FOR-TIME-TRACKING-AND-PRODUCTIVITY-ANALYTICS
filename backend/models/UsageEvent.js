const mongoose = require("mongoose");

const usageSchema = new mongoose.Schema({
  // storing userId as string for simplicity (could be ObjectId)
  userId: { type: String, default: null },
  domain: String,
  url: String,
  start: Date,
  end: Date,
  durationMs: Number,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("UsageEvent", usageSchema);
