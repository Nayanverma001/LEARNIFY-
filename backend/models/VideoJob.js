import mongoose from "mongoose";

const videoJobSchema = new mongoose.Schema(
  {
    jobId: { type: String, required: true, unique: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, default: "queued" },
  },
  { timestamps: true }
);

// Auto-expire job ownership records after 48 hours
videoJobSchema.index({ createdAt: 1 }, { expireAfterSeconds: 48 * 3600 });

export default mongoose.models.VideoJob || mongoose.model("VideoJob", videoJobSchema);
