"""Create the demo user (test@gmail.com / test@gmail.com) if it does not exist."""
from __future__ import annotations

from sqlalchemy import select

from app.db import Base, SessionLocal, engine
from app.models import User, UserSettings
from app.security import hash_password

EMAIL = "test@gmail.com"
PASSWORD = "test@gmail.com"


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        user = db.scalar(select(User).where(User.email == EMAIL))
        if user is None:
            user = User(email=EMAIL, password_hash=hash_password(PASSWORD))
            user.settings = UserSettings(provider="groq", model="", api_key_encrypted="")
            db.add(user)
            db.commit()
            print(f"Created user {EMAIL}")
        else:
            user.password_hash = hash_password(PASSWORD)
            db.commit()
            print(f"Reset password for {EMAIL}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
