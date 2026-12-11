from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool


def migrate(password_file: Path, sample_registration: bool = False) -> None:
    engine = create_engine(
        "postgresql+psycopg://",
        poolclass=NullPool,
        connect_args={"password": password_file.read_text().strip(), "connect_timeout": 5},
    )
    config = Config()
    config.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "migrations"))
    try:
        with engine.begin() as connection:
            # Multiple API replicas can start against the same volume.
            connection.exec_driver_sql("SELECT pg_advisory_xact_lock(91850217)")
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
            if sample_registration:
                connection.exec_driver_sql(
                    Path(__file__).with_name("sample_registration.sql").read_text(),
                    execution_options={"no_parameters": True},
                )
    finally:
        engine.dispose()
