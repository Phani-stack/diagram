"""One-off migration: copy existing SQLite data into MongoDB Cloud.

Run from the ``server/`` directory:

    python migrate_to_mongo.py

It is safe to run multiple times (upserts by id / user_id).
"""
from __future__ import annotations

import sqlite3
from pathlib import Path

from app.db import get_db, init_db

DB_CANDIDATES = [
    Path(__file__).resolve().parent / "data" / "app.db",
    Path(__file__).resolve().parent.parent / "data" / "app.db",
]


def find_sqlite() -> Path | None:
    for path in DB_CANDIDATES:
        if path.is_file():
            return path
    return None


def main() -> None:
    path = find_sqlite()
    if path is None:
        print("No SQLite database found; nothing to migrate.")
        return
    print(f"Migrating from {path}")
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    db = get_db()
    init_db()

    def rows(table: str) -> list[sqlite3.Row]:
        try:
            return conn.execute(f"SELECT * FROM {table}").fetchall()
        except sqlite3.OperationalError:
            return []

    for r in rows("users"):
        db["users"].update_one(
            {"id": r["id"]},
            {
                "$set": {
                    "id": r["id"],
                    "email": r["email"],
                    "password_hash": r["password_hash"],
                    "created_at": r["created_at"],
                }
            },
            upsert=True,
        )

    for r in rows("user_settings"):
        db["user_settings"].update_one(
            {"user_id": r["user_id"]},
            {
                "$set": {
                    "id": r["id"],
                    "user_id": r["user_id"],
                    "provider": r["provider"],
                    "model": r["model"],
                    "api_key_encrypted": r["api_key_encrypted"],
                }
            },
            upsert=True,
        )

    for r in rows("provider_configs"):
        db["provider_configs"].update_one(
            {"id": r["id"]},
            {
                "$set": {
                    "id": r["id"],
                    "user_id": r["user_id"],
                    "provider": r["provider"],
                    "model": r["model"],
                    "api_key_encrypted": r["api_key_encrypted"],
                    "created_at": r["created_at"],
                }
            },
            upsert=True,
        )

    for r in rows("workspaces"):
        db["workspaces"].update_one(
            {"user_id": r["user_id"]},
            {
                "$set": {
                    "id": r["id"],
                    "user_id": r["user_id"],
                    "data": r["data"],
                    "updated_at": r["updated_at"],
                }
            },
            upsert=True,
        )

    # Keep auto-increment counters ahead of migrated ids.
    for name, table in (
        ("users", "users"),
        ("user_settings", "user_settings"),
        ("provider_configs", "provider_configs"),
        ("workspaces", "workspaces"),
    ):
        top = db[table].find_one(sort=[("id", -1)])
        if top and top.get("id") is not None:
            db["counters"].update_one(
                {"_id": name}, {"$max": {"seq": int(top["id"])}}, upsert=True
            )

    conn.close()
    print("Migration complete.")


if __name__ == "__main__":
    main()
