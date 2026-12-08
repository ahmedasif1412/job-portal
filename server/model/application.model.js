import mongoose from "mongoose";

const applicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: "jobs", required: true },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },
    matchStatus: {
      type: String,
      enum: ["no_resume", "pending", "done", "failed"],
      default: "no_resume",
    },
    score: { type: Number, default: null },
    semanticScore: { type: Number, default: null },
    skillScore: { type: Number, default: null },
    matchedSkills: { type: [String], default: [] },
    missingSkills: { type: [String], default: [] },
  },
  { timestamps: true },
);

export default mongoose.model("applications", applicationSchema);
