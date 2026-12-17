"""Accounts remember their Google profile photo, shown in the account button.

Revision ID: 0006
Revises: 0005
"""
import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("picture", sa.String(1000)))


def downgrade() -> None:
    op.drop_column("users", "picture")
