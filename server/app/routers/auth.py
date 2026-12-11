"""Authentication routes: password, email OTP, and current user."""
from __future__ import annotations

import os
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import get_current_user
from ..models import OtpCode, User, UserSettings
from ..schemas import (
    OtpRequest,
    OtpRequestOut,
    OtpVerify,
    Token,
    UserCreate,
    UserLogin,
    UserOut,
)
from ..security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])


def _utcnow() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _get_or_create_user(db: Session, email: str, password: str | None = None) -> User:
    user = db.scalar(select(User).where(User.email == email))
    if user is None:
        user = User(email=email, password_hash=hash_password(password) if password else "")
        user.settings = UserSettings(provider="groq", model="", api_key_encrypted="")
        db.add(user)
        db.commit()
        db.refresh(user)
    elif password and not user.password_hash:
        user.password_hash = hash_password(password)
        db.commit()
    return user


@router.post("/register", response_model=Token, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)) -> Token:
    existing = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")
    user = User(email=payload.email.lower(), password_hash=hash_password(payload.password))
    user.settings = UserSettings(provider="groq", model="", api_key_encrypted="")
    db.add(user)
    db.commit()
    db.refresh(user)
    return Token(access_token=create_access_token(str(user.id)))


@router.post("/login", response_model=Token)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> Token:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not user.password_hash or not verify_password(
        payload.password, user.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password"
        )
    return Token(access_token=create_access_token(str(user.id)))


@router.post("/otp/request", response_model=OtpRequestOut)
def otp_request(payload: OtpRequest, db: Session = Depends(get_db)) -> OtpRequestOut:
    email = payload.email.lower()
    code = f"{secrets.randbelow(1_000_000):06d}"
    db.add(OtpCode(email=email, code=code, expires_at=_utcnow() + timedelta(minutes=10)))
    db.commit()
    # In production, send `code` by email. In dev, return it so you can log in.
    dev_mode = os.getenv("OTP_DEV_MODE", "true").lower() == "true"
    return OtpRequestOut(sent=True, dev_code=code if dev_mode else None)


@router.post("/otp/verify", response_model=Token)
def otp_verify(payload: OtpVerify, db: Session = Depends(get_db)) -> Token:
    email = payload.email.lower()
    otp = db.scalar(
        select(OtpCode)
        .where(
            OtpCode.email == email,
            OtpCode.code == payload.code.strip(),
            OtpCode.used.is_(False),
        )
        .order_by(OtpCode.created_at.desc())
    )
    if otp is None or otp.expires_at < _utcnow():
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired code"
        )
    otp.used = True
    db.commit()
    user = _get_or_create_user(db, email, payload.password)
    return Token(access_token=create_access_token(str(user.id)))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> User:
    return user
