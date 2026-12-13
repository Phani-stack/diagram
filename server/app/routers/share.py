"""Share routes: create public share links and fetch shared data."""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status

from ..deps import get_current_user
from ..models import User
from ..repo import create_share, delete_share, get_share_by_token, list_shares
from ..schemas import ShareCreate, ShareDataOut, ShareOut

router = APIRouter(prefix="/shares", tags=["shares"])


@router.post("", response_model=ShareOut, status_code=status.HTTP_201_CREATED)
def create_share_route(
    payload: ShareCreate,
    user: User = Depends(get_current_user),
) -> ShareOut:
    expires_at = None
    if payload.expires_in_minutes is not None:
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=payload.expires_in_minutes)
    share = create_share(user.id, json.dumps(payload.data), payload.page_id, expires_at)
    return ShareOut(
        id=share.id,
        token=share.token,
        url=f"/s/{share.token}",
        page_id=share.page_id,
        created_at=share.created_at,
        expires_at=share.expires_at,
    )


@router.get("/{token}", response_model=ShareDataOut)
def get_share_data(token: str) -> ShareDataOut:
    share = get_share_by_token(token)
    if share is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share not found or expired")
    try:
        data = json.loads(share.data) if share.data else {}
    except json.JSONDecodeError:
        data = {}
    return ShareDataOut(data=data)


@router.get("", response_model=list[ShareOut])
def list_shares_route(user: User = Depends(get_current_user)) -> list[ShareOut]:
    shares = list_shares(user.id)
    return [
        ShareOut(
            id=s.id,
            token=s.token,
            url=f"/s/{s.token}",
            page_id=s.page_id,
            created_at=s.created_at,
            expires_at=s.expires_at,
        )
        for s in shares
    ]


@router.delete(
    "/{share_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    response_class=Response,
)
def delete_share_route(
    share_id: int,
    user: User = Depends(get_current_user),
) -> Response:
    if not delete_share(share_id, user.id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Share not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
