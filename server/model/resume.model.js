import mongoose from "mongoose";

const resumeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
      required: true,
      unique: true,
    },
    fileName: { type: String, trim: true },
    pages: { type: Number },
    text: { type: String, select: false },
    embedding: { type: [Number], select: false },
    embeddingModel: { type: String, default: "" },
  },
  { timestamps: true },
);

export default mongoose.model("resumes", resumeSchema);
