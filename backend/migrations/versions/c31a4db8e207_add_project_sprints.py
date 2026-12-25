"""Add project sprints and initialize workspace roles for existing Managers."""

from alembic import op
import sqlalchemy as sa

revision = "c31a4db8e207"
down_revision = "af27769fc9bc"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "sprints",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("project_id", sa.Integer(), sa.ForeignKey("projects.id", ondelete="CASCADE"), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("goal", sa.String(1000), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.CheckConstraint("end_date >= start_date", name="ck_sprints_date_order"),
    )
    op.create_index("ix_sprints_project_id", "sprints", ["project_id"])
    op.execute(sa.text("""
        UPDATE workspace_members SET role = 'manager'
        WHERE role = 'developer' AND user_id IN (SELECT id FROM users WHERE role = 'manager')
    """))


def downgrade():
    op.drop_index("ix_sprints_project_id", table_name="sprints")
    op.drop_table("sprints")
