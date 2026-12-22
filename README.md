# NovaChat — Modern AI Chatbot Web Application

A clean, modern, full-stack AI chatbot web application inspired by ChatGPT-style interfaces. Built with **React + TypeScript + Tailwind CSS** on the frontend and **Python + FastAPI + Google Gemini API** on the backend.

## Features

- Premium dark navy & blue minimal UI with subtle animations
- Responsive desktop & mobile layout with collapsible sidebar
- Multi-turn conversation history persisted in `localStorage`
- **New Chat** button and **Clear chat** button
- Welcome screen with quick-start prompt suggestions
- **Enter** to send (`Shift + Enter` for a new line)
- Typing/loading indicator while waiting for AI responses
- Full Markdown rendering for AI responses (GFM tables, lists, links, blockquotes, inline code, and fenced code blocks with one-click copy)
- Graceful error handling with inline banner and retry button
- Secure backend architecture: Gemini API key stays exclusively in backend environment variables

## Project Structure

```text
Chatbot/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py           # Environment settings (Pydantic Settings)
│   │   ├── main.py             # FastAPI app, CORS, routes (/api/health, /api/chat)
│   │   ├── gemini_service.py   # Google Gemini API client & error mapping
│   │   └── schemas.py          # Request/response Pydantic models
│   ├── .env.example
│   ├── requirements.txt
│   └── run.py                  # Convenience server runner
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── ChatInput.tsx
│   │   │   ├── ChatMessage.tsx
│   │   │   ├── ErrorBanner.tsx
│   │   │   ├── Header.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── TypingIndicator.tsx
│   │   │   └── WelcomeScreen.tsx
│   │   ├── services/
│   │   │   └── api.ts          # Axios client & error helper
│   │   ├── types/
│   │   │   └── chat.ts
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
├── .env.example
├── .gitignore
└── README.md
```

## Prerequisites

- **Python** 3.10+ (tested on Python 3.13)
- **Node.js** 18+ and **npm** (tested on Node v22)
- A **Google Gemini API key**

---

## Quick Start

### 1. Start the Backend (FastAPI)

Open a terminal in the `backend/` folder:

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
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
GEMINI_API_KEY=your-actual-key-here
GEMINI_MODEL=gemini-3.1-flash-lite
```

Run the backend server:
```bash
uvicorn app.main:app --reload --port 8000
```
*(Or simply run `python run.py`.)*

- API base URL: `http://127.0.0.1:8000`
- Interactive Swagger docs: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/api/health`

### 2. Start the Frontend (React + Vite)

Open a **second** terminal in the `frontend/` folder:

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser.

> In local development, Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`. If your backend runs on a different URL or port, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_URL`.

---

## API Reference

### `GET /api/health`
Returns server status, configured model, and whether `GEMINI_API_KEY` is set.

```json
{
  "status": "ok",
  "model": "gemini-3.1-flash-lite",
  "gemini_configured": true
}
```

### `POST /api/chat`
Accepts either a conversation array (`messages`) or a single message string (`message`).

**Request:**
```json
{
  "messages": [
    { "role": "user", "content": "Hello! What can you help me with?" }
  ]
}
```

**Response:**
```json
{
  "reply": "Hi! I'm NovaChat. I can help answer questions, write code, brainstorm ideas, and more.",
  "model": "gpt-4o-mini"
}
```

## Production Build

```bash
cd frontend
npm run build
```

This compiles TypeScript and outputs optimized static assets to `frontend/dist/`.
