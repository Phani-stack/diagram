"""MongoDB data-access helpers used by the routers."""
from __future__ import annotations

import json
import secrets
from datetime import datetime, timezone
from typing import Any

from .db import get_db, next_id
from .models import ProviderConfig, Share, User, UserSettings, Workspace


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _user_from_doc(doc: dict[str, Any] | None) -> User | None:
    if not doc:
        return None
    return User(
        id=int(doc["id"]),
        email=doc["email"],
        password_hash=doc.get("password_hash", ""),
        settings=None,
    )


def get_user_by_email(email: str) -> User | None:
    return _user_from_doc(get_db()["users"].find_one({"email": email.lower()}))


def get_user_by_id(user_id: int) -> User | None:
    return _user_from_doc(get_db()["users"].find_one({"id": int(user_id)}))


def create_user(email: str, password_hash: str) -> User:
    user_id = next_id("users")
    doc = {
        "id": user_id,
        "email": email.lower(),
        "password_hash": password_hash,
        "created_at": _now(),
    }
    get_db()["users"].insert_one(doc)
    return User(id=user_id, email=doc["email"], password_hash=password_hash)


def get_settings(user_id: int) -> UserSettings:
    db = get_db()
    doc = db["user_settings"].find_one({"user_id": int(user_id)})
    if doc is None:
        settings_id = next_id("user_settings")
        doc = {
            "id": settings_id,
            "user_id": int(user_id),
            "provider": "groq",
            "model": "",
            "api_key_encrypted": "",
        }
        db["user_settings"].insert_one(doc)
    return UserSettings(
        id=int(doc["id"]),
        user_id=int(doc["user_id"]),
        provider=doc.get("provider", "groq"),
        model=doc.get("model", ""),
        api_key_encrypted=doc.get("api_key_encrypted", ""),
    )


def update_settings(
    user_id: int,
    provider: str,
    model: str,
    api_key_encrypted: str | None = None,
) -> UserSettings:
    get_settings(user_id)  # ensure the document exists
    patch: dict[str, Any] = {"provider": provider, "model": model}
    if api_key_encrypted is not None:
        patch["api_key_encrypted"] = api_key_encrypted
    get_db()["user_settings"].update_one({"user_id": int(user_id)}, {"$set": patch})
    return get_settings(user_id)


def _config_from_doc(doc: dict[str, Any]) -> ProviderConfig:
    return ProviderConfig(
        id=int(doc["id"]),
        user_id=int(doc["user_id"]),
        provider=doc["provider"],
        model=doc.get("model", ""),
        api_key_encrypted=doc.get("api_key_encrypted", ""),
        created_at=doc.get("created_at"),
    )


def list_configs(user_id: int) -> list[ProviderConfig]:
    docs = get_db()["provider_configs"].find({"user_id": int(user_id)}).sort("created_at", 1)
    return [_config_from_doc(d) for d in docs]


def get_config(config_id: int, user_id: int) -> ProviderConfig | None:
    doc = get_db()["provider_configs"].find_one(
        {"id": int(config_id), "user_id": int(user_id)}
    )
    return _config_from_doc(doc) if doc else None


def create_config(
    user_id: int, provider: str, model: str, api_key_encrypted: str
) -> ProviderConfig:
    config_id = next_id("provider_configs")
    doc = {
        "id": config_id,
        "user_id": int(user_id),
        "provider": provider,
        "model": model,
        "api_key_encrypted": api_key_encrypted,
        "created_at": _now(),
    }
    get_db()["provider_configs"].insert_one(doc)
    return _config_from_doc(doc)


def update_config(
    config_id: int,
    user_id: int,
    provider: str,
    model: str,
    api_key_encrypted: str | None = None,
) -> ProviderConfig | None:
    patch: dict[str, Any] = {"provider": provider, "model": model}
    if api_key_encrypted is not None:
        patch["api_key_encrypted"] = api_key_encrypted
    get_db()["provider_configs"].update_one(
        {"id": int(config_id), "user_id": int(user_id)}, {"$set": patch}
    )
    return get_config(config_id, user_id)


def delete_config(config_id: int, user_id: int) -> bool:
    res = get_db()["provider_configs"].delete_one(
        {"id": int(config_id), "user_id": int(user_id)}
    )
    return res.deleted_count > 0


