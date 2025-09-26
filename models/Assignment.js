const mongoose = require("mongoose");

const submissionSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    answer: {type: String, required: true},
    submittedAt: { type: Date, default: Date.now },
    reviewed: { type: Boolean, default: false }
  },
  { _id: true }
);

const assignmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: {type: String},
  dueDate: Date,
  status: { type: String, enum: ["Draft", "Published", "Completed"], default: "Draft" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  submissions: [submissionSchema],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

assignmentSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model("Assignment", assignmentSchema);
