from pathlib import Path

import psycopg
from psycopg.rows import dict_row


def connect(password_file: Path):
    """libpq supplies the host, database and user from the environment."""
    password = password_file.read_text().rstrip("\r\n")
    return psycopg.connect(password=password, connect_timeout=3, row_factory=dict_row)


def database_is_ready(password_file: Path) -> bool:
    try:
        with connect(password_file) as db:
            db.execute("SELECT id FROM organizations LIMIT 1")
        return True
    except (OSError, psycopg.Error):
        return False
