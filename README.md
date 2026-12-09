# Job Portal

A full-stack job portal built with the MERN stack (MongoDB, Express, React, Node.js) plus a small Python AI service (FastAPI and Google Gemini). **Recruiters** post jobs and **job seekers** browse and apply to them. The AI service reads resumes, scores each application against the job, analyzes job posts and powers a search by meaning.

## Live Demo

- **Frontend:** `https://jobs-boulevard.vercel.app/`
- **Backend API:** `https://job-portal-urbx.onrender.com`
- **AI service:** `https://job-portal-ai-1zw0.onrender.com`

> The backend and the AI service both run on Render's free tier. After a period of inactivity each one sleeps, so the first request (and the first AI action) can take 1-2 minutes while they wake up.

## Features

**Authentication**

- Register as a Job Seeker or a Recruiter
- Passwords hashed with bcrypt
- Login returns a JWT (valid for 1 day)
- Auto-login on page refresh using the saved token

**Recruiter**

- Post a job (title, company, location, description)
- Each new job is analyzed by AI in the background: skills, experience level, job type, work mode and a one-line summary
- "Run AI analysis" button to retry if the analysis failed
- See the applicants of their own jobs, ranked by match score, with matched and missing skills
- Delete their own jobs (applications to a deleted job are removed too)

**Job Seeker**

- Browse all posted jobs, newest first
- Upload a PDF resume (replace or delete it at any time)
- Apply to a job (duplicate applications are blocked). Applying works without a resume too
- Search jobs by meaning, for example "backend roles using Node"
- View a "My Applications" list

## How the AI Works

```
Browser (React)  ->  Node / Express API  ->  Python AI service  ->  Gemini API
                          |
                    MongoDB Atlas
```

- The **Python service is stateless**. It never touches the database. Node does all logins, role checks and ownership checks, and stores all data.
- Node calls Python with a shared secret in the `x-internal-key` header. Without the key, Python answers `401`.
- The Gemini API key exists only in the Python service's environment.
- Embeddings (a list of 768 numbers that captures the meaning of a text) are **stored** in MongoDB instead of being generated again each time. The model name is stored with each vector, because vectors from different models cannot be compared.
- If the AI is busy, rate limited or down, the app keeps working. Jobs still save, applications still go through, and search falls back to keywords.

### Resume matching

