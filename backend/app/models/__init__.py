"""Database models package.

Import all models here so Flask-Migrate / Alembic discovers them automatically.
"""

from app.models.refresh_token import RefreshToken
from app.models.user import User

__all__ = ["User", "RefreshToken"]
