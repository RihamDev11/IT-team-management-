"""Workspace and WorkspaceMember models."""

from datetime import datetime, timezone

from app.extensions import db

VALID_WORKSPACE_ROLES = ("manager", "developer")


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Workspace(db.Model):
    """Collaborative space owned/managed by team managers."""

    __tablename__ = "workspaces"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.String(500), nullable=True)
    created_by_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utcnow)

    members = db.relationship(
        "WorkspaceMember",
        back_populates="workspace",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )
    projects = db.relationship(
        "Project",
        back_populates="workspace",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )

    def to_dict(self, current_user_role: str | None = None) -> dict:
        """Serialize workspace fields, optionally including the caller's role."""
        data = {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "created_by_id": self.created_by_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if current_user_role is not None:
            data["current_user_role"] = current_user_role
        return data


class WorkspaceMember(db.Model):
    """Membership linking a User to a Workspace with their authorization role.

    `WorkspaceMember.role` is the SOLE source of truth for workspace and project
    permissions. Do NOT use `User.role` for access control.
    """

    __tablename__ = "workspace_members"
    __table_args__ = (
        db.UniqueConstraint("workspace_id", "user_id", name="uq_workspace_member"),
    )

    id = db.Column(db.Integer, primary_key=True)
    workspace_id = db.Column(
        db.Integer,
        db.ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    role = db.Column(
        db.String(32),
        nullable=False,
        default="developer",
        server_default="developer",
    )
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=_utcnow)

    workspace = db.relationship("Workspace", back_populates="members")
    user = db.relationship("User")

    def to_dict(self) -> dict:
        """Serialize membership with safe public user details."""
        return {
            "id": self.id,
            "workspace_id": self.workspace_id,
            "user_id": self.user_id,
            "role": self.role,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "user": self.user.to_dict() if self.user else None,
        }
