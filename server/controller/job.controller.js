import jobs from "../model/job.model.js";
import applications from "../model/application.model.js";
import resumes from "../model/resume.model.js";

// Runs in the background after a job is created. It must never crash the server.
export const analyzeJob = async (
  jobId,
  title,
  location,
  description,
  needsEmbedding,
) => {
  try {
    const aiUrl = process.env.AI_SERVICE_URL;
    const aiKey = process.env.AI_SERVICE_KEY;

    // Part 1: embedding (used for semantic search later)
    // On a retry we skip this if the job already has an embedding
    if (needsEmbedding) {
      try {
        const embedResponse = await fetch(`${aiUrl}/embed`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-internal-key": aiKey,
          },
          body: JSON.stringify({
            text: `${title}\n${location || ""}\n${description || ""}`,
            kind: "document",
          }),
          signal: AbortSignal.timeout(120000),
        });

        const embedData = await embedResponse.json();

        if (!embedResponse.ok) {
          throw new Error(embedData.detail || "Embedding failed");
        }

        await jobs.findByIdAndUpdate(jobId, {
          embedding: embedData.embedding,
          embeddingModel: embedData.model,
        });
      } catch (error) {
        console.log("Job embedding failed:", error.message);
      }
    }

    // Part 2: structured details (skills, level, job type...)
    if (!description || description.trim().length < 20) {
      await jobs.findByIdAndUpdate(jobId, { enrichmentStatus: "none" });
      return;
    }

    try {
      const enrichResponse = await fetch(`${aiUrl}/enrich-job`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-key": aiKey,
        },
        body: JSON.stringify({ title, description }),
        signal: AbortSignal.timeout(120000),
      });

      const enrichData = await enrichResponse.json();

      if (!enrichResponse.ok) {
        throw new Error(enrichData.detail || "Enrichment failed");
      }

      await jobs.findByIdAndUpdate(jobId, {
        skills: enrichData.skills,
        experienceLevel: enrichData.experienceLevel,
        minYearsExperience: enrichData.minYearsExperience,
        jobType: enrichData.jobType,
        workMode: enrichData.workMode,
        aiSummary: enrichData.summary,
        enrichmentStatus: "done",
      });
    } catch (error) {
      console.log("Job enrichment failed:", error.message);
      await jobs.findByIdAndUpdate(jobId, { enrichmentStatus: "failed" });
    }
  } catch (error) {
    // safety net so the background work can never crash the server
    console.log("analyzeJob error:", error.message);
  }
};

