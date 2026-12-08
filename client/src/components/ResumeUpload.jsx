import { useState, useEffect } from "react";
import { getMyResume, uploadResumeFile, deleteMyResume } from "../api/resume";

function ResumeUpload() {
  const [resume, setResume] = useState(null);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const loadResume = async () => {
      try {
        const data = await getMyResume();
        setResume(data);
      } catch (err) {
        setError(err.message);
      }
    };
    loadResume();
  }, []);

  const handleFileChange = (e) => {
    setMessage("");
    setError("");

    const chosen = e.target.files[0];

    if (!chosen) {
      setFile(null);
      return;
    }

    if (chosen.type !== "application/pdf") {
      setError("Only PDF files are allowed");
      setFile(null);
      e.target.value = "";
      return;
    }

    if (chosen.size > 5 * 1024 * 1024) {
      setError("The file is too big. Maximum size is 5 MB");
      setFile(null);
      e.target.value = "";
      return;
    }

    setFile(chosen);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    const form = e.target;

    setMessage("");
    setError("");

    if (!file) {
      setError("Please choose a PDF file first");
      return;
    }

    setLoading(true);
    try {
      const data = await uploadResumeFile(file);
      setResume(data);
      setFile(null);
      form.reset();
      setMessage("Resume saved");
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const handleDelete = async () => {
    setMessage("");
    setError("");

    try {
      await deleteMyResume();
      setResume(null);
      setMessage("Resume deleted");
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="resume-box">
      <h2>My Resume</h2>

      {resume ? (
        <p>
          Current resume: <strong>{resume.fileName}</strong> ({resume.pages}{" "}
          page{resume.pages === 1 ? "" : "s"}){" "}
          <button onClick={handleDelete}>Delete</button>
        </p>
      ) : (
        <p>You have not uploaded a resume yet.</p>
      )}

      <form onSubmit={handleUpload} className="resume-form">
        <input
          type="file"
          accept="application/pdf"
          onChange={handleFileChange}
        />
        <button type="submit" disabled={loading}>
          {loading
            ? "Analyzing..."
            : resume
              ? "Replace resume"
              : "Upload resume"}
        </button>
      </form>

      {loading && (
        <p className="resume-note">
          Reading your resume. This can take up to a minute if the AI service
          was asleep.
        </p>
      )}
      {message && <p className="resume-success">{message}</p>}
      {error && <p className="auth-error">{error}</p>}

      <p className="resume-note">
        PDF only, up to 5 MB. Only the text of your resume is saved, not the PDF
        file.
      </p>
    </div>
  );
}

export default ResumeUpload;
