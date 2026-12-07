import mongoose from "mongoose";

const aiCacheSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  provider: { type: String, default: "unknown" },
  response: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export default mongoose.models.AICache || mongoose.model("AICache", aiCacheSchema);
