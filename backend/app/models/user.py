
"""User model for authentication and role-based access control."""

from datetime import datetime, timezone

from app.extensions import db


VALID_ROLES = ("admin", "manager", "developer")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(db.Model):
    """Registered Orbit account."""

    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)

    email = db.Column(
        db.String(255),
        unique=True,
        nullable=False,
        index=True,
    )

    full_name = db.Column(
        db.String(120),
        nullable=False,
    )

    password_hash = db.Column(
        db.String(255),
        nullable=False,
    )

    # Global account role.
    # Only an Admin can promote a Developer to Manager.
    # Public registration must always assign the Developer role.
    role = db.Column(
        db.String(32),
        nullable=False,
        default="developer",
        server_default="developer",
    )

    is_active = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true(),
    )

    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=_utcnow,
    )

    refresh_tokens = db.relationship(
        "RefreshToken",
        back_populates="user",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )

    def to_dict(self) -> dict:
        """Return safe public user fields without exposing password_hash."""
        return {
            "id": self.id,
            "email": self.email,
            "full_name": self.full_name,
            "role": self.role,
            "is_active": self.is_active,
            "created_at": (
                self.created_at.isoformat()
                if self.created_at
                else None
            ),
        }
