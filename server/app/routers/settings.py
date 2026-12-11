"""Per-user AI provider settings, saved configs and the provider catalogue."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import ProviderConfig, User, UserSettings, Workspace
from ..providers import PROVIDERS, ProviderError, list_models
from ..schemas import (
    ModelInfo,
    ProviderConfigIn,
    ProviderConfigOut,
    ProviderInfo,
    SettingsIn,
    SettingsOut,
    WorkspaceIn,
    WorkspaceOut,
)
from ..security import decrypt_api_key, encrypt_api_key, mask_api_key

router = APIRouter(tags=["settings"])


def _get_or_create(db: Session, user: User) -> UserSettings:
    settings = user.settings
    if settings is None:
        settings = UserSettings(user_id=user.id, provider="groq", model="", api_key_encrypted="")
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


def _to_out(cfg: ProviderConfig, settings: UserSettings | None) -> ProviderConfigOut:
    key = decrypt_api_key(cfg.api_key_encrypted)
    active = (
        settings is not None
        and settings.provider == cfg.provider
        and settings.model == cfg.model
        and decrypt_api_key(settings.api_key_encrypted) == key
    )
    return ProviderConfigOut(
        id=cfg.id,
        provider=cfg.provider,  # type: ignore[arg-type]
        model=cfg.model,
        has_api_key=bool(key),
        api_key_masked=mask_api_key(key),
        active=active,
    )


@router.get("/providers", response_model=list[ProviderInfo])
def list_providers() -> list[ProviderInfo]:
    return [
        ProviderInfo(id=pid, label=info["label"], models=info["models"])
        for pid, info in PROVIDERS.items()
    ]


@router.get("/providers/{provider}/models", response_model=list[ModelInfo])
async def provider_models(
    provider: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ModelInfo]:
    if provider not in PROVIDERS:
        raise HTTPException(status_code=404, detail="Unknown provider")
    settings = _get_or_create(db, user)
    api_key = ""
    if settings.provider == provider:
        api_key = decrypt_api_key(settings.api_key_encrypted)
    if not api_key:
        cfg = db.scalar(
            select(ProviderConfig).where(
                ProviderConfig.user_id == user.id, ProviderConfig.provider == provider
            )
        )
        if cfg is not None:
            api_key = decrypt_api_key(cfg.api_key_encrypted)
    if not api_key:
        return [ModelInfo(id=m, label=m) for m in PROVIDERS[provider]["models"]]
    try:
        models = await list_models(provider, api_key)
    except ProviderError:
        models = PROVIDERS[provider]["models"]
    if not models:
        models = PROVIDERS[provider]["models"]
    return [ModelInfo(id=m, label=m) for m in models]


@router.get("/settings", response_model=SettingsOut)
def get_settings_route(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> SettingsOut:
    settings = _get_or_create(db, user)
    api_key = decrypt_api_key(settings.api_key_encrypted)
    return SettingsOut(
        provider=settings.provider,  # type: ignore[arg-type]
        model=settings.model,
        has_api_key=bool(api_key),
        api_key_masked=mask_api_key(api_key),
    )


@router.put("/settings", response_model=SettingsOut)
def update_settings_route(
    payload: SettingsIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SettingsOut:
    settings = _get_or_create(db, user)
    settings.provider = payload.provider
    settings.model = payload.model
    if payload.api_key is not None and payload.api_key.strip():
        settings.api_key_encrypted = encrypt_api_key(payload.api_key.strip())
    db.commit()
    db.refresh(settings)
    api_key = decrypt_api_key(settings.api_key_encrypted)
    return SettingsOut(
        provider=settings.provider,  # type: ignore[arg-type]
        model=settings.model,
        has_api_key=bool(api_key),
        api_key_masked=mask_api_key(api_key),
    )


# ------------------------------------------------------------------ saved configs

@router.get("/configs", response_model=list[ProviderConfigOut])
def list_configs(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> list[ProviderConfigOut]:
    settings = _get_or_create(db, user)
    configs = db.scalars(
        select(ProviderConfig)
        .where(ProviderConfig.user_id == user.id)
        .order_by(ProviderConfig.created_at)
    ).all()
    return [_to_out(c, settings) for c in configs]


@router.post("/configs", response_model=ProviderConfigOut, status_code=status.HTTP_201_CREATED)
def add_config(
    payload: ProviderConfigIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProviderConfigOut:
    settings = _get_or_create(db, user)
    cfg = ProviderConfig(
        user_id=user.id,
        provider=payload.provider,
        model=payload.model,
        api_key_encrypted=encrypt_api_key((payload.api_key or "").strip()),
    )
    db.add(cfg)
    db.commit()
    db.refresh(cfg)
    # First config becomes active automatically.
    existing = db.scalars(
        select(ProviderConfig).where(ProviderConfig.user_id == user.id)
    ).all()
    if len(existing) == 1:
        settings.provider = cfg.provider
        settings.model = cfg.model
        settings.api_key_encrypted = cfg.api_key_encrypted
        db.commit()
        db.refresh(settings)
    return _to_out(cfg, settings)


@router.put("/configs/{config_id}", response_model=ProviderConfigOut)
def update_config(
    config_id: int,
    payload: ProviderConfigIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ProviderConfigOut:
    cfg = db.get(ProviderConfig, config_id)
    if cfg is None or cfg.user_id != user.id:
        raise HTTPException(status_code=404, detail="Config not found")
    settings = _get_or_create(db, user)
    was_active = _to_out(cfg, settings).active
    cfg.provider = payload.provider
    cfg.model = payload.model
    if payload.api_key is not None and payload.api_key.strip():
        cfg.api_key_encrypted = encrypt_api_key(payload.api_key.strip())
    db.commit()
    db.refresh(cfg)
    if was_active:
        settings.provider = cfg.provider
        settings.model = cfg.model
        settings.api_key_encrypted = cfg.api_key_encrypted
        db.commit()
        db.refresh(settings)
    return _to_out(cfg, settings)


@router.delete("/configs/{config_id}")
def delete_config(
    config_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict[str, bool]:
    cfg = db.get(ProviderConfig, config_id)
    if cfg is None or cfg.user_id != user.id:
        raise HTTPException(status_code=404, detail="Config not found")
    db.delete(cfg)
    db.commit()
    return {"ok": True}


@router.post("/configs/{config_id}/activate", response_model=SettingsOut)
def activate_config(
    config_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SettingsOut:
    cfg = db.get(ProviderConfig, config_id)
    if cfg is None or cfg.user_id != user.id:
        raise HTTPException(status_code=404, detail="Config not found")
    settings = _get_or_create(db, user)
    settings.provider = cfg.provider
    settings.model = cfg.model
    settings.api_key_encrypted = cfg.api_key_encrypted
    db.commit()
    db.refresh(settings)
    api_key = decrypt_api_key(settings.api_key_encrypted)
    return SettingsOut(
        provider=settings.provider,  # type: ignore[arg-type]
        model=settings.model,
        has_api_key=bool(api_key),
        api_key_masked=mask_api_key(api_key),
    )


# ------------------------------------------------------------------ workspace

@router.get("/workspace", response_model=WorkspaceOut)
def get_workspace(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
) -> WorkspaceOut:
    ws = db.scalar(select(Workspace).where(Workspace.user_id == user.id))
    if ws is None or not ws.data:
        return WorkspaceOut(data={})
    try:
        return WorkspaceOut(data=json.loads(ws.data))
    except json.JSONDecodeError:
        return WorkspaceOut(data={})


@router.put("/workspace", response_model=WorkspaceOut)
def save_workspace(
    payload: WorkspaceIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkspaceOut:
    ws = db.scalar(select(Workspace).where(Workspace.user_id == user.id))
    if ws is None:
        ws = Workspace(user_id=user.id, data="")
        db.add(ws)
    ws.data = json.dumps(payload.data)
    db.commit()
    return WorkspaceOut(data=payload.data)
