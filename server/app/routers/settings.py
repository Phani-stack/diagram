"""Per-user AI provider settings, saved configs and the provider catalogue."""
from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException, status

from ..deps import get_current_user
from ..models import ProviderConfig, User, UserSettings
from ..providers import PROVIDERS, ProviderError, list_models
from ..repo import (
    create_config,
    delete_config,
    get_config,
    get_settings,
    get_workspace,
    list_configs,
    save_workspace,
    update_config,
    update_settings,
)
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


def _to_out(cfg: ProviderConfig, settings: UserSettings) -> ProviderConfigOut:
    key = decrypt_api_key(cfg.api_key_encrypted)
    active = (
        settings.provider == cfg.provider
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
) -> list[ModelInfo]:
    if provider not in PROVIDERS:
        raise HTTPException(status_code=404, detail="Unknown provider")
    settings = get_settings(user.id)
    api_key = ""
    if settings.provider == provider:
        api_key = decrypt_api_key(settings.api_key_encrypted)
    if not api_key:
        for cfg in list_configs(user.id):
            if cfg.provider == provider:
                api_key = decrypt_api_key(cfg.api_key_encrypted)
                break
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
def get_settings_route(user: User = Depends(get_current_user)) -> SettingsOut:
    settings = get_settings(user.id)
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
) -> SettingsOut:
    encrypted = None
    if payload.api_key is not None and payload.api_key.strip():
        encrypted = encrypt_api_key(payload.api_key.strip())
    settings = update_settings(user.id, payload.provider, payload.model, encrypted)
    api_key = decrypt_api_key(settings.api_key_encrypted)
    return SettingsOut(
        provider=settings.provider,  # type: ignore[arg-type]
        model=settings.model,
        has_api_key=bool(api_key),
        api_key_masked=mask_api_key(api_key),
    )


# ------------------------------------------------------------------ saved configs

@router.get("/configs", response_model=list[ProviderConfigOut])
def list_configs_route(user: User = Depends(get_current_user)) -> list[ProviderConfigOut]:
    settings = get_settings(user.id)
    return [_to_out(c, settings) for c in list_configs(user.id)]


@router.post("/configs", response_model=ProviderConfigOut, status_code=status.HTTP_201_CREATED)
def add_config(
    payload: ProviderConfigIn,
    user: User = Depends(get_current_user),
) -> ProviderConfigOut:
    settings = get_settings(user.id)
    cfg = create_config(
        user.id,
        payload.provider,
        payload.model,
        encrypt_api_key((payload.api_key or "").strip()),
    )
    # First config becomes active automatically.
    if len(list_configs(user.id)) == 1:
        settings = update_settings(user.id, cfg.provider, cfg.model, cfg.api_key_encrypted)
    return _to_out(cfg, settings)


@router.put("/configs/{config_id}", response_model=ProviderConfigOut)
def update_config_route(
    config_id: int,
    payload: ProviderConfigIn,
    user: User = Depends(get_current_user),
) -> ProviderConfigOut:
    cfg = get_config(config_id, user.id)
    if cfg is None:
        raise HTTPException(status_code=404, detail="Config not found")
    settings = get_settings(user.id)
    was_active = _to_out(cfg, settings).active
    encrypted = None
    if payload.api_key is not None and payload.api_key.strip():
        encrypted = encrypt_api_key(payload.api_key.strip())
    updated = update_config(config_id, user.id, payload.provider, payload.model, encrypted)
    if updated is None:
        raise HTTPException(status_code=404, detail="Config not found")
    if was_active:
        settings = update_settings(
            user.id, updated.provider, updated.model, updated.api_key_encrypted
        )
    return _to_out(updated, settings)


@router.delete("/configs/{config_id}")
def delete_config_route(
    config_id: int,
    user: User = Depends(get_current_user),
) -> dict[str, bool]:
    if not delete_config(config_id, user.id):
        raise HTTPException(status_code=404, detail="Config not found")
    return {"ok": True}


@router.post("/configs/{config_id}/activate", response_model=SettingsOut)
def activate_config(
    config_id: int,
    user: User = Depends(get_current_user),
) -> SettingsOut:
    cfg = get_config(config_id, user.id)
    if cfg is None:
        raise HTTPException(status_code=404, detail="Config not found")
    settings = update_settings(user.id, cfg.provider, cfg.model, cfg.api_key_encrypted)
    api_key = decrypt_api_key(settings.api_key_encrypted)
    return SettingsOut(
        provider=settings.provider,  # type: ignore[arg-type]
        model=settings.model,
        has_api_key=bool(api_key),
        api_key_masked=mask_api_key(api_key),
    )


# ------------------------------------------------------------------ workspace

@router.get("/workspace", response_model=WorkspaceOut)
def get_workspace_route(user: User = Depends(get_current_user)) -> WorkspaceOut:
    ws = get_workspace(user.id)
    if ws is None or not ws.data:
        return WorkspaceOut(data={})
    try:
        return WorkspaceOut(data=json.loads(ws.data))
    except json.JSONDecodeError:
        return WorkspaceOut(data={})


@router.put("/workspace", response_model=WorkspaceOut)
def save_workspace_route(
    payload: WorkspaceIn,
    user: User = Depends(get_current_user),
) -> WorkspaceOut:
    save_workspace(user.id, json.dumps(payload.data))
    return WorkspaceOut(data=payload.data)