1. The seeker uploads a PDF. Node sends it to Python, which extracts the text and returns it.
2. Node asks Python for an embedding of the text, then saves the **text and embedding only**. The PDF file itself is not stored.
3. When the seeker applies, Node scores the application in the background through Python's `/match`:
   - **70%** meaning similarity between the resume and the job (cosine similarity of the two embeddings, stretched to 0-100)
   - **30%** skill overlap (how many of the job's skills appear in the resume text, matched as whole words)
   - If a job has no skills yet, the score is meaning similarity only
4. Recruiters see applicants sorted by score, and only for their own jobs. They see name, email, score and skills, never the resume text.

The score is a **ranking aid, not a hiring decision**. See the limits below.

### Semantic search

The search text is turned into an embedding and compared with the stored job embeddings in Node. The 10 closest jobs above a minimum similarity are returned. If the AI is unavailable or finds nothing, a simple keyword search is used instead, and the page says so.

## Tech Stack

| Layer      | Technology                                                                  |
| ---------- | --------------------------------------------------------------------------- |
| Frontend   | React 18, Vite, Redux Toolkit, plain CSS                                    |
| Backend    | Node.js, Express 4, multer (resume upload)                                  |
| Database   | MongoDB Atlas, Mongoose                                                     |
| Auth       | JSON Web Tokens (jsonwebtoken), bcryptjs                                    |
| AI service | Python, FastAPI, pypdf, Google Gemini API (google-genai)                    |
| AI models  | `gemini-embedding-001` (embeddings), `gemini-3.1-flash-lite` (job analysis) |
| Hosting    | Vercel (client), Render (server and AI service)                             |

## Project Structure

```
job-portal/
├── client/
│   └── src/
│       ├── api/            # fetch functions (auth.js, job.js, resume.js)
│       ├── components/     # Auth, Dashboard, JobItem, ResumeUpload,
│       │                   # JobSearch, ApplicantsList (.jsx)
│       ├── store/          # Redux store, authSlice, jobSlice
│       ├── App.jsx
│       ├── App.css
│       └── main.jsx
├── server/
│   ├── config/db.js            # MongoDB connection
│   ├── controller/             # user, job, resume controllers
│   ├── middleware/             # auth.js (verifyToken), upload.js (multer)
│   ├── model/                  # user, job, application, resume schemas
│   ├── routes/                 # user, job, resume routes
│   ├── scripts/backfill.js     # one-off script for old jobs and applications
│   └── server.js
└── ai-service/
    ├── main.py                 # FastAPI app
    ├── config.py               # reads environment variables
    ├── auth.py                 # checks the x-internal-key header
    ├── schemas.py              # request and response shapes
    ├── routes/                 # health, embed, resume, job, match
    ├── services/               # gemini_service, pdf_service, match_service
    └── requirements.txt
```

## Getting Started (Local)

### Prerequisites

- Node.js 18 or later
- A recent Python 3 (this project was built and deployed with Python 3.15)
- A MongoDB Atlas cluster (or a local MongoDB instance)
- A free Gemini API key from [Google AI Studio](https://aistudio.google.com/). Do not enable billing, the project is designed for the free tier

### 1. Clone the repository

```bash
git clone https://github.com/ahmedasif1412/job-portal.git
cd job-portal
```

### 2. Set up the AI service

```bash
cd ai-service
python -m venv .venv
```

Activate the virtual environment:

```bash
# Windows PowerShell
.venv\Scripts\Activate.ps1

# macOS / Linux
source .venv/bin/activate
```

Install the packages:

```bash
pip install -r requirements.txt
```

Create a `.env` file inside `ai-service/`, using `.env.example` as a template:

```env
AI_SERVICE_KEY=make_a_long_random_value
GEMINI_API_KEY=your_google_gemini_key
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
GEMINI_TEXT_MODEL=gemini-3.1-flash-lite
```

| Variable                 | Description                                                          |
| ------------------------ | -------------------------------------------------------------------- |
| `AI_SERVICE_KEY`         | A secret you invent. Node must send the same value. Not a Google key |
| `GEMINI_API_KEY`         | Your Google Gemini key. Only the AI service ever sees it             |
| `GEMINI_EMBEDDING_MODEL` | Embedding model (default `gemini-embedding-001`)                     |
| `GEMINI_TEXT_MODEL`      | Model for job analysis (default `gemini-3.1-flash-lite`)             |

To generate `AI_SERVICE_KEY`:

```bash
node -p "require('crypto').randomBytes(32).toString('hex')"
```

Start the service:

```bash
uvicorn main:app --reload --port 8000
```

Check `http://localhost:8000/health`. The interactive docs are at `http://localhost:8000/docs`.

### 3. Set up the server

```bash
cd server
npm install
```

Create a `.env` file inside `server/`, using `.env.example` as a template:

```env
MONGO_URI = 'mongodb+srv://<username>:<password>@<cluster>.mongodb.net/job_portal_db'
PORT = 5000
JWT_SECRET = 'replace_with_a_long_random_string'
AI_SERVICE_URL = 'http://localhost:8000'
AI_SERVICE_KEY = 'same_value_as_in_ai-service_env'
```

| Variable         | Description                                            |
| ---------------- | ------------------------------------------------------ |
| `MONGO_URI`      | Your MongoDB connection string                         |
| `PORT`           | Port the API runs on (default `5000`)                  |
| `JWT_SECRET`     | Secret used to sign tokens. Use a long random value    |
| `AI_SERVICE_URL` | Address of the AI service, no trailing slash           |
| `AI_SERVICE_KEY` | Must be exactly the same value as in `ai-service/.env` |

Start the server:

```bash
npm run dev
```

You should see `Connected to Database!` and `The server is running at: http://localhost:5000`. Nodemon does not watch `.env`, so type `rs` in its terminal after changing it.

### 4. Set up the client

In a third terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`.

By default the client talks to `http://localhost:5000`. To point it at a different API, create `client/.env`:

```env
VITE_API_URL=https://your-api.onrender.com
```

## API Reference

All Node routes below (except `/register` and `/login`) require the header `Authorization: Bearer <token>`.

Base URL: `http://localhost:5000/api`

### Auth

| Method | Endpoint    | Auth | Description                                             |
| ------ | ----------- | ---- | ------------------------------------------------------- |
| POST   | `/register` | No   | Create an account (`name`, `email`, `password`, `role`) |
| POST   | `/login`    | No   | Log in, returns `token`, `id`, `name`, `role`           |
| GET    | `/user`     | Yes  | Get the currently logged-in user                        |

### Jobs

| Method | Endpoint             | Role | Description                                             |
| ------ | -------------------- | ---- | ------------------------------------------------------- |
| GET    | `/jobs`              | Any  | List jobs, newest first (recruiters get only their own) |
| GET    | `/jobs/search?q=...` | Any  | Search by meaning,                                      |
