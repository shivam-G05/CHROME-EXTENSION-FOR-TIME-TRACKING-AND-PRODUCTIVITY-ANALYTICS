require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const usageRoutes = require("./routes/usage");

const app = express();
app.use(cors());
app.use(express.json());

// mount routes
app.use("/api/usage", usageRoutes);

// simple health endpoint
app.get("/", (req, res) => res.send("FocusMeter backend running"));

// connect to mongo & start server
const PORT = process.env.PORT || 4000;
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(() => {
    console.log("✅ MongoDB connected");
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error("MongoDB connection error:", err);
  });
