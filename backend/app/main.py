"""FastAPI application entry point for NovaChat."""

import json
import logging
from contextlib import asynccontextmanager
from typing import AsyncIterator

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse

from .config import Settings, get_settings
from .gemini_service import GeminiService, GeminiServiceError
from .schemas import (
    ChatRequest,
    ChatResponse,
    HealthResponse,
    TitleRequest,
    TitleResponse,
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    app.state.gemini_service = GeminiService(settings)
    if settings.is_gemini_configured:
        logger.info("NovaChat backend started with Gemini model '%s'.", settings.gemini_model)
    else:
        logger.warning(
            "GEMINI_API_KEY is not configured. Copy backend/.env.example to backend/.env and add your key."
        )
    yield


def get_gemini_service(request: Request) -> GeminiService:
    return request.app.state.gemini_service


settings = get_settings()

app = FastAPI(
    title="NovaChat API",
    description="FastAPI backend connecting the NovaChat React UI to the Google Gemini API.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.exception_handler(GeminiServiceError)
async def gemini_error_handler(_: Request, exc: GeminiServiceError) -> JSONResponse:
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.get("/", tags=["Meta"])
async def root() -> dict[str, str]:
    return {"service": "NovaChat API", "docs": "/docs", "health": "/api/health"}


@app.get("/api/health", response_model=HealthResponse, tags=["Meta"])
async def health_check(cfg: Settings = Depends(get_settings)) -> HealthResponse:
    return HealthResponse(
        status="ok",
        model=cfg.gemini_model,
        gemini_configured=cfg.is_gemini_configured,
    )


@app.post("/api/chat", response_model=ChatResponse, tags=["Chat"])
async def chat(
    payload: ChatRequest,
    service: GeminiService = Depends(get_gemini_service),
) -> ChatResponse:
    """Accept user messages and return an AI-generated reply from Google Gemini."""
    messages = payload.normalized_messages()
    if not messages or messages[-1].role != "user":
        raise HTTPException(
            status_code=400,
            detail="The conversation must end with a non-empty user message.",
        )

    reply, model = await service.generate_reply(messages)
    return ChatResponse(reply=reply, model=model)


@app.post("/api/chat/stream", tags=["Chat"])
async def chat_stream(
    payload: ChatRequest,
    service: GeminiService = Depends(get_gemini_service),
) -> StreamingResponse:
    """Stream AI-generated tokens from Google Gemini using Server-Sent Events."""
    messages = payload.normalized_messages()
    if not messages or messages[-1].role != "user":
        raise HTTPException(
            status_code=400,
            detail="The conversation must end with a non-empty user message.",
        )

    async def event_generator() -> AsyncIterator[str]:
        model_name: str | None = None
        sent_any = False
        try:
            async for chunk_text, chunk_model in service.stream_reply(messages):
                sent_any = True
                model_name = chunk_model
                data = json.dumps({"delta": chunk_text, "model": chunk_model})
                yield f"data: {data}\n\n"
            if not sent_any:
                err = json.dumps(
                    {
                        "error": "The Gemini model returned an empty response. Please try again."
                    }
                )
                yield f"data: {err}\n\n"
            else:
                done = json.dumps({"done": True, "model": model_name})
                yield f"data: {done}\n\n"
        except GeminiServiceError as exc:
            err = json.dumps({"error": exc.message, "status": exc.status_code})
            yield f"data: {err}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/title", response_model=TitleResponse, tags=["Chat"])
async def generate_title(
    payload: TitleRequest,
    service: GeminiService = Depends(get_gemini_service),
) -> TitleResponse:
    """Generate a concise 3-5 word title for a new conversation."""
    cleaned = payload.message.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Message cannot be blank.")
    title = await service.generate_title(cleaned)
    return TitleResponse(title=title)
