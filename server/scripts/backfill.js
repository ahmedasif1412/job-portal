import dotenv from "dotenv";
import mongoose from "mongoose";
import connectDB from "../config/db.js";
import jobs from "../model/job.model.js";
import applications from "../model/application.model.js";
import resumes from "../model/resume.model.js";
import { analyzeJob, scoreApplication } from "../controller/job.controller.js";

dotenv.config();

const MAX_JOBS = 15; // jobs handled in one run
const PAUSE_MS = 5000; // wait between jobs to stay under the free limits
const MAX_FAILS_IN_A_ROW = 3;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const run = async () => {
  await connectDB();

  // ---------- Part 1: jobs that are missing their embedding or AI details ----------
  // (null also matches fields that do not exist yet on old documents)
  const jobsToFix = await jobs
    .find({
      $or: [
        { embeddingModel: { $in: ["", null] } },
        { enrichmentStatus: { $in: ["failed", "pending", null] } },
      ],
    })
    .limit(MAX_JOBS);

  console.log(`Jobs to fix: ${jobsToFix.length}`);

  let failsInARow = 0;

  for (const job of jobsToFix) {
    console.log(`Working on job: ${job.title}`);

    const needsEmbedding = !job.embeddingModel;
    await analyzeJob(
      job._id,
      job.title,
      job.location,
      job.description,
      needsEmbedding,
    );

    const updated = await jobs.findById(job._id);
    const hasEmbedding = !!updated.embeddingModel;
    const detailsOk =
      updated.enrichmentStatus === "done" ||
      updated.enrichmentStatus === "none";

    if (hasEmbedding && detailsOk) {
      console.log(`  ok (details: ${updated.enrichmentStatus})`);
      failsInARow = 0;
    } else {
      console.log(
        `  not finished (embedding: ${hasEmbedding}, details: ${updated.enrichmentStatus})`,
      );
      failsInARow++;
    }

    if (failsInARow >= MAX_FAILS_IN_A_ROW) {
      console.log(
        "The AI seems busy or out of free requests. Stopping here. Run the script again later.",
      );
      break;
    }

    await wait(PAUSE_MS);
  }

  // ---------- Part 2: applications that need a (new) score ----------
  const allApplications = await applications.find({});
  let rescored = 0;

  for (const application of allApplications) {
    const job = await jobs.findById(application.job);
    if (!job) continue;

    // needs a score if it never got one, or it was scored before the job had skills
    const needsScore =
      application.matchStatus !== "done" ||
      (application.skillScore === null && job.skills.length > 0);
    if (!needsScore) continue;

    const hasResume = await resumes.exists({ user: application.user });
    if (!hasResume) continue;

    await applications.findByIdAndUpdate(application._id, {
      matchStatus: "pending",
    });
    await scoreApplication(application._id);

    const after = await applications.findById(application._id);
    console.log(
      `Application for ${job.title}: ${after.matchStatus} ${after.score ?? ""}`,
    );
    rescored++;
  }

  console.log(`Applications re-scored: ${rescored}`);

  await mongoose.disconnect();
  console.log("Done");
};

run().catch(async (error) => {
  console.log("Backfill error:", error.message);
  await mongoose.disconnect();
});