export const createJob = async (req, res) => {
  try {
    if (req.role !== "recruiter") {
      return res.status(403).json({ message: "Only recruiters can post jobs" });
    }

    const { title, company, location, description } = req.body;
    if (!title || !company) {
      return res
        .status(400)
        .json({ message: "Title and company are required" });
    }

    const job = await jobs.create({
      title,
      company,
      location,
      description,
      postedBy: req.userId,
      enrichmentStatus: "pending",
    });

    // answer the recruiter right away, the AI work continues in the background
    res.status(201).json(job);
    analyzeJob(job._id, title, location, description, true);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getJobs = async (req, res) => {
  try {
    // recruiters only see their own jobs, seekers see all jobs
    const filter = req.role === "recruiter" ? { postedBy: req.userId } : {};
    const allJobs = await jobs.find(filter).sort({ createdAt: -1 });
    return res.json(allJobs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;

    // only the recruiter who posted the job can delete it
    const job = await jobs.findOneAndDelete({ _id: id, postedBy: req.userId });
    if (!job) return res.status(404).json({ message: "Job not found" });

    await applications.deleteMany({ job: id });
    return res.json({ message: "Job successfully deleted" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Runs in the background after someone applies. It must never crash the server.
export const scoreApplication = async (applicationId) => {
  try {
    const application = await applications.findById(applicationId);
    if (!application) return;

    // embedding and text are hidden by default, so we ask for them here
    const job = await jobs.findById(application.job).select("+embedding");
    const resume = await resumes
      .findOne({ user: application.user })
      .select("+text +embedding");

    const canScore =
      job &&
      resume &&
      job.embedding &&
      job.embedding.length > 0 &&
      job.embeddingModel === resume.embeddingModel;

    if (!canScore) {
      console.log("Cannot score application:", applicationId);
      await applications.findByIdAndUpdate(applicationId, {
        matchStatus: "failed",
      });
      return;
    }

    try {
      const response = await fetch(`${process.env.AI_SERVICE_URL}/match`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-key": process.env.AI_SERVICE_KEY,
        },
        body: JSON.stringify({
          resumeText: resume.text,
          resumeEmbedding: resume.embedding,
          jobEmbedding: job.embedding,
          jobSkills: job.skills,
        }),
        signal: AbortSignal.timeout(120000),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Match failed");
      }

      await applications.findByIdAndUpdate(applicationId, {
        matchStatus: "done",
        score: data.score,
        semanticScore: data.semanticScore,
        skillScore: data.skillScore,
        matchedSkills: data.matchedSkills,
        missingSkills: data.missingSkills,
      });
    } catch (error) {
      console.log("Scoring failed:", error.message);
      await applications.findByIdAndUpdate(applicationId, {
        matchStatus: "failed",
      });
    }
  } catch (error) {
    // safety net so the background work can never crash the server
    console.log("scoreApplication error:", error.message);
  }
};

export const applyToJob = async (req, res) => {
  try {
    if (req.role !== "seeker") {
      return res.status(403).json({ message: "Only job seekers can apply" });
    }

    const { id } = req.params;
    const job = await jobs.findById(id);
    if (!job) return res.status(404).json({ message: "Job not found" });

    const alreadyApplied = await applications.findOne({
      job: id,
      user: req.userId,
    });
    if (alreadyApplied) {
      return res
        .status(400)
        .json({ message: "You already applied to this job" });
    }

    // does this seeker have a resume? if not, the application is saved without a score
    const resume = await resumes.findOne({ user: req.userId });

    const application = await applications.create({
      job: id,
      user: req.userId,
      matchStatus: resume ? "pending" : "no_resume",
    });
    await application.populate("job");
    res.status(201).json(application);

    // score in the background so Apply feels instant
    if (resume) scoreApplication(application._id);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getMyApplications = async (req, res) => {
  try {
    const myApplications = await applications
      .find({ user: req.userId })
      .populate("job");
    return res.json(myApplications);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const retryEnrichment = async (req, res) => {
  try {
    if (req.role !== "recruiter") {
      return res.status(403).json({ message: "Only recruiters can do this" });
    }

    const { id } = req.params;

    // only the recruiter who posted the job can retry it
    const job = await jobs.findOne({ _id: id, postedBy: req.userId });
    if (!job) return res.status(404).json({ message: "Job not found" });

    if (job.enrichmentStatus === "pending") {
      return res
        .status(400)
        .json({ message: "AI analysis is already running for this job" });
    }
    if (job.enrichmentStatus === "done") {
      return res.status(400).json({ message: "This job was already analyzed" });
    }

    const needsEmbedding = job.embeddingModel === "";

    const updatedJob = await jobs.findByIdAndUpdate(
      id,
      { enrichmentStatus: "pending" },
      { new: true },
    );

    // answer right away, the AI work continues in the background
    res.json(updatedJob);
    analyzeJob(id, job.title, job.location, job.description, needsEmbedding);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getApplicants = async (req, res) => {
  try {
    if (req.role !== "recruiter") {
      return res.status(403).json({ message: "Only recruiters can do this" });
    }

    const { id } = req.params;

    // only the recruiter who posted the job can see its applicants
    const job = await jobs.findOne({ _id: id, postedBy: req.userId });
    if (!job) return res.status(404).json({ message: "Job not found" });

    // best score first, applications without a score go to the bottom
    // only the name and email of the seeker are included
    const applicants = await applications
      .find({ job: id })
      .populate("user", "name email")
      .sort({ score: -1, createdAt: 1 });

    res.json(applicants);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// How similar a job must be to the search text to be shown (0 to 1).
// This is a first guess, change it if results look too strict or too loose.
const MIN_SIMILARITY = 0.61;

const cosineSimilarity = (a, b) => {
  if (a.length !== b.length) return 0;

  let dot = 0;
  let lengthA = 0;
  let lengthB = 0;

  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    lengthA += a[i] * a[i];
    lengthB += b[i] * b[i];
  }

  if (lengthA === 0 || lengthB === 0) return 0;
  return dot / (Math.sqrt(lengthA) * Math.sqrt(lengthB));
};

export const searchJobs = async (req, res) => {
  try {
    const query = (req.query.q || "").trim();

    if (query === "") {
      return res
        .status(400)
        .json({ message: "Please type something to search" });
    }
    if (query.length > 200) {
      return res
        .status(400)
        .json({ message: "The search text is too long (200 characters max)" });
    }

    // recruiters only see their own jobs, seekers see all jobs
    const filter = req.role === "recruiter" ? { postedBy: req.userId } : {};

    // Try 1: search by meaning with embeddings
    try {
      const embedResponse = await fetch(`${process.env.AI_SERVICE_URL}/embed`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-key": process.env.AI_SERVICE_KEY,
        },
        body: JSON.stringify({ text: query, kind: "query" }),
        signal: AbortSignal.timeout(20000),
      });

      const embedData = await embedResponse.json();

      if (!embedResponse.ok) {
        throw new Error(embedData.detail || "Embedding failed");
      }

      // embedding is hidden by default, so we ask for it here
      const allJobs = await jobs.find(filter).select("+embedding").lean();

      const results = [];
      for (const job of allJobs) {
        // only compare vectors made by the same model
        if (job.embeddingModel !== embedData.model) continue;
        if (!job.embedding || job.embedding.length === 0) continue;

        const similarity = cosineSimilarity(embedData.embedding, job.embedding);
        // console.log(
        //   "search score:",
        //   query,
        //   "->",
        //   job.title,
        //   Math.round(similarity * 100),
        // );

        if (similarity >= MIN_SIMILARITY) {
          // never send the embedding to the browser
          const { embedding, ...jobData } = job;
          results.push({
            ...jobData,
            searchScore: Math.round(similarity * 100),
          });
        }
      }

      results.sort((a, b) => b.searchScore - a.searchScore);

      if (results.length > 0) {
        return res.json({ mode: "semantic", jobs: results.slice(0, 10) });
      }
      // nothing found by meaning, so we also try the keyword search below
    } catch (error) {
      console.log(
        "Semantic search failed, using keyword search:",
        error.message,
      );
    }

    // Try 2: simple keyword search (works without AI)
    let words = query
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    if (words.length === 0) words = [query.toLowerCase()];

    const conditions = [];
    for (const word of words) {
      // escape special characters so something like "c++" does not break the search
      const safeWord = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(safeWord, "i");

      conditions.push({ title: pattern });
      conditions.push({ company: pattern });
      conditions.push({ location: pattern });
      conditions.push({ description: pattern });
      conditions.push({ skills: pattern });
    }

    const found = await jobs.find({ ...filter, $or: conditions }).lean();

    // jobs that match more of the words come first
    const ranked = found.map((job) => {
      const text =
        `${job.title} ${job.company} ${job.location} ${job.description} ${(job.skills || []).join(" ")}`.toLowerCase();
      let matches = 0;
      for (const word of words) {
        if (text.includes(word)) matches++;
      }
      return { job, matches };
    });

    ranked.sort((a, b) => b.matches - a.matches);

    res.json({
      mode: "keyword",
      jobs: ranked.slice(0, 10).map((item) => item.job),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
