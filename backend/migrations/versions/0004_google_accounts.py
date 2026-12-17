"""Everyone signs in with Google: site accounts get `google_sub` and lose their password.

Email and password sign-in for visitors is removed. An existing account is tied to a Google account
the first time someone signs in with Google using the same (Google-verified) email.

Revision ID: 0004
Revises: 0003
"""
import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("google_sub", sa.String(255)))
    op.create_unique_constraint("uq_users_google_sub", "users", ["google_sub"])
    op.drop_column("users", "password_hash")


def downgrade() -> None:
    # Old accounts come back without a usable password (an empty hash never matches).
    op.add_column("users", sa.Column("password_hash", sa.String(300), server_default="", nullable=False))
    op.drop_constraint("uq_users_google_sub", "users", type_="unique")
    op.drop_column("users", "google_sub")
