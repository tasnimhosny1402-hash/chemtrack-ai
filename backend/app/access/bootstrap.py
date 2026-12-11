"""Provision the first platform administrator from the trusted Docker console."""

import argparse
import getpass
import sys

from pydantic import TypeAdapter, ValidationError

from ..core.config import Settings
from ..db.postgres import connect
from .accounts import create_account
from .identity import NewPassword, Username
from .policy import Role


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("username")
    parser.add_argument("--password-stdin", action="store_true")
    args = parser.parse_args()
    username = TypeAdapter(Username).validate_python(args.username)
    password = sys.stdin.readline().rstrip("\n") if args.password_stdin else getpass.getpass("New password: ")
    try:
        TypeAdapter(NewPassword).validate_python(password)
    except ValidationError:
        parser.error("Use a password between 8 and 128 characters.")
    with connect(Settings.from_environment().database_password_file) as db:
        db.execute("SELECT pg_advisory_xact_lock(91850218)")
        if db.execute("SELECT 1 FROM accounts LIMIT 1").fetchone():
            parser.exit(1, "The installation already has accounts. Use the access administration screen.\n")
        org = db.execute("""INSERT INTO organizations(name, kind) VALUES ('ChemTrack Platform', 'platform')
                            RETURNING id, kind""").fetchone()
        create_account(db, username, password, org, {Role.ADMIN})
    print("Administrator created.")


if __name__ == "__main__":
    main()
