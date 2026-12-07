import mongoose from "mongoose";

const videoScriptSchema = new mongoose.Schema(
  {
    documentId: { type: mongoose.Schema.Types.ObjectId, ref: "Document", required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    language: { type: String, default: "Hinglish" },
    level: { type: String, default: "College" },
    version: { type: Number, default: 1 },
    title: { type: String, required: true },
    scenes: { type: Array, default: [] },
    source: { type: String, enum: ["ai", "offline"], default: "ai" },
  },
  { timestamps: true }
);

videoScriptSchema.index({ documentId: 1, language: 1, level: 1, version: 1 }, { unique: true });

export default mongoose.models.VideoScript || mongoose.model("VideoScript", videoScriptSchema);
