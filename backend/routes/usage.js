const express = require("express");
const router = express.Router();
const UsageEvent = require("../models/UsageEvent");
const { required, optional } = require("../middleware/jwtAuth");

// POST /api/usage/batch
// Accepts: { userId?: string, events: [ { domain, url, start, end, durationMs } ] }
router.post("/batch", optional, async (req, res) => {
  const { userId: clientUserId, events } = req.body;
  const userId = req.user ? String(req.user._id || req.user.id) : (clientUserId || null);

  if (!events || !Array.isArray(events)) return res.status(400).json({ error: "no events" });

  const docs = events.map(ev => ({
    userId,
    domain: ev.domain || null,
    url: ev.url || null,
    start: ev.start ? new Date(ev.start) : new Date(),
    end: ev.end ? new Date(ev.end) : new Date(),
    durationMs: ev.durationMs || 0
  }));

  try {
    await UsageEvent.insertMany(docs);
    res.json({ ok: true, count: docs.length });
  } catch (err) {
    console.error("DB insert error:", err);
    res.status(500).json({ error: "db error" });
  }
});

// GET /api/usage/summary/weekly?userId=...
// Returns aggregated last 7 days by domain.
// Note: optional auth — if called without token, provide ?userId=<clientId>
router.get("/summary/weekly", optional, async (req, res) => {
  const clientUserId = req.query.userId;
  const userId = req.user ? String(req.user._id || req.user.id) : (clientUserId || null);

  if (!userId) return res.status(400).json({ error: "userId required (or use Authorization header)" });

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  try {
    const agg = await UsageEvent.aggregate([
      { $match: { userId: userId, start: { $gte: since } } },
      {
        $group: {
          _id: "$domain",
          totalMs: { $sum: "$durationMs" },
          count: { $sum: 1 }
        }
      },
      { $sort: { totalMs: -1 } },
      { $limit: 100 }
    ]);

    const totalMs = agg.reduce((s, a) => s + (a.totalMs || 0), 0);
    res.json({ byDomain: agg, totalMs });
  } catch (err) {
    console.error("Summary error:", err);
    res.status(500).json({ error: "aggregation error" });
  }
});

module.exports = router;
