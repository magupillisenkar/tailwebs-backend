const express = require("express");
const Assignment = require("../models/Assignment");
const authMiddleware = require("../middleware/auth");
const router = express.Router();

// Create assignment (teacher only)
router.post("/", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "teacher") return res.status(403).json({ error: "Not allowed" });
    const assignment = await Assignment.create({ ...req.body, createdBy: req.user.id });
    res.json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Edit assignment (only if Draft and owner)
router.put("/:id", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "teacher") return res.status(403).json({ error: "Not allowed" });

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ error: "Not found" });

    if (assignment.createdBy.toString() !== req.user.id) return res.status(403).json({ error: "Not owner" });
    if (assignment.status !== "Draft") return res.status(400).json({ error: "Only Draft assignments can be edited" });

    const allowed = ["title", "description", "dueDate"];
    allowed.forEach((k) => { if (req.body[k] !== undefined) assignment[k] = req.body[k]; });

    await assignment.save();
    res.json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete assignment (only if Draft and owner)
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "teacher") return res.status(403).json({ error: "Not allowed" });

    const assignment = await Assignment.findByIdAndDelete(req.params.id);
    if (!assignment) return res.status(404).json({ error: "Not found" });

    // if (assignment.createdBy.toString() !== req.user.id) return res.status(403).json({ error: "Not owner" });
    // if (assignment.status !== "Draft") return res.status(400).json({ error: "Only Draft assignments can be deleted" });

    res.json({ message: "Assignment deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Publish assignment (Draft -> Published) (teacher & owner)
router.post("/:id/publish", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "teacher") return res.status(403).json({ error: "Not allowed" });

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ error: "Not found" });

    if (assignment.createdBy.toString() !== req.user.id) return res.status(403).json({ error: "Not owner" });
    if (assignment.status !== "Draft") return res.status(400).json({ error: "Only Draft can be published" });

    assignment.status = "Published";
    await assignment.save();
    res.json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Manually Complete assignment (teacher & owner) -> sets to Completed (locked)
router.post("/:id/complete", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "teacher") return res.status(403).json({ error: "Not allowed" });

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ error: "Not found" });

    if (assignment.createdBy.toString() !== req.user.id) return res.status(403).json({ error: "Not owner" });

    assignment.status = "Completed";
    await assignment.save();
    res.json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get assignments:Teacher and Student view
router.get("/", authMiddleware, async (req, res) => {
  try {
    let assignments;
    if (req.user.role === "teacher") {
      assignments = await Assignment.find({ createdBy: req.user.id });
    } else {
      assignments = await Assignment.find({ status: "Published" });
    }
    res.json(assignments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/submit", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "student") return res.status(403).json({ error: "Not allowed" });

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ error: "Not found" });

    if (assignment.status !== "Published") return res.status(400).json({ error: "Assignment not open for submissions" });

    const already = assignment.submissions.find(s => s.studentId.toString() === req.user.id);
    if (already) return res.status(400).json({ error: "You have already submitted for this assignment" });

    assignment.submissions.push({
      studentId: req.user.id,
      answer: req.body.answer
    });

    await assignment.save();
    const newSub = assignment.submissions[assignment.submissions.length - 1];
    res.json({ message: "Submitted", submission: newSub });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/:id/submissions", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "teacher") return res.status(403).json({ error: "Not allowed" });

    const assignment = await Assignment.findById(req.params.id).populate("submissions.studentId", "name email");
    if (!assignment) return res.status(404).json({ error: "Not found" });

    if (assignment.createdBy.toString() !== req.user.id) return res.status(403).json({ error: "Not owner" });

    const subs = assignment.submissions.map(s => ({
      id: s._id,
      studentId: s.studentId?._id,
      studentName: s.studentId ? s.studentId.name : "Unknown",
      studentEmail: s.studentId ? s.studentId.email : undefined,
      answer: s.answer,
      submittedAt: s.submittedAt,
      reviewed: s.reviewed
    }));

    res.json({ assignmentId: assignment._id, status: assignment.status, submissions: subs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/:id/submissions/:subId/review", authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== "teacher") return res.status(403).json({ error: "Not allowed" });

    const assignment = await Assignment.findById(req.params.id);
    if (!assignment) return res.status(404).json({ error: "Not found" });

    if (assignment.createdBy.toString() !== req.user.id) return res.status(403).json({ error: "Not owner" });

    const submission = assignment.submissions.id(req.params.subId);
    if (!submission) return res.status(404).json({ error: "Submission not found" });

    submission.reviewed = true;
    await assignment.save();

    const allReviewed = assignment.submissions.length > 0 && assignment.submissions.every(s => s.reviewed === true);
    if (allReviewed && assignment.status !== "Completed") {
      assignment.status = "Completed";
      await assignment.save();
    }

    res.json({ message: "Marked reviewed", submission, assignmentStatus: assignment.status });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
