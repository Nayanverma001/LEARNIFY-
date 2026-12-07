import mongoose from "mongoose";

const dailyQuotaSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  count: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export default mongoose.models.DailyQuota || mongoose.model("DailyQuota", dailyQuotaSchema);
