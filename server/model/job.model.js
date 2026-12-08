import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    location: { type: String, trim: true },
    description: { type: String, trim: true },
    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: true,
    },

    // AI fields, filled in after the job is created
    skills: { type: [String], default: [] },
    experienceLevel: {
      type: String,
      enum: ["entry", "mid", "senior", "unknown"],
      default: "unknown",
    },
    minYearsExperience: { type: Number, default: 0 },
    jobType: {
      type: String,
      enum: ["full-time", "part-time", "contract", "internship", "unknown"],
      default: "unknown",
    },
    workMode: {
      type: String,
      enum: ["onsite", "hybrid", "remote", "unknown"],
      default: "unknown",
    },
    aiSummary: { type: String, default: "" },
    enrichmentStatus: {
      type: String,
      enum: ["none", "pending", "done", "failed"],
      default: "none",
    },
    // select: false keeps the long number list out of normal API responses
    embedding: { type: [Number], select: false },
    embeddingModel: { type: String, default: "" },
  },
  { timestamps: true },
);

export default mongoose.model("jobs", jobSchema);
