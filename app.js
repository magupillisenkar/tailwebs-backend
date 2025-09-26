const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const authRoutes = require("./routes/auth");
const assignmentRoutes = require("./routes/assignments");
require("dotenv").config();


const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/auth", authRoutes);
app.use("/api/assignments", assignmentRoutes);

mongoose.connect(process.env.MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log("MongoDB connected");
}).catch(err => {
  console.error("MongoDB connection error:", err);
});

app.get("/", (req, res) => {
  res.send(`<center><h1>Assignment Portal Backend is running</h1></center>`);
});

app.listen(process.env.PORT_NUM, () => {
  console.log(`Server running on port ${process.env.PORT_NUM}`);
});
