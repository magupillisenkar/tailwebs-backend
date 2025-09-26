const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: {type: String, required: true},
  email: { type: String, unique: true },
  password:{ type: String, unique: true },
  role: { type: String, enum: ["teacher", "student"], required: true }
});

module.exports = mongoose.model("User", userSchema);