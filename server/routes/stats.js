import { Router } from "express";
import mongoose from "mongoose";
import FoodLog from "../models/FoodLog.js";
import StepLog from "../models/StepLog.js";
import User from "../models/User.js";
import WaterLog from "../models/WaterLog.js";
import { requireAuth } from "../middleware/auth.js";
import { wrap } from "../utils/wrap.js";

const router = Router();
router.use(requireAuth);

// Badges shown on the Progress screen of both apps. Each unlocks when `stat` reaches `target`.
const BADGES = [
  { id: "first-meal", emoji: "🍽️", title: "First bite", desc: "Log your first meal", stat: "meals", target: 1 },
  { id: "first-scan", emoji: "📸", title: "First scan", desc: "Log a meal from a photo", stat: "photoScans", target: 1 },
  { id: "streak-3", emoji: "🔥", title: "On fire", desc: "Log food 3 days in a row", stat: "bestStreak", target: 3 },
  { id: "streak-7", emoji: "⚡", title: "7-day streak", desc: "Log food 7 days in a row", stat: "bestStreak", target: 7 },
  { id: "streak-30", emoji: "🏆", title: "30-day streak", desc: "Log food 30 days in a row", stat: "bestStreak", target: 30 },
  { id: "streak-100", emoji: "👑", title: "100-day streak", desc: "Log food 100 days in a row", stat: "bestStreak", target: 100 },
  { id: "protein-pro", emoji: "💪", title: "Protein pro", desc: "Hit your protein goal on 5 days", stat: "proteinDays", target: 5 },
  { id: "on-target", emoji: "🎯", title: "Bullseye", desc: "End 7 days within 10% of your calorie goal", stat: "onTargetDays", target: 7 },
  { id: "10k-steps", emoji: "👟", title: "10K club", desc: "Walk 10,000 steps in one day", stat: "maxSteps", target: 10_000 },
  { id: "hydrated", emoji: "💧", title: "Hydration hero", desc: "Reach your water goal on 7 days", stat: "waterDays", target: 7 },
  { id: "weigh-in", emoji: "⚖️", title: "Check-in", desc: "Log your weight 5 times", stat: "weighIns", target: 5 },
  { id: "meals-50", emoji: "📒", title: "Food diary", desc: "Log 50 meals", stat: "meals", target: 50 },
];

const nextDay = (d) => new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

// Longest run of consecutive dates in a sorted list of YYYY-MM-DD strings
function longestRun(dates) {
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of dates) {
    run = prev && nextDay(prev) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

// GET /api/stats/achievements -> { badges: [{ id, emoji, title, desc, value, target, unlocked }], unlocked, total }
router.get(
  "/achievements",
  wrap(async (req, res) => {
    const userId = new mongoose.Types.ObjectId(req.userId);
    const user = await User.findById(userId, "goals weights").lean();
    if (!user) return res.status(404).json({ message: "User not found" });
    const goals = { calories: 2000, protein: 120, steps: 10_000, water: 2500, ...user.goals };

    const [meals, photoScans, days, maxStepRow, waterDays] = await Promise.all([
      FoodLog.countDocuments({ user: userId }),
      FoodLog.countDocuments({ user: userId, source: "ai-photo" }),
      // Each day's totals, servings included
      FoodLog.aggregate([
        { $match: { user: userId } },
        { $set: { s: { $ifNull: ["$servings", 1] } } },
        {
          $group: {
            _id: "$date",
            calories: { $sum: { $multiply: [{ $ifNull: ["$calories", 0] }, "$s"] } },
            protein: { $sum: { $multiply: [{ $ifNull: ["$protein", 0] }, "$s"] } },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      StepLog.findOne({ user: userId }, "steps").sort({ steps: -1 }).lean(),
      WaterLog.countDocuments({ user: userId, ml: { $gte: goals.water } }),
    ]);

    const logged = days.filter((d) => d.calories > 0);
    const stats = {
      meals,
      photoScans,
      bestStreak: longestRun(logged.map((d) => d._id)),
      proteinDays: goals.protein > 0 ? days.filter((d) => d.protein >= goals.protein).length : 0,
      onTargetDays: logged.filter((d) => Math.abs(d.calories - goals.calories) <= goals.calories * 0.1).length,
      maxSteps: maxStepRow?.steps ?? 0,
      waterDays,
      weighIns: user.weights?.length ?? 0,
    };

    const badges = BADGES.map(({ stat, ...b }) => {
      const value = stats[stat];
      return { ...b, value: Math.min(value, b.target), target: b.target, unlocked: value >= b.target };
    });
    res.json({ badges, unlocked: badges.filter((b) => b.unlocked).length, total: badges.length });
  })
);

export default router;