def get_workspace(user_id: int) -> Workspace | None:
    doc = get_db()["workspaces"].find_one({"user_id": int(user_id)})
    if not doc:
        return None
    return Workspace(id=int(doc["id"]), user_id=int(doc["user_id"]), data=doc.get("data", ""))


def save_workspace(user_id: int, data: str) -> Workspace:
    db = get_db()
    existing = db["workspaces"].find_one({"user_id": int(user_id)})
    if existing is None:
        ws_id = next_id("workspaces")
        db["workspaces"].insert_one(
            {"id": ws_id, "user_id": int(user_id), "data": data, "updated_at": _now()}
        )
        return Workspace(id=ws_id, user_id=int(user_id), data=data)
    db["workspaces"].update_one(
        {"user_id": int(user_id)}, {"$set": {"data": data, "updated_at": _now()}}
    )
    return Workspace(id=int(existing["id"]), user_id=int(user_id), data=data)


# ------------------------------------------------------------------ shares

def create_share(
    user_id: int,
    data: str,
    page_id: str = "",
    expires_at: datetime | None = None,
) -> Share:
    db = get_db()
    # One link per page: reuse the existing share for this page instead of
    # piling up duplicates on every click.
    if page_id:
        existing = db["shares"].find_one({"user_id": int(user_id), "page_id": page_id})
        if existing is not None:
            db["shares"].update_one(
                {"id": int(existing["id"])},
                {"$set": {"data": data, "expires_at": expires_at, "updated_at": _now()}},
            )
            return Share(
                id=int(existing["id"]),
                user_id=int(user_id),
                token=existing["token"],
                data=data,
                page_id=page_id,
                created_at=existing.get("created_at"),
                expires_at=expires_at,
            )
    share_id = next_id("shares")
    token = secrets.token_urlsafe(24)
    doc = {
        "id": share_id,
        "user_id": int(user_id),
        "page_id": page_id,
        "token": token,
        "data": data,
        "created_at": _now(),
        "expires_at": expires_at,
    }
    db["shares"].insert_one(doc)
    return Share(
        id=share_id,
        user_id=int(user_id),
        token=token,
        data=data,
        page_id=page_id,
        created_at=doc["created_at"],
        expires_at=doc.get("expires_at"),
    )


def _live_share_data(user_id: int, page_id: str) -> str | None:
    """Builds share data from the owner's current workspace so the link always
    reflects the latest saved page content (no manual "update" needed)."""
    ws = get_workspace(user_id)
    if ws is None or not ws.data:
        return None
    try:
        workspace = json.loads(ws.data)
    except json.JSONDecodeError:
        return None
    nodes = workspace.get("nodes")
    if not isinstance(nodes, list):
        return None
    page = next(
        (
            n
            for n in nodes
            if isinstance(n, dict) and n.get("id") == page_id and n.get("type") == "file"
        ),
        None,
    )
    if page is None:
        return None
    data = {
        "nodes": [page],
        "activeFileId": page_id,
        "elements": page.get("elements", []),
        "viewBackgroundColor": workspace.get("viewBackgroundColor", "#ffffff"),
        "gridEnabled": workspace.get("gridEnabled", True),
    }
    return json.dumps(data)


def get_share_by_token(token: str) -> Share | None:
    db = get_db()
    doc = db["shares"].find_one({"token": token})
    if not doc:
        return None
    if doc.get("expires_at") and doc["expires_at"] < _now():
        return None
    share = Share(
        id=int(doc["id"]),
        user_id=int(doc["user_id"]),
        token=doc["token"],
        data=doc.get("data", ""),
        page_id=doc.get("page_id", ""),
        created_at=doc.get("created_at"),
        expires_at=doc.get("expires_at"),
    )
    # Prefer live page content; fall back to the stored snapshot.
    if share.page_id:
        live = _live_share_data(share.user_id, share.page_id)
        if live is not None:
            share.data = live
    return share


def delete_share(share_id: int, user_id: int) -> bool:
    res = get_db()["shares"].delete_one({"id": int(share_id), "user_id": int(user_id)})
    return res.deleted_count > 0


def list_shares(user_id: int) -> list[Share]:
    docs = get_db()["shares"].find({"user_id": int(user_id)}).sort("created_at", -1)
    return [
        Share(
            id=int(d["id"]),
            user_id=int(d["user_id"]),
            token=d["token"],
            data=d.get("data", ""),
            page_id=d.get("page_id", ""),
            created_at=d.get("created_at"),
            expires_at=d.get("expires_at"),
        )
        for d in docs
    ]
