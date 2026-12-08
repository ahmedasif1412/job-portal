import resumes from "../model/resume.model.js";
import applications from "../model/application.model.js";
import { scoreApplication } from "./job.controller.js";

export const saveResume = async (req, res) => {
  try {
    if (req.role !== "seeker") {
      return res
        .status(403)
        .json({ message: "Only job seekers can upload a resume" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Please choose a PDF file" });
    }

    if (req.file.mimetype !== "application/pdf") {
      return res.status(400).json({ message: "Only PDF files are allowed" });
    }

    const aiUrl = process.env.AI_SERVICE_URL;
    const aiKey = process.env.AI_SERVICE_KEY;

    let extractData;
    let embedData;

    try {
      // Step 1: send the PDF to Python to get the text
      // (do not set Content-Type here, fetch sets it for form data)
      const formData = new FormData();
      formData.append(
        "file",
        new Blob([req.file.buffer], { type: "application/pdf" }),
        req.file.originalname,
      );

      const extractResponse = await fetch(`${aiUrl}/extract-resume`, {
        method: "POST",
        headers: { "x-internal-key": aiKey },
        body: formData,
        signal: AbortSignal.timeout(120000),
      });

      extractData = await extractResponse.json();

      if (!extractResponse.ok) {
        const status =
          extractResponse.status === 401 ? 500 : extractResponse.status;
        return res
          .status(status)
          .json({ message: extractData.detail || "Could not read the resume" });
      }

      // Step 2: get the embedding of the text
      const embedResponse = await fetch(`${aiUrl}/embed`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-key": aiKey,
        },
        body: JSON.stringify({ text: extractData.text, kind: "document" }),
        signal: AbortSignal.timeout(120000),
      });

      embedData = await embedResponse.json();

      if (!embedResponse.ok) {
        const status =
          embedResponse.status === 401 ? 500 : embedResponse.status;
        return res.status(status).json({
          message: embedData.detail || "Could not analyze the resume",
        });
      }
    } catch (error) {
      console.log("Resume AI call failed:", error.message);
      return res.status(502).json({
        message: "The AI service did not answer. Please try again in a minute",
      });
    }

    // Step 3: save (one resume per user, a new upload replaces the old one)
    const resume = await resumes.findOneAndUpdate(
      { user: req.userId },
      {
        user: req.userId,
        fileName: req.file.originalname,
        pages: extractData.pages,
        text: extractData.text,
        embedding: embedData.embedding,
        embeddingModel: embedData.model,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );

    res.status(201).json({
      fileName: resume.fileName,
      pages: resume.pages,
      updatedAt: resume.updatedAt,
    });
    // re-score this seeker's earlier applications with the new resume (background)
    try {
      const myApplications = await applications.find({ user: req.userId });
      for (const application of myApplications) {
        await applications.findByIdAndUpdate(application._id, {
          matchStatus: "pending",
        });
        await scoreApplication(application._id);
      }
    } catch (error) {
      console.log("Re-scoring failed:", error.message);
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMyResume = async (req, res) => {
  try {
    // text and embedding are not included because of select: false
    const resume = await resumes.findOne({ user: req.userId });
    res.json(resume);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteResume = async (req, res) => {
  try {
    await resumes.findOneAndDelete({ user: req.userId });
    res.json({ message: "Resume deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
