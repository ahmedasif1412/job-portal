import { useState } from "react";
import { getJobApplicants } from "../api/job";

function ApplicantsList({ jobId }) {
  const [open, setOpen] = useState(false);
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadApplicants = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getJobApplicants(jobId);
      setApplicants(data);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const handleToggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    setOpen(true);
    loadApplicants();
  };

  return (
    <div className="applicants-box">
      <button onClick={handleToggle}>
        {open ? "Hide applicants" : "View applicants"}
      </button>

      {open && (
        <div>
          <button onClick={loadApplicants} disabled={loading}>
            Refresh
          </button>

          {loading && <p className="applicants-note">Loading...</p>}
          {error && <p className="auth-error">{error}</p>}
          {!loading && !error && applicants.length === 0 && (
            <p className="applicants-note">No one has applied yet.</p>
          )}

          <ul className="applicant-list">
            {applicants.map((applicant, index) => {
              let scoreClass = "score-badge score-low";
              if (applicant.score >= 70) scoreClass = "score-badge score-high";
              else if (applicant.score >= 40)
                scoreClass = "score-badge score-mid";

              return (
                <li key={applicant._id} className="applicant-item">
                  <div className="applicant-top">
                    <span>
                      {applicant.matchStatus === "done" && <>#{index + 1} </>}
                      <strong>
                        {applicant.user ? applicant.user.name : "Unknown user"}
                      </strong>
                      {applicant.user && <> ({applicant.user.email})</>}
                    </span>

                    {applicant.matchStatus === "done" && (
                      <span className={scoreClass}>{applicant.score}/100</span>
                    )}
                    {applicant.matchStatus === "no_resume" && (
                      <span className="applicant-status">No resume</span>
                    )}
                    {applicant.matchStatus === "pending" && (
                      <span className="applicant-status">Scoring...</span>
                    )}
                    {applicant.matchStatus === "failed" && (
                      <span className="applicant-status">
                        Score not available
                      </span>
                    )}
                  </div>

                  {applicant.matchStatus === "done" && (
                    <div>
                      <p className="applicants-note">
                        Meaning match {applicant.semanticScore} | Skills{" "}
                        {applicant.skillScore === null
                          ? "n/a"
                          : applicant.skillScore}
                      </p>
                      <div className="job-tags">
                        {applicant.matchedSkills.map((skill) => (
                          <span key={skill} className="job-skill">
                            {skill}
                          </span>
                        ))}
                        {applicant.missingSkills.map((skill) => (
                          <span key={skill} className="job-skill-missing">
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <p className="applicants-note">
            Green skills were found in the resume, red ones were not. The score
            is a ranking aid, not a hiring decision.
          </p>
        </div>
      )}
    </div>
  );
}

export default ApplicantsList;
