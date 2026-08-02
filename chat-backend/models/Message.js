import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema(
  {
    visitorId: { type: String, required: true },
    visitorName: { type: String, default: "Unknown" },

    from: { type: String, enum: ["visitor", "admin"], required: true },

    text: { type: String, required: true },

    // ✅ delivery tracking
    deliveredAt: { type: Date, default: null },
    seenAt: { type: Date, default: null }
  },
  { timestamps: true }
);

export default mongoose.model("Message", MessageSchema);
