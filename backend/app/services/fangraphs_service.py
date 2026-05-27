import asyncio
import unicodedata
from datetime import date
from typing import Any, cast

import httpx

from app.cache import cache

FANGRAPHS_API = "https://www.fangraphs.com/api/leaders/major-league/data"

_BASE_PARAMS: dict[str, Any] = {
    "pos": "all", "age": 0, "lg": "all", "qual": 0,
    "startdate": "", "enddate": "", "month": 0, "hand": "",
    "team": 0, "pageitems": 100000, "pagenum": 1,
    "ind": 0, "rost": 0, "players": "", "type": 8,
    "postseason": "", "sortdir": "default", "sortstat": "WAR",
}

_HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; fantasy-baseball-manager/1.0)"}


def _normalize(name: str) -> str:
    return unicodedata.normalize("NFD", name).encode("ascii", "ignore").decode("ascii").lower().strip()


async def _fetch(client: httpx.AsyncClient, stats: str, year: int) -> list[dict[str, Any]]:
    resp = await client.get(
        FANGRAPHS_API,
        params={**_BASE_PARAMS, "stats": stats, "season": year, "season1": year},
        timeout=20.0,
    )
    resp.raise_for_status()
    return cast(list[dict[str, Any]], resp.json().get("data", []))


async def get_war_map() -> dict[str, float]:
    """Returns normalized_name → season WAR (batting + pitching summed for two-way players)."""
    cache_key = "war_map"
    cached = cache.get(cache_key)
    if cached:
        return cast(dict[str, float], cached)

    year = date.today().year
    war: dict[str, float] = {}

    try:
        async with httpx.AsyncClient(headers=_HEADERS) as client:
            bat_data, pit_data = await asyncio.gather(
                _fetch(client, "bat", year),
                _fetch(client, "pit", year),
            )

        for row in bat_data:
            name = _normalize(str(row.get("PlayerName") or row.get("Name") or ""))
            val = row.get("WAR")
            if name and val is not None:
                war[name] = round(float(val), 1)

        for row in pit_data:
            name = _normalize(str(row.get("PlayerName") or row.get("Name") or ""))
            val = row.get("WAR")
            if name and val is not None:
                war[name] = round(war.get(name, 0.0) + float(val), 1)

    except Exception:
        return {}  # Don't cache failures — retry on next request

    cache.set(cache_key, war, ttl=14400)  # 4 hours — WAR updates ~daily
    return war
