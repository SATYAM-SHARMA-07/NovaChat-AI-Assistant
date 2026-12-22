<div align="center">

# NovaChat

**A modern, minimal, full-stack AI chatbot powered by Google Gemini.**

Stream real-time responses, render rich Markdown & syntax-highlighted code, manage conversations with search/pin/rename/smart-titles, and switch seamlessly between dark navy and crisp light themes.

[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.10+-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![Google Gemini](https://img.shields.io/badge/Google_Gemini-google--genai-4285F4?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)

</div>

---

## Table of Contents

- [Features](#-features)
- [Tech Stack](#-tech-stack)
- [System Architecture](#-system-architecture)
- [Request & Streaming Workflows](#-request--streaming-workflows)
- [Frontend Component Architecture](#-frontend-component-architecture)
- [Project Structure](#-project-structure)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [API Reference](#-api-reference)
- [Keyboard Shortcuts](#-keyboard-shortcuts)
- [Error Handling](#-error-handling)
- [Security & Production Notes](#-security--production-notes)
- [Production Build & Deployment](#-production-build--deployment)

---

## Features

### Core AI Chat
- **Real-time SSE streaming** via `POST /api/chat/stream` using Gemini's `generate_content_stream` — tokens appear as they are generated.
- **Stop generating button** powered by `AbortController` to immediately cancel in-flight streams.
- **Full multi-turn context** — conversation history is sent on every turn (`user` and `model` roles) so Gemini remembers the thread.
- **Auto-generated smart titles** — a non-blocking `POST /api/title` call replaces the truncated placeholder with a concise 3–5 word title after your first message.
- **Word count & response time badge** on every AI reply (e.g., `42 words · 1.2s`).
- **Standard non-streaming endpoint** (`POST /api/chat`) also preserved for integrations and direct API calls.

### Message & Code Experience
- **Rich Markdown rendering** with `react-markdown` and `remark-gfm` (tables, lists, blockquotes, links, inline code, horizontal rules).
- **Syntax-highlighted code blocks** via `rehype-highlight` + `highlight.js` (`github-dark` theme) with a **one-click Copy** button that extracts clean plain text.
- **Message actions:**
  - **Copy** any user or assistant message.
  - **Edit & resend** any user message (truncates subsequent turns and re-streams from the edited prompt).
  - **Regenerate** the last AI response.

### Conversation Management & UX
- **Sidebar with conversation history**, persisted automatically in `localStorage` (`novachat_conversations_v1`).
- **Pin favorite chats** into a dedicated **Pinned** section above **Recent**.
- **Real-time search** filtering both conversation titles and message contents.
- **Inline rename** and delete controls per conversation.
- **Clear chat** button in the header.
- **Light & Dark mode toggle** (Sun/Moon button) using Tailwind class-based theming (`darkMode: 'class'`), persisted in `localStorage` (`novachat_theme`), with a pre-mount script in `index.html` to eliminate flash-of-wrong-theme.
- **Floating scroll-to-bottom button** that appears when scrolling up in long threads and smartly pauses auto-scroll.
- **Responsive layout** with a collapsible slide-over sidebar drawer on mobile.
- **Graceful error handling** with inline error banners, clear user-friendly messages, and one-click retry.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | React 18 + TypeScript 5.7 | Type-safe, component-based UI |
| **Build Tool & Proxy** | Vite 6 | Fast HMR dev server, `/api` proxy, production bundling |
| **Styling** | Tailwind CSS 3.4 | Utility-first styling, class-based dark/light mode |
| **Markdown & Code** | `react-markdown`, `remark-gfm`, `rehype-highlight`, `highlight.js` | GFM Markdown & syntax-highlighted code blocks |
| **HTTP & Streaming** | Axios + Fetch ReadableStream | Typed REST calls & Server-Sent Events (SSE) streaming |
| **Icons** | `lucide-react` | Crisp, consistent UI icons |
| **Backend Framework** | Python 3.10+ & FastAPI | Async REST & SSE API server with OpenAPI docs |
| **ASGI Server** | Uvicorn (`standard`) | High-performance async HTTP server |
| **Validation & Config** | Pydantic v2 & `pydantic-settings` | Schema validation & typed `.env` loading |
| **AI SDK & Model** | `google-genai` (`gemini-3.1-flash-lite`) | Official Google Gemini async Python SDK |

---

## System Architecture

```mermaid
flowchart LR
    subgraph Client["Browser (React + TypeScript + Tailwind CSS)"]
        UI["NovaChat UI Components"]
        State["App State & AbortController"]
        LS["localStorage (History & Theme)"]
        API["api.ts (Axios & Fetch SSE)"]
        UI <--> State
        State <--> LS
        State <--> API
    end

    subgraph Proxy["Vite Dev Proxy (Dev Only)"]
        VP["/api/* -> 127.0.0.1:8000"]
    end

    subgraph Server["FastAPI Backend (Python)"]
        Router["main.py (CORS, Routes, Error Handler)"]
        Schemas["schemas.py (Pydantic Validation)"]
        Config["config.py (Pydantic Settings)"]
        Service["gemini_service.py (GeminiService)"]
        Env[".env (GEMINI_API_KEY)"]

        Router --> Schemas
        Router --> Service
        Service --> Config
        Config --> Env
    end

    subgraph Cloud["Google Cloud"]
        Gemini["Google Gemini API (gemini-3.1-flash-lite)"]
    end

    API -- "HTTP / SSE (JSON)" --> VP
    VP -- "Forwarded /api/*" --> Router
    Service -- "Async HTTPS (google-genai SDK)" --> Gemini
```

### Design Principles
- **Strict key isolation:** `GEMINI_API_KEY` exists solely in `backend/.env` and is never exposed to or bundled in the frontend.
- **Layered backend separation:** HTTP routing (`main.py`), validation (`schemas.py`), environment config (`config.py`), and external SDK calls (`gemini_service.py`) are cleanly decoupled.
- **Stateless API server:** Conversation history lives in the browser (`localStorage`), keeping the FastAPI backend simple, horizontally scalable, and easy to deploy.
- **Safe error boundaries:** Provider/SDK exceptions are mapped to consistent, non-sensitive HTTP errors before reaching the UI.

---

## Request & Streaming Workflows

### 1. Real-Time Streaming Chat Flow (`POST /api/chat/stream`)

```mermaid
sequenceDiagram
    actor User
    participant UI as NovaChat UI (App.tsx)
    participant API as FastAPI (/api/chat/stream)
    participant GS as GeminiService
    participant LLM as Google Gemini API

    User->>UI: Type message & press Enter
    UI->>UI: Append user message to state & localStorage
    UI->>UI: Create AbortController & show TypingIndicator
    UI->>API: POST /api/chat/stream { messages }
    API->>API: Validate ChatRequest (Pydantic)
    API->>GS: stream_reply(messages)
    GS->>LLM: aio.models.generate_content_stream(...)

    loop For each streamed chunk
        LLM-->>GS: Text chunk
        GS-->>API: yield (chunk_text, model_name)
        API-->>UI: data: {"delta": "...", "model": "..."}
        UI->>UI: Hide TypingIndicator & append delta to AI bubble
    end

    API-->>UI: data: {"done": true, "model": "..."}
    UI->>UI: Record responseTimeMs & persist to localStorage
    UI-->>User: Rendered Markdown + syntax-highlighted code
```

> If the user clicks **Stop generating**, `AbortController.abort()` immediately terminates the fetch stream and keeps the partial response already received in the conversation.

### 2. Smart Title Generation Flow (`POST /api/title`)

```mermaid
flowchart LR
    A["First message sent"] --> B["Set instant fallback title (first 40 chars)"]
    A --> C["Fire background POST /api/title"]
    C --> D["Gemini generates 3-5 word title"]
    D --> E{"User already renamed manually?"}
    E -- "No" --> F["Update sidebar title seamlessly"]
    E -- "Yes" --> G["Keep user's custom title"]
    C -. "On error" .-> H["Silently keep fallback title"]
```

### 3. Edit & Resend / Regenerate Flow

```mermaid
flowchart TD
    A["User clicks Edit & resend or Regenerate"] --> B["Truncate history at target index"]
    B --> C["Replace user message (if editing) or keep last user prompt (if regenerating)"]
    C --> D["Persist truncated history to localStorage"]
    D --> E["Stream new response via POST /api/chat/stream"]
```

---

## Frontend Component Architecture

```mermaid
flowchart TD
    Main["main.tsx (imports github-dark.css & index.css)"] --> App["App.tsx (conversations, theme, shortcuts, streaming)"]
    App --> Sidebar["Sidebar.tsx (New Chat, Search, Pinned/Recent, Rename, Pin, Delete)"]
    App --> Header["Header.tsx (Title, Model Pill, Theme Toggle, Clear Chat)"]
    App --> Welcome["WelcomeScreen.tsx (Empty state & quick-start prompts)"]
    App --> Message["ChatMessage.tsx (Markdown, rehype-highlight, Copy, Edit, Regenerate, Word/Time badge)"]
    App --> Typing["TypingIndicator.tsx (Animated dots before first token)"]
    App --> Error["ErrorBanner.tsx (Error message, Retry, Dismiss)"]
    App --> ScrollBtn["Floating Scroll-to-Bottom Button"]
    App --> Input["ChatInput.tsx (Auto-resize textarea, Send / Stop button)"]
```

---

## Project Structure

```text
Chatbot/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py           # Typed settings loaded from backend/.env
│   │   ├── gemini_service.py   # Async Google Gemini SDK client (generate, stream, title, error map)
│   │   ├── main.py             # FastAPI app, CORS, lifespan, REST & SSE routes
│   │   └── schemas.py          # Pydantic v2 request/response models
│   ├── .env.example            # Backend env template (copy to backend/.env)
│   ├── requirements.txt        # Python dependencies
│   └── run.py                  # Convenience Uvicorn runner
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatInput.tsx       # Auto-resizing composer + Send / Stop toggle
│   │   │   ├── ChatMessage.tsx     # Markdown + syntax highlight + message actions + metrics
│   │   │   ├── ErrorBanner.tsx     # Dismissible error alert with Retry action
│   │   │   ├── Header.tsx          # Chat title, model badge, theme toggle, clear button
│   │   │   ├── Sidebar.tsx         # Search, Pinned/Recent lists, Pin/Rename/Delete
│   │   │   ├── TypingIndicator.tsx # Subtle animated loading dots
│   │   │   └── WelcomeScreen.tsx   # Greeting & quick-start prompt cards
│   │   ├── services/
│   │   │   └── api.ts              # Axios instance, SSE stream reader, health & title calls
│   │   ├── types/
│   │   │   └── chat.ts             # Shared TypeScript interfaces
│   │   ├── App.tsx                 # Root state, streaming, shortcuts, scroll logic, theme
│   │   ├── index.css               # Tailwind directives + light/dark Markdown styles
│   │   ├── main.tsx                # React root & highlight.js theme import
│   │   └── vite-env.d.ts           # Vite env typing
│   ├── .env.example            # Frontend env template
│   ├── index.html              # HTML shell + pre-mount theme script
│   ├── package.json            # Frontend dependencies & scripts
│   ├── postcss.config.js
│   ├── tailwind.config.js      # Custom navy/accent palette + darkMode: 'class'
│   ├── tsconfig.json
│   └── vite.config.ts          # Dev server + /api -> 127.0.0.1:8000 proxy
├── .env.example                # Combined reference template
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites
- **Python** `3.10+`
- **Node.js** `18+` and **npm**
- A **Google Gemini API key** from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone the Repository
```bash
git clone https://github.com/<your-username>/<your-repo>.git
cd Chatbot
```

### 2. Start the Backend (FastAPI)

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Edit `backend/.env` and add your Gemini API key:
```env
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-3.1-flash-lite
```

Launch the FastAPI server:
```bash
uvicorn app.main:app --reload --port 8000
```
*(Or run `python run.py`.)*

- Backend API: `http://127.0.0.1:8000`
- Interactive Swagger Docs: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/api/health`

### 3. Start the Frontend (React + Vite)

Open a **second** terminal:
```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

> In local development, Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`, so no extra CORS or URL setup is required.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | *(required)* | Your Google Gemini API key from Google AI Studio |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Gemini model ID used for chat & title generation |
| `SYSTEM_PROMPT` | NovaChat default prompt | System instruction sent with every chat request |
| `CORS_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Comma-separated allowed browser origins |
| `HOST` | `0.0.0.0` | Server bind host (used by `run.py`) |
| `PORT` | `8000` | Server bind port (used by `run.py`) |

### Frontend (`frontend/.env`, optional)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `VITE_API_URL` | *(empty — uses Vite proxy)* | Set to your deployed backend origin in production (e.g., `https://api.example.com`) |

---

## API Reference

### `GET /api/health`
Check backend readiness and Gemini configuration status.

**Response `200 OK`:**
```json
{
  "status": "ok",
  "model": "gemini-3.1-flash-lite",
  "gemini_configured": true
}
```

### `POST /api/chat/stream`
Stream AI-generated tokens using Server-Sent Events (`text/event-stream`).

**Request:**
```json
{
  "messages": [
    { "role": "user", "content": "Explain async/await in Python briefly." }
  ]
}
```

**SSE Event Stream:**
```text
data: {"delta": "In Python, `async` and `await` ", "model": "gemini-3.1-flash-lite"}

data: {"delta": "let you write non-blocking code...", "model": "gemini-3.1-flash-lite"}

data: {"done": true, "model": "gemini-3.1-flash-lite"}
```

If an error occurs mid-stream:
```text
data: {"error": "Gemini rate limit or quota exceeded. Please try again shortly.", "status": 429}
```

### `POST /api/chat`
Non-streaming chat endpoint. Accepts either a `messages` array or a single `message` string.

**Request:**
```json
{
  "messages": [
    { "role": "user", "content": "Hello!" }
  ]
}
```

**Response `200 OK`:**
```json
{
  "reply": "Hello! How can I help you today?",
  "model": "gemini-3.1-flash-lite"
}
```

### `POST /api/title`
Generate a concise 3–5 word title for a new conversation from the first user message.

**Request:**
```json
{
  "message": "Explain how async/await works in Python with a short example."
}
```

**Response `200 OK`:**
```json
{
  "title": "Python Async Await Explained"
}
```

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Enter` | Send message |
| `Shift + Enter` | Insert a new line |
| `Ctrl + K` / `Cmd + K` | Open sidebar & focus chat search |
| `Ctrl + Shift + O` / `Cmd + Shift + O` | Start a new chat |
| `Escape` | Cancel inline message edit or chat rename |

---

## Error Handling

| HTTP Status | Cause | User-Facing Message |
| :--- | :--- | :--- |
| `400` | Invalid request / rejected input | Clear validation or model input message |
| `401` / `403` | Invalid or unauthorized API key | Prompts checking `GEMINI_API_KEY` in `backend/.env` |
| `404` | Model ID not found | Prompts checking `GEMINI_MODEL` in `backend/.env` |
| `422` | Empty or malformed request body | FastAPI / Pydantic validation details |
| `429` | Quota or rate limit exceeded | Suggests retrying shortly |
| `503` | `GEMINI_API_KEY` missing on server | Explains how to configure `backend/.env` |
| `504` | Upstream timeout | Suggests retrying the prompt |
| `500` / `502` | Unexpected or upstream error | Safe generic message without leaking secrets |

---

## Security & Production Notes

- Never commit `.env` files. `.gitignore` already excludes `.env`, `backend/.env`, `frontend/.env`, `.venv/`, `node_modules/`, `dist/`, `__pycache__/`, and `*.tsbuildinfo`.
- Never place `GEMINI_API_KEY` in frontend code or `VITE_*` variables (all `VITE_*` values are embedded in client bundles).
- Before exposing publicly, consider adding:
  - Per-IP rate limiting (e.g., `slowapi`) to protect your Gemini quota
  - Authentication and database-backed conversation storage (e.g., SQLite / PostgreSQL)
  - Strict `CORS_ORIGINS` restricted to your production frontend domain

---

## Production Build & Deployment

Build the static frontend bundle:
```bash
cd frontend
npm run build
```

Optimized assets are emitted to `frontend/dist/`.

**Suggested deployment split:**
- **Frontend (`frontend/`):** Vercel, Netlify, or Cloudflare Pages — set `VITE_API_URL` to your backend URL.
- **Backend (`backend/`):** Render, Railway, or Fly.io — set `GEMINI_API_KEY`, `GEMINI_MODEL`, and `CORS_ORIGINS` in the platform's environment variables, and run:
  ```bash
  uvicorn app.main:app --host 0.0.0.0 --port $PORT
  ```

---

<div align="center">

Built with **React**, **TypeScript**, **Tailwind CSS**, **FastAPI**, and **Google Gemini**.

</div>
