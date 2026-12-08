import { useDispatch, useSelector } from "react-redux";
import { apply, deleteJob, loadJobs, retryAnalysis } from "../store/jobSlice";
import ApplicantsList from "./ApplicantsList";

function JobItem({ job }) {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const applications = useSelector((state) => state.jobs.applications);

  const hasApplied = applications.some((a) => a.job._id === job._id);
  const isOwner = job.postedBy === user.id;
  const canAnalyze = job.description && job.description.trim().length >= 20;

  return (
    <li className="job-item">
      <h3>{job.title}</h3>
      <p>
        {job.company} - {job.location}
      </p>
      <p>{job.description}</p>

      {job.enrichmentStatus === "done" && (
        <div className="job-ai">
          <p className="job-ai-summary">{job.aiSummary}</p>
          <div className="job-tags">
            {job.experienceLevel !== "unknown" && (
              <span className="job-tag">{job.experienceLevel} level</span>
            )}
            {job.minYearsExperience > 0 && (
              <span className="job-tag">{job.minYearsExperience}+ years</span>
            )}
            {job.jobType !== "unknown" && (
              <span className="job-tag">{job.jobType}</span>
            )}
            {job.workMode !== "unknown" && (
              <span className="job-tag">{job.workMode}</span>
            )}
          </div>
          <div className="job-tags">
            {job.skills.map((skill) => (
              <span key={skill} className="job-skill">
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {isOwner && job.enrichmentStatus === "pending" && (
        <p className="job-ai-status">
          AI analysis is running...{" "}
          <button onClick={() => dispatch(loadJobs())}>Refresh</button>
        </p>
      )}

      {isOwner &&
        canAnalyze &&
        (job.enrichmentStatus === "failed" ||
          job.enrichmentStatus === "none") && (
          <p className="job-ai-status">
            AI analysis is not available for this job.{" "}
            <button onClick={() => dispatch(retryAnalysis(job._id))}>
              Run AI analysis
            </button>
          </p>
        )}
      {isOwner && <ApplicantsList jobId={job._id} />}
      {user.role === "seeker" && (
        <button disabled={hasApplied} onClick={() => dispatch(apply(job._id))}>
          {hasApplied ? "Applied" : "Apply"}
        </button>
      )}

      {isOwner && (
        <button onClick={() => dispatch(deleteJob(job._id))}>Delete</button>
      )}
    </li>
  );
}

export default JobItem;
