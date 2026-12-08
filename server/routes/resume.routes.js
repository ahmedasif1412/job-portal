import express from "express";
import {
  deleteResume,
  getMyResume,
  saveResume,
} from "../controller/resume.controller.js";
import { verifyToken } from "../middleware/auth.js";
import { uploadResume } from "../middleware/upload.js";

const resumeRoutes = express.Router();

resumeRoutes.use(verifyToken);

resumeRoutes.post("/", uploadResume, saveResume);
resumeRoutes.get("/me", getMyResume);
resumeRoutes.delete("/", deleteResume);

export default resumeRoutes;
