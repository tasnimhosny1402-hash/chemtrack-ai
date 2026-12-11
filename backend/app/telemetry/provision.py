"""Provision a vehicle's GPS relay credential from the trusted server console."""
import argparse
import secrets

from ..access.identity import digest
from ..core.config import Settings
from ..db.postgres import connect


def main():
    args = argparse.ArgumentParser()
    args.add_argument("device_id")
    args.add_argument("vehicle_id")
    args.add_argument("--simulated", action="store_true")
    device = args.parse_args()
    if not 1 <= len(device.device_id) <= 80:
        args.error("device_id must be between 1 and 80 characters")
    token = secrets.token_urlsafe(32)
    with connect(Settings.from_environment().database_password_file) as db:
        db.execute("""INSERT INTO gps_devices(id,vehicle_id,token_hash,simulated)
                      VALUES (%s,%s,%s,%s)""",
                   (device.device_id, device.vehicle_id, digest(token), device.simulated))
    print(token)


if __name__ == "__main__":
    main()
