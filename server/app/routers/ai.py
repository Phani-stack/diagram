"""AI generation route — proxies to the user's configured provider."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from ..ai_core import generate
from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..providers import ProviderError
from ..schemas import GenerateRequest, GenerateResponse
from ..security import decrypt_api_key

router = APIRouter(prefix="/ai", tags=["ai"])


@router.post("/generate", response_model=GenerateResponse)
async def generate_route(
    payload: GenerateRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> GenerateResponse:
    settings = user.settings
    if settings is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No AI settings configured. Choose a provider and add an API key.",
        )
    api_key = decrypt_api_key(settings.api_key_encrypted)
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No API key configured for the selected provider.",
        )
    try:
        result = await generate(
            prompt=payload.prompt,
            history=[m.model_dump() for m in payload.history],
            canvas_summary=payload.canvas_summary,
            provider=settings.provider,
            api_key=api_key,
            model=settings.model,
        )
    except ProviderError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=exc.message) from exc
    return GenerateResponse(result=result)
