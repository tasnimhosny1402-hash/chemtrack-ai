import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    database_password_file: Path
    frontend_directory: Path
    secure_cookies: bool = True
    sample_registration: bool = False

    @classmethod
    def from_environment(cls) -> "Settings":
        frontend = Path(__file__).resolve().parents[3] / "frontend" / "dist" / "browser"
        return cls(
            database_password_file=Path(os.getenv("DB_PASSWORD_FILE", "/run/secrets/app_password")),
            sample_registration=os.getenv("CHEMTRACK_SAMPLE_REGISTER") == "1",
            secure_cookies=os.getenv("CHEMTRACK_SECURE_COOKIES", "true").lower() != "false",
            frontend_directory=Path(os.getenv("FRONTEND_DIRECTORY", str(frontend))),
        )
