"""MongoDB Cloud connection, auto-increment ids and index setup.

The connection string is hardcoded (with an env override) so data persists in
MongoDB Atlas across code deploys instead of the ephemeral Vercel filesystem.
"""
from __future__ import annotations

import os

from pymongo import ASCENDING, MongoClient, ReturnDocument
from pymongo.database import Database

MONGODB_URI = os.getenv(
    "MONGODB_URI",
    "mongodb+srv://twodimensionally_db_user:MM1ireY0ob1qtZvS@diagram.uo32wom.mongodb.net/?retryWrites=true&w=majority",
)
MONGODB_DB = os.getenv("MONGODB_DB", "diagram")

_client: MongoClient | None = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(
            MONGODB_URI,
            serverSelectionTimeoutMS=15000,
            connectTimeoutMS=15000,
            tz_aware=True,
        )
    return _client


def get_db() -> Database:
    return get_client()[MONGODB_DB]


def next_id(name: str) -> int:
    """Atomically increments and returns the next integer id for a collection."""
    doc = get_db()["counters"].find_one_and_update(
        {"_id": name},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return int(doc["seq"])


def init_db() -> None:
    """Create the indexes the app relies on (idempotent)."""
    db = get_db()
    db["users"].create_index([("email", ASCENDING)], unique=True)
    db["users"].create_index([("id", ASCENDING)], unique=True)
    db["user_settings"].create_index([("user_id", ASCENDING)], unique=True)
    db["provider_configs"].create_index([("user_id", ASCENDING)])
    db["provider_configs"].create_index([("id", ASCENDING)], unique=True)
    db["workspaces"].create_index([("user_id", ASCENDING)], unique=True)
    db["shares"].create_index([("token", ASCENDING)], unique=True)
    db["shares"].create_index([("user_id", ASCENDING)])
