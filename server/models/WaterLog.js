import mongoose from "mongoose";

// One row per user per day: millilitres of water drunk that day
const waterLogSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    date: { type: String, required: true }, // YYYY-MM-DD in the user's local time
    ml: { type: Number, required: true, min: 0 },
  },
  { timestamps: true }
);

waterLogSchema.index({ user: 1, date: 1 }, { unique: true });

export default mongoose.model("WaterLog", waterLogSchema);
