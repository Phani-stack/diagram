"""Pydantic request/response schemas."""
from __future__ import annotations

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, EmailStr, Field

ProviderId = Literal[
    "groq",
    "openai",
    "anthropic",
    "google",
    "mistral",
    "deepseek",
    "together",
    "fireworks",
    "openrouter",
    "xai",
    "perplexity",
    "ollama",
]


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    email: EmailStr

    class Config:
        from_attributes = True


class SettingsIn(BaseModel):
    provider: ProviderId
    model: str = ""
    # Omit or leave empty to keep the existing key.
    api_key: str | None = None


class SettingsOut(BaseModel):
    provider: ProviderId
    model: str
    has_api_key: bool
    api_key_masked: str


class ProviderConfigIn(BaseModel):
    provider: ProviderId
    model: str = ""
    api_key: str | None = None


class ProviderConfigOut(BaseModel):
    id: int
    provider: ProviderId
    model: str
    has_api_key: bool
    api_key_masked: str
    active: bool


class ModelInfo(BaseModel):
    id: str
    label: str


class WorkspaceIn(BaseModel):
    data: dict[str, Any]


class WorkspaceOut(BaseModel):
    data: dict[str, Any]


class ShareCreate(BaseModel):
    data: dict[str, Any]
    page_id: str = ""
    expires_in_minutes: int | None = None


class ShareOut(BaseModel):
    id: int
    token: str
    url: str
    page_id: str = ""
    created_at: datetime | None = None
    expires_at: datetime | None = None


class ShareDataOut(BaseModel):
    data: dict[str, Any]


class ProviderInfo(BaseModel):
    id: ProviderId
    label: str
    models: list[str]


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str


class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=1)
    history: list[ChatMessage] = Field(default_factory=list)
    canvas_summary: str = ""


class GenerateResponse(BaseModel):
    result: dict[str, Any]
