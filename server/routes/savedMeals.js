import { Router } from "express";
import FoodLog from "../models/FoodLog.js";
import SavedMeal from "../models/SavedMeal.js";
import { requireAuth } from "../middleware/auth.js";
import { wrap } from "../utils/wrap.js";

const router = Router();
router.use(requireAuth);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FIELDS = [
  "name",
  "mealType",
  "servings",
  "portionGrams",
  "calories",
  "protein",
  "carbs",
  "fat",
  "confidence",
  "healthScore",
  "notes",
  "items",
];

function pickMeal(body) {
  const meal = {};
  for (const key of FIELDS) if (body[key] !== undefined) meal[key] = body[key];
  if (typeof meal.name === "string") meal.name = meal.name.trim();
  return meal;
}

router.get(
  "/",
  wrap(async (req, res) => {
    const meals = await SavedMeal.find({ user: req.userId }).sort({ updatedAt: -1 });
    res.json({ meals });
  })
);

router.post(
  "/",
  wrap(async (req, res) => {
    const meal = pickMeal(req.body || {});
    if (!meal.name) return res.status(400).json({ message: "Meal name is required" });
    const saved = await SavedMeal.create({ ...meal, user: req.userId });
    res.status(201).json(saved);
  })
);

router.post(
  "/:id/log",
  wrap(async (req, res) => {
    const { date } = req.body || {};
    if (!DATE_RE.test(date || "") || Number.isNaN(Date.parse(`${date}T00:00:00Z`)))
      return res.status(400).json({ message: "A valid date is required" });
    const meal = await SavedMeal.findOne({ _id: req.params.id, user: req.userId }).lean();
    if (!meal) return res.status(404).json({ message: "Saved meal not found" });
    const entry = await FoodLog.create({
      user: req.userId,
      date,
      name: meal.name,
      mealType: meal.mealType,
      servings: meal.servings,
      portionGrams: meal.portionGrams,
      calories: meal.calories,
      protein: meal.protein,
      carbs: meal.carbs,
      fat: meal.fat,
      confidence: meal.confidence,
      healthScore: meal.healthScore,
      notes: meal.notes,
      items: meal.items,
      source: "saved",
    });
    res.status(201).json(entry);
  })
);

router.delete(
  "/:id",
  wrap(async (req, res) => {
    const meal = await SavedMeal.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!meal) return res.status(404).json({ message: "Saved meal not found" });
    res.json({ ok: true });
  })
);

export default router;
