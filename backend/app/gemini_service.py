"""Service wrapper around the official Google GenAI (Gemini) Python SDK."""

import logging
from typing import AsyncIterator, List

from google import genai
from google.genai import types
from google.genai.errors import APIError

from .config import Settings
from .schemas import Message

logger = logging.getLogger(__name__)


class GeminiServiceError(Exception):
    """Raised when a Gemini API request fails, with a safe HTTP status code and message."""

    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


class GeminiService:
    """Handles chat generation using the Google Gemini API."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._client = (
            genai.Client(
                api_key=settings.gemini_api_key.strip(),
                http_options=types.HttpOptions(
                    timeout=int(settings.request_timeout_seconds * 1000)
                ),
            )
            if settings.is_gemini_configured
            else None
        )

    def _build_request(
        self, messages: List[Message]
    ) -> tuple[List[types.Content], types.GenerateContentConfig]:
        contents: List[types.Content] = []
        for msg in messages:
            if msg.role == "user":
                contents.append(
                    types.Content(
                        role="user",
                        parts=[types.Part.from_text(text=msg.content)],
                    )
                )
            elif msg.role == "assistant":
                contents.append(
                    types.Content(
                        role="model",
                        parts=[types.Part.from_text(text=msg.content)],
                    )
                )
        config = types.GenerateContentConfig(
            system_instruction=self._settings.system_prompt,
        )
        return contents, config

    def _map_api_error(self, exc: APIError) -> GeminiServiceError:
        code = exc.code or 502
        logger.warning("Gemini API error (status %s): %s", code, exc)
        if code in (401, 403):
            return GeminiServiceError(
                status_code=401,
                message="Invalid or unauthorized Gemini API key. Please check GEMINI_API_KEY in backend/.env.",
            )
        if code == 429:
            return GeminiServiceError(
                status_code=429,
                message="Gemini rate limit or quota exceeded. Please try again shortly.",
            )
        if code == 400:
            return GeminiServiceError(
                status_code=400,
                message="The request was rejected by the Gemini API. Check your model name and input.",
            )
        if code == 404:
            return GeminiServiceError(
                status_code=404,
                message=f"Gemini model '{self._settings.gemini_model}' was not found. Check GEMINI_MODEL in backend/.env.",
            )
        if code == 504:
            return GeminiServiceError(
                status_code=504,
                message="The Gemini API took too long to respond. Please try again.",
            )
        return GeminiServiceError(
            status_code=502,
            message=f"Gemini API returned an error (HTTP {code}).",
        )

    def _ensure_client(self) -> genai.Client:
        if self._client is None:
            raise GeminiServiceError(
                status_code=503,
                message=(
                    "Gemini API key is not configured on the server. "
                    "Set GEMINI_API_KEY in backend/.env and restart the backend."
                ),
            )
        return self._client

    async def generate_reply(self, messages: List[Message]) -> tuple[str, str]:
        """Send conversation messages to Gemini and return (reply_text, model_name)."""
        client = self._ensure_client()
        contents, config = self._build_request(messages)

        try:
            response = await client.aio.models.generate_content(
                model=self._settings.gemini_model,
                contents=contents,
                config=config,
            )
        except APIError as exc:
            raise self._map_api_error(exc) from exc
        except Exception as exc:
            logger.exception("Unexpected error communicating with Gemini API")
            raise GeminiServiceError(
                status_code=500,
                message="An unexpected server error occurred while generating a response.",
            ) from exc

        text = response.text if response else None
        if not text or not text.strip():
            raise GeminiServiceError(
                status_code=502,
                message="The Gemini model returned an empty response. Please try again.",
            )

        return text.strip(), response.model_version or self._settings.gemini_model

    async def stream_reply(
        self, messages: List[Message]
    ) -> AsyncIterator[tuple[str, str]]:
        """Stream reply chunks from Gemini as (text_chunk, model_name) tuples."""
        client = self._ensure_client()
        contents, config = self._build_request(messages)

        try:
            stream = await client.aio.models.generate_content_stream(
                model=self._settings.gemini_model,
                contents=contents,
                config=config,
            )
            async for chunk in stream:
                text = getattr(chunk, "text", None)
                if text:
                    model_name = (
                        getattr(chunk, "model_version", None)
                        or self._settings.gemini_model
                    )
                    yield text, model_name
        except APIError as exc:
            raise self._map_api_error(exc) from exc
        except Exception as exc:
            logger.exception("Unexpected error streaming from Gemini API")
            raise GeminiServiceError(
                status_code=500,
                message="An unexpected server error occurred while streaming a response.",
            ) from exc

    async def generate_title(self, user_message: str) -> str:
        """Generate a concise 3-5 word conversation title from the first user message."""
        client = self._ensure_client()
        prompt = (
            "Generate a concise, clear title of 3 to 5 words for a chat that starts with this message. "
            "Return ONLY the title text with no quotes, no trailing period, and no markdown.\n\n"
            f"Message: {user_message[:600]}"
        )
        try:
            response = await client.aio.models.generate_content(
                model=self._settings.gemini_model,
                contents=prompt,
            )
            title = (response.text or "").strip().strip('"\'.,:;!?')
            # Collapse whitespace and limit length
            title = " ".join(title.split())
            return title[:60] if title else user_message[:40].strip()
        except APIError as exc:
            logger.warning("Failed to auto-generate title (status %s): %s", exc.code, exc)
            raise self._map_api_error(exc) from exc
        except Exception as exc:
            logger.warning("Unexpected error generating title: %s", exc)
            raise GeminiServiceError(
                status_code=500,
                message="Unable to generate a conversation title.",
            ) from exc
