import mongoose from "mongoose";

const savedMealSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    mealType: { type: String, enum: ["breakfast", "lunch", "dinner", "snack"], default: "snack" },
    servings: { type: Number, default: 1, min: 0 },
    portionGrams: { type: Number, min: 0 },
    calories: { type: Number, default: 0, min: 0 },
    protein: { type: Number, default: 0, min: 0 },
    carbs: { type: Number, default: 0, min: 0 },
    fat: { type: Number, default: 0, min: 0 },
    confidence: { type: String, enum: ["high", "medium", "low"] },
    healthScore: { type: Number, min: 0, max: 10 },
    notes: String,
    items: [
      {
        name: String,
        portion: String,
        portionGrams: { type: Number, min: 0 },
        calories: { type: Number, min: 0 },
        protein: { type: Number, min: 0 },
        carbs: { type: Number, min: 0 },
        fat: { type: Number, min: 0 },
        confidence: { type: String, enum: ["high", "medium", "low"] },
      },
    ],
  },
  { timestamps: true }
);

savedMealSchema.index({ user: 1, updatedAt: -1 });

export default mongoose.model("SavedMeal", savedMealSchema);
