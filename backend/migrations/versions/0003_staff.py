"""Admin panel sign-in with Google: the `staff` table, and site accounts lose their role.

The admin used to be a site account (ADMIN_EMAIL / ADMIN_PASSWORD). Now the admin panel has its own
list of Google addresses with a role (owner, super_admin, admin), and OWNER_EMAIL in .env is the
owner. The old admin site accounts are removed: they were made from .env and only used for the panel.
Listings, messages, viewings and other accounts are not touched.

Revision ID: 0003
Revises: 0002
"""
import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "staff",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(320), nullable=False, unique=True),
        sa.Column("name", sa.String(200)),
        sa.Column("role", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("last_login_at", sa.DateTime(timezone=True)),
    )
    op.execute("DELETE FROM users WHERE role = 'admin'")
    op.drop_column("users", "role")


def downgrade() -> None:
    op.add_column("users", sa.Column("role", sa.String(20), server_default="user", nullable=False))
    op.drop_table("staff")
