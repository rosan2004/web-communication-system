import mongoose from "mongoose";

const CallLogSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true },
    visitorName: { type: String, default: "Unknown" },
    type: { type: String, enum: ["audio", "video"], default: "audio" },
    status: { type: String, enum: ["missed", "accepted", "rejected", "ended"], default: "missed" },
    startedAt: { type: Date },
    endedAt: { type: Date },
    durationSeconds: { type: Number, default: 0 }
  },
  { timestamps: true }
);

export default mongoose.model("CallLog", CallLogSchema);
