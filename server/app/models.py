"""Lightweight document models.

MongoDB stores plain dicts; these dataclasses give the routes typed objects
without pulling in an ORM.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime


@dataclass
class UserSettings:
    id: int
    user_id: int
    provider: str = "groq"
    model: str = ""
    api_key_encrypted: str = ""


@dataclass
class User:
    id: int
    email: str
    password_hash: str
    settings: UserSettings | None = None


@dataclass
class ProviderConfig:
    id: int
    user_id: int
    provider: str
    model: str
    api_key_encrypted: str
    created_at: datetime | None = None


@dataclass
class Workspace:
    id: int
    user_id: int
    data: str


@dataclass
class Share:
    id: int
    user_id: int
    token: str
    data: str
    page_id: str = ""
    created_at: datetime | None = None
    expires_at: datetime | None = None
