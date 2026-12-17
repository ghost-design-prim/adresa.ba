"""Forms need sign-in: accounts get an optional phone number, and messages remember their account.

Revision ID: 0005
Revises: 0004
"""
import sqlalchemy as sa
from alembic import op

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("phone", sa.String(50)))
    op.add_column("leads", sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")))
    op.create_index("ix_leads_user_id", "leads", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_leads_user_id", "leads")
    op.drop_column("leads", "user_id")
    op.drop_column("users", "phone")
