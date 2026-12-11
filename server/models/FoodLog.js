import mongoose from "mongoose";

const itemSchema = new mongoose.Schema(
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
  { _id: false }
);

const foodLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD in the user's local time
    name: { type: String, required: true },
    mealType: {
      type: String,
      enum: ["breakfast", "lunch", "dinner", "snack"],
      default: "snack",
    },
    servings: { type: Number, default: 1, min: 0 },
    portionGrams: { type: Number, min: 0 }, // estimated weight of one serving
    confidence: { type: String, enum: ["high", "medium", "low"] }, // AI estimate confidence
    // Nutrition values are per single serving
    calories: { type: Number, default: 0, min: 0 },
    protein: { type: Number, default: 0, min: 0 },
    carbs: { type: Number, default: 0, min: 0 },
    fat: { type: Number, default: 0, min: 0 },
    healthScore: { type: Number, min: 0, max: 10 },
    items: [itemSchema],
    notes: String,
    image: String, // Cloudinary URL of the photo (older entries: small JPEG thumbnail as data URL)
    imagePublicId: String, // Cloudinary id of `image`, to delete it with the entry
    source: { type: String, enum: ["ai-photo", "ai-text", "barcode", "saved", "manual"], default: "manual" },
  },
  { timestamps: true }
);

export default mongoose.model("FoodLog", foodLogSchema);
