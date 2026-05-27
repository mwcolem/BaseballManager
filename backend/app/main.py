from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import activity, matchup, pitchers, players, roster, standings, waiver

app = FastAPI(title="Baseball Manager", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(roster.router)
app.include_router(players.router)
app.include_router(pitchers.router)
app.include_router(waiver.router)
app.include_router(matchup.router)
app.include_router(standings.router)
app.include_router(activity.router)


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
