import os
from dataclasses import dataclass, field
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    database_password_file: Path
    frontend_directory: Path
    secure_cookies: bool = True
    sample_registration: bool = False
    maps_browser_key: str = ""
    openai_api_key: str = field(default="", repr=False)
    openai_model: str = "gpt-6-luna"

    @classmethod
    def from_environment(cls) -> "Settings":
        frontend = Path(__file__).resolve().parents[3] / "frontend" / "dist" / "browser"
        return cls(
            database_password_file=Path(os.getenv("DB_PASSWORD_FILE", "/run/secrets/app_password")),
            openai_api_key=os.getenv("OPENAI_API_KEY", "").strip(),
            openai_model=os.getenv("CHEMTRACK_OPENAI_MODEL", "").strip() or cls.openai_model,
            maps_browser_key=os.getenv("CHEMTRACK_MAPS_BROWSER_KEY", ""),
            sample_registration=os.getenv("CHEMTRACK_SAMPLE_REGISTER") == "1",
            secure_cookies=os.getenv("CHEMTRACK_SECURE_COOKIES", "true").lower() != "false",
            frontend_directory=Path(os.getenv("FRONTEND_DIRECTORY", str(frontend))),
        )
