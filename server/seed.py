"""Create the demo user (test@gmail.com / test@gmail.com) if it does not exist."""
from __future__ import annotations

from app.db import get_db, init_db
from app.repo import create_user, get_settings, get_user_by_email
from app.security import hash_password

EMAIL = "test@gmail.com"
PASSWORD = "test@gmail.com"


def main() -> None:
    init_db()
    user = get_user_by_email(EMAIL)
    if user is None:
        user = create_user(EMAIL, hash_password(PASSWORD))
        get_settings(user.id)
        print(f"Created user {EMAIL}")
    else:
        get_db()["users"].update_one(
            {"id": user.id}, {"$set": {"password_hash": hash_password(PASSWORD)}}
        )
        print(f"Reset password for {EMAIL}")


if __name__ == "__main__":
    main()
