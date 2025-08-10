const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  email: { type: String, unique: true, sparse: true },
  passwordHash: String,
  prefs: {
    localOnly: { type: Boolean, default: false },
    classificationOverrides: { type: Map, of: String } // domain -> category
  }
});

module.exports = mongoose.model("User", userSchema);
