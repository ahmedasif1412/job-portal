import express from "express";
import {
  applyToJob,
  createJob,
  deleteJob,
  getApplicants,
  getJobs,
  getMyApplications,
  retryEnrichment,
  searchJobs,
} from "../controller/job.controller.js";
import { verifyToken } from "../middleware/auth.js";

const jobRoutes = express.Router();

jobRoutes.use(verifyToken);

jobRoutes.get("/", getJobs);
jobRoutes.get("/search", searchJobs);
jobRoutes.post("/", createJob);
jobRoutes.get("/applications/mine", getMyApplications);
jobRoutes.get("/:id/applicants", getApplicants);
jobRoutes.post("/:id/apply", applyToJob);
jobRoutes.post("/:id/enrich", retryEnrichment);
jobRoutes.delete("/:id", deleteJob);

export default jobRoutes;
