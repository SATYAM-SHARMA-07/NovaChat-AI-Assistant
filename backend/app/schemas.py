"""Pydantic schemas for chat requests and responses."""

from typing import List, Literal, Optional

from pydantic import BaseModel, Field, model_validator


class Message(BaseModel):
    """A single message in the conversation."""

    role: Literal["user", "assistant", "system"]
    content: str = Field(..., min_length=1, max_length=16000)


class ChatRequest(BaseModel):
    """Request payload accepted by POST /api/chat.

    Supports either:
    - `messages`: full conversation history ending with the latest user message.
    - `message`: a single user message string (convenience shorthand).
    """

    messages: Optional[List[Message]] = Field(default=None, max_length=100)
    message: Optional[str] = Field(default=None, min_length=1, max_length=16000)

    @model_validator(mode="after")
    def validate_payload(self) -> "ChatRequest":
        if not self.messages and not self.message:
            raise ValueError("Either 'messages' or 'message' must be provided.")
        if self.messages is not None:
            for msg in self.messages:
                if not msg.content.strip():
                    raise ValueError("Message content cannot be blank.")
        if self.message is not None and not self.message.strip():
            raise ValueError("Message cannot be blank.")
        return self

    def normalized_messages(self) -> List[Message]:
        """Return a normalized list of non-empty conversation messages."""
        if self.messages:
            return [
                Message(role=msg.role, content=msg.content.strip())
                for msg in self.messages
                if msg.role in ("user", "assistant")
            ]
        assert self.message is not None
        return [Message(role="user", content=self.message.strip())]


class ChatResponse(BaseModel):
    """Response payload returned by POST /api/chat."""

    reply: str
    model: str


class HealthResponse(BaseModel):
    """Response payload returned by GET /api/health."""

    status: str
    model: str
    gemini_configured: bool


class TitleRequest(BaseModel):
    """Request payload accepted by POST /api/title."""

    message: str = Field(..., min_length=1, max_length=2000)


class TitleResponse(BaseModel):
    """Response payload returned by POST /api/title."""

    title: str
