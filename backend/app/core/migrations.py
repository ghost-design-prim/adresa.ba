from alembic import command
from alembic.config import Config

from .config import BACKEND_DIR
from .database import engine


def upgrade_database() -> None:
    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    with engine.begin() as conn:
        cfg.attributes["connection"] = conn
        command.upgrade(cfg, "head")
