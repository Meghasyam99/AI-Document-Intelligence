# PrepDoc AI — Interview & Study RAG Assistant (Django + React + Tailwind)

**Live Demo:** https://frontend-nine-beta-66.vercel.app/login  
*(Click **"Try Live Demo (No Sign-Up)"** on the login page to test immediately. Note: the free-tier Render backend may take ~30–50 seconds to wake up on the first request.)*

Full-stack Retrieval-Augmented Generation (RAG) web application built with Django REST Framework, LangChain, FAISS, and React (TypeScript + Tailwind CSS). Upload resumes, study notes, or project PDFs/DOCX/TXT files and chat with grounded, page-cited answers.

## Features
- **1-Click Live Demo (`POST /api/auth/demo`):** Instant demo session with a pre-loaded fresher interview prep guide and assistant so reviewers can test RAG chat without signing up.
- **Flexible API Keys (Site Default + BYOK):** Configure optional server-side default keys in `backend/.env` (protected by per-user rate limiting) or let users supply their own encrypted per-agent API key.
- **Quick Fresher Presets:** 1-click agent templates for **Resume Reviewer**, **Study Notes Tutor**, and **Mock Interviewer**.
- **Multi-Provider Support:** Google Gemini, OpenAI, Anthropic, Groq, HuggingFace, and local Ollama.
- **Isolated Knowledge Bases & Citations:** Per-agent FAISS vector stores, rebuild/reset KB controls, conversation history, and page-level source citations.
- **JWT Auth:** `/auth/login`, `/auth/register`, `/auth/demo`, `/auth/refresh`, `/auth/me`.

## Prerequisites
- Python 3.10+
- Node.js 18+
- Provider API key(s) in `backend/.env` (optional for site-wide default) or entered per agent in the UI

## Backend Setup
```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env   # Optional: add DEFAULT_GOOGLE_API_KEY, etc.
python manage.py migrate
python manage.py runserver 0.0.0.0:8000
```

## Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Vite dev server proxies `/api` to `http://localhost:8000`.

## Key API Endpoints
- Auth: `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/demo`, `POST /api/auth/refresh`, `GET /api/auth/me`
- Models: `GET /api/models`
- Documents: `GET/POST /api/documents/`, `DELETE /api/documents/{id}/`
- Agents:
  - `GET/POST /api/agents/`
  - `PATCH /api/agents/{id}/`
  - `DELETE /api/agents/{id}/`
  - `POST /api/agents/{id}/rebuild/` (rebuild vectorstore from linked docs)
  - `POST /api/agents/{id}/reset_kb/` (clear docs + vectorstore)
- Chat: `POST /api/chat` (body: `agent_id`, `message`, optional `api_key`)

## Frontend Views
- Create Agent: 2-step wizard (Model & Key → Knowledge Base) with provider tabs, advanced settings, doc upload/search/select.
- Agents: list, search, edit (model/key/docs/settings), rebuild/reset KB with warnings/progress, delete with confirmation.
- Documents: upload/delete/refresh and list docs.
- Workspace: select an agent and chat; blocks send until an agent is chosen.

## Notes
- Vectorstores are stored under `backend/vectorstores/`; uploads under `backend/media/`.
- Rebuild KB regenerates the store from currently selected docs. Reset KB unlinks docs and deletes the store.
- Ensure trailing slashes for DRF actions (e.g., `/agents/{id}/rebuild/`, `/agents/{id}/reset_kb/`).

## Security
- JWT auth enforced on all core endpoints (except models/auth/demo).
- User-supplied API keys are encrypted at rest on the backend and never returned in API responses.
- Server-side default keys stay in `backend/.env` (gitignored) and are rate-limited (`CHAT_DEFAULT_KEY_RATE_LIMIT`, default `30/hour`).
