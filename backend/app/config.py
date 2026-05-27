from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    espn_s2: str
    swid: str
    league_id: int
    year: int = 2025

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()  # type: ignore[call-arg]
