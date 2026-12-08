import { Router } from "express";
import WaterLog from "../models/WaterLog.js";
import { requireAuth } from "../middleware/auth.js";
import { wrap } from "../utils/wrap.js";

const router = Router();
router.use(requireAuth);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const MAX_WATER_ML = 10_000; // a day's total above this is a mistake
const MAX_STEP_ML = 2_000; // one tap adds or removes at most this much

// GET /api/water?from=YYYY-MM-DD&to=YYYY-MM-DD -> { days: { "YYYY-MM-DD": ml } }
router.get(
  "/",
  wrap(async (req, res) => {
    const { from, to } = req.query;
    if (!DATE_RE.test(from || "") || !DATE_RE.test(to || ""))
      return res.status(400).json({ message: "from and to are required" });
    const rows = await WaterLog.find({ user: req.userId, date: { $gte: from, $lte: to } }, "date ml").lean();
    res.json({ days: Object.fromEntries(rows.map((r) => [r.date, r.ml])) });
  })
);

// POST /api/water/:date { add: 250 } -> { date, ml }. `add` may be negative (undo a glass).
// Adds on the server, so quick taps from two devices don't overwrite each other.
router.post(
  "/:date",
  wrap(async (req, res) => {
    const { date } = req.params;
    if (!DATE_RE.test(date)) return res.status(400).json({ message: "date must be YYYY-MM-DD" });
    const add = Number(req.body?.add);
    if (!Number.isFinite(add) || add === 0 || Math.abs(add) > MAX_STEP_ML)
      return res.status(400).json({ message: `add must be a non-zero amount up to ${MAX_STEP_ML} ml` });
    const row = await WaterLog.findOneAndUpdate(
      { user: req.userId, date },
      [{ $set: { ml: { $min: [MAX_WATER_ML, { $max: [0, { $add: [{ $ifNull: ["$ml", 0] }, Math.round(add)] }] }] } } }],
      // updatePipeline: Mongoose 9 refuses array (pipeline) updates without it
      { upsert: true, returnDocument: "after", updatePipeline: true }
    );
    res.json({ date, ml: row.ml });
  })
);

export default router;
