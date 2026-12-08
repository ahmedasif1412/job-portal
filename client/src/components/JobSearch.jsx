import { useState } from "react";
import { useSelector } from "react-redux";
import { searchJobsApi } from "../api/job";
import JobItem from "./JobItem";

function JobSearch() {
  const allJobs = useSelector((state) => state.jobs.jobs);

  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null); // null means no search yet
  const [mode, setMode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSearch = async (e) => {
    e.preventDefault();

    if (query.trim() === "") {
      setError("Type something to search");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const data = await searchJobsApi(query);
      setResults(data.jobs);
      setMode(data.mode);
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  const handleClear = () => {
    setQuery("");
    setResults(null);
    setMode("");
    setError("");
  };

  // hide results of jobs that were deleted after the search
  const visibleResults = results
    ? results.filter((r) => allJobs.some((j) => j._id === r._id))
    : null;

  return (
    <div className="search-box">
      <form onSubmit={handleSearch} className="search-form">
        <input
          placeholder='Search jobs, for example "backend roles using Node"'
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="submit" disabled={loading}>
          {loading ? "Searching..." : "Search"}
        </button>
        {results !== null && (
          <button type="button" onClick={handleClear}>
            Clear
          </button>
        )}
      </form>

      {error && <p className="auth-error">{error}</p>}

      {visibleResults !== null && (
        <div>
          <p className="search-note">
            {mode === "semantic"
              ? "Results sorted by meaning (AI search)."
              : "AI search was unavailable or found nothing, so these are keyword matches."}
          </p>

          {visibleResults.length === 0 && <p>No jobs found.</p>}

          <ul className="job-list">
            {visibleResults.map((job) => (
              <JobItem key={job._id} job={job} />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default JobSearch;
