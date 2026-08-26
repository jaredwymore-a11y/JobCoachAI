# JobCoach — Getting Started

An AI-assisted job search companion: find roles, tailor materials, practice interviews, and track progress toward a goal.

**Stack:** React + TypeScript (frontend) · Python + Flask (backend) · Cloudflare R2 (resume storage) · Adzuna (job postings API) · AI provider (TBD)

---

## 1. Prerequisites

- Node.js 18+ and npm
- Python 3.11+
- Git
- A code editor — see [Recommended VS Code Extensions](#recommended-vs-code-extensions) below
- Accounts / API keys for:
  - [Adzuna API](https://developer.adzuna.com/) (job postings)
  - Cloudflare R2 (resume file storage)
  - AI provider (final choice TBD — see Suggested Next Steps in the app flow deck)

## 2. Clone the repo

```bash
git clone <repo-url>
cd jobcoach
```

## 3. Backend setup (Python + Flask)

```bash
cd backend
python -m venv venv
source venv/bin/activate      # Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create a `.env` file in `backend/`:

```
FLASK_ENV=development
DATABASE_URL=postgresql://user:password@localhost:5432/jobcoach
ADZUNA_APP_ID=your_app_id
ADZUNA_APP_KEY=your_app_key
R2_ACCESS_KEY_ID=your_key
R2_SECRET_ACCESS_KEY=your_secret
R2_BUCKET_NAME=jobcoach-resumes
AI_PROVIDER_API_KEY=your_ai_key
```

Run the backend:

```bash
flask run
```

## 4. Frontend setup (React + TypeScript)

```bash
cd frontend
npm install
```

Create a `.env` file in `frontend/`:

```
VITE_API_BASE_URL=http://localhost:5000
```

Run the frontend:

```bash
npm run dev
```

## 5. Project structure at a glance

```
jobcoach/
├── backend/
│   ├── routes/          # Auth, Resume, Application, Job API Parser
│   ├── services/         # AI: Job Creation, Resume Tailoring, Interview, Goal Tracking
│   ├── models/           # Users, Resume, Job/Job_Cache, Application, Career_Goal
│   └── app.py
├── frontend/
│   └── src/
│       └── pages/         # Welcome, Login, Register, Job Board,
│                            # Resume + Job Desc Entry, Application Tracking,
│                            # Profile / Stats Card
└── GETTING_STARTED.md
```

## 6. Core user flow

Welcome → Register/Login → Career Goals → Resume + Job Desc Entry → AI Tailoring & Prep → Interview Practice → Application Tracking → Profile & Stats

Each of the four AI pillars (Job Discovery, Resume Tailoring, Interview Practice, Goal Tracking) is backed by its own Flask route.

## 7. Naming conventions

- **JavaScript variables:** `camelCase`
- **React components:** capitalized, e.g. `NavBar`; hooks are `useCamelCase`, e.g. `useMathLogic`
- **File paths:** `api/user-auth/services` style (example only, not a real route)
- **Python variables / DB fields:** `snake_case`, e.g. `created_at`, `ai_prompt`
- **Table names:** `snake_case`, e.g. `job_cache`
- Write comments that explain **why**, not just how — this matters most in the AI tailoring and job-parsing logic.

## 8. Git workflow

- Never commit directly to `main`.
- Create a branch per feature/fix:
  - `feature/short-description`
  - `fix/short-description`
- Keep each commit scoped to one feature or fix.
- Open a pull request and have someone else test it before merging to `main`.

## 9. Rate limits & third-party notes

- **Adzuna:** 25 requests/minute · 250/day · 1,000/week · 2,500/month — cache results in `Job_Cache`, don't refetch on every page load. Adzuna's logo is required on the frontend per their ToS.
- **Cloudflare R2:** 10 GB/month on the free tier — should comfortably cover early usage.
- **AI provider:** not finalized yet — evaluate candidates against tailoring and interview-prep use cases before locking one in.

## 10. Suggested build order

1. Finalize the AI provider.
2. Wire up Adzuna job fetch + caching into `Job_Cache`, respecting rate limits.
3. Build the Welcome → Auth → Job Board flow first as the critical path.
4. Layer in AI resume tailoring, then interview prep, then goal tracking.
5. Add Adzuna attribution to the frontend per their ToS.

---

## Recommended VS Code Extensions

| Extension | Why |
|---|---|
| ESLint | Lints the React/TS frontend |
| Prettier - Code Formatter | Consistent formatting across TS and Python |
| Python (Microsoft) | Core Flask backend support, debugging |
| Pylance | Type-checking/IntelliSense for Python |
| ES7+ React/Redux/React-Native Snippets | Fast component scaffolding |
| GitLens | Inline blame/history, useful for the branch workflow above |
| Thunder Client | Test Flask API routes without leaving the editor |
| DotENV | Syntax highlighting for `.env` files |
| Error Lens | Inline error/warning highlighting |
| Path Intellisense | Autocompletes import paths |
