from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import pitchers, players, roster, waiver

app = FastAPI(title="Baseball Manager", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(roster.router)
app.include_router(players.router)
app.include_router(pitchers.router)
app.include_router(waiver.router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
