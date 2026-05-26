# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

See `ROADMAP.md` for the full product plan (backend API, React dashboard, pitcher schedule, lineup optimizer).

BaseballManager is a fantasy baseball management dashboard that pulls live roster and scoring data from ESPN's fantasy API and displays it in a React frontend. It uses the [`espn-api`](https://pypi.org/project/espn-api/) library (wrapping ESPN's undocumented API) and the MLB Stats API for probable pitcher data.

## Running the App

**Backend** (from `backend/`):
```bash
cd backend
uvicorn app.main:app --reload
# API available at http://localhost:8000
# Swagger docs at http://localhost:8000/docs
```

**Frontend** (from `frontend/`):
```bash
cd frontend
npm run dev
# UI available at http://localhost:5173
```

The Vite dev server proxies `/api/*` to `http://localhost:8000`, so the frontend never needs to know the backend port.

## Setup

Copy `backend/.env.example` → `backend/.env` and fill in your ESPN credentials:

```ini
ESPN_S2=your_espn_s2_cookie_value
SWID={your-swid-value-with-braces}
LEAGUE_ID=your_league_id
YEAR=2025
```

To get these values: log into https://fantasy.espn.com → DevTools → Application → Cookies → `fantasy.espn.com` → copy `espn_s2` and `SWID`.

Install backend dependencies (requires Python ≥ 3.11):
```bash
cd backend && pip install -e .
```

Install frontend dependencies:
```bash
cd frontend && npm install
```

## Architecture

### Module roles

**Backend (`backend/app/`)**

- **`main.py`** — FastAPI app entry point. Configures CORS (allows `localhost:5173`), registers routers.
- **`config.py`** — Pydantic `Settings` model that reads `ESPN_S2`, `SWID`, `LEAGUE_ID`, `YEAR` from `.env`.
- **`cache.py`** — In-process TTL cache (`TTLCache`). Single global `cache` instance used by all services. Keys expire on read after their TTL.
- **`services/espn_service.py`** — Wraps `espn-api`'s `League` object. `_league_instance()` is `lru_cache`'d (no TTL). `_refresh_league()` clears the lru_cache and creates a fresh `League`, forcing a real ESPN API call; called by `get_roster()` on every cache miss (not just explicit refreshes). `get_cached_league()` is the public accessor for other services that need the League without triggering a refresh. `_find_my_team()` matches the user's team by SWID. `_player_to_response()` maps raw player objects to `PlayerResponse`. Public async API: `get_roster()`, `refresh_league()`.
- **`services/scoring_service.py`** — Fetches per-day fantasy points for the trends chart. `player_info()` does not exist in the baseball module — instead, player name is resolved from `league.teams[*].roster` (no extra API call), then each day's score is fetched via `league.box_scores(matchup_period=currentMatchupPeriod, scoring_period=N)`. **Both arguments are required**: espn-api silently ignores `scoring_period` when `matchup_period` is omitted and falls back to the current week, causing every historical data point to return today's score (flat line). `BoxPlayer.points` is `stats[scoring_period]['points']`, giving the exact daily score. Makes one ESPN API call per day in the lookback window; results are cached 30 min so only the first click is slow.
- **`services/mlb_service.py`** — Two public async functions: `get_pitcher_schedule(days)` fetches the MLB schedule with `hydrate=probablePitcher` and cross-references against roster SPs by name; `get_teams_playing_today()` fetches today's games (no hydration) and returns a `set[str]` of ESPN team abbreviations. Uses `ESPN_TO_MLB_ID` / `MLB_ID_TO_ABBR` dicts. TTL: 2h for pitcher schedule, 1h for teams-playing-today. ESPN API does not expose probable pitcher data — MLB Stats API is the only source.
- **`services/lineup_service.py`** — Fetches roster, pitcher schedule (days=7, reuses calendar cache), and teams-playing-today in parallel via `asyncio.gather`. Classifies each active-slot player as active/idle today (SP slots require confirmed start; all others require team to have a game). For each idle active-slot player, finds the highest-`avg_points` bench player eligible for that slot who IS active today and emits a `LineupSuggestion`. 30-minute TTL cache.
- **`routers/roster.py`** — `GET /api/roster` returns `RosterResponse`. `POST /api/roster/refresh` clears the cache and re-fetches.
- **`routers/players.py`** — `GET /api/players/{id}/trends?days=14` returns `PlayerTrendsResponse`. `days` is clamped 1–30.
- **`routers/pitchers.py`** — `GET /api/pitchers/schedule?days=7` returns `PitcherScheduleResponse`. `days` is clamped 1–14.
- **`routers/roster.py`** also exposes `GET /api/roster/suggested-lineup` returning `SuggestedLineupResponse`.
- **`models/`** — Pydantic response models: `player.py` (`PlayerResponse`, `RosterResponse`), `trends.py` (`DataPoint`, `PlayerTrendsResponse`), `lineup.py` (`LineupSuggestion`, `SuggestedLineupResponse`), `schedule.py` (`PitcherStart`, `PitcherScheduleResponse`).

**Frontend (`frontend/src/`)**

- **`App.tsx`** — Root component. Fetches roster, manages `selectedPlayer` state, renders header + `RosterTable` + `PlayerCard`.
- **`components/RosterTable.tsx`** — Sortable player table (active lineup slots first, then bench/IL). Rows are clickable; selected row highlights blue. Clicking the same row again deselects.
- **`components/PlayerCard.tsx`** — Expandable panel below the table. Shows last-N-days points total, season total, avg/day, and a scoring trend chart. Has a 7/14/30-day selector.
- **`components/ScoringChart.tsx`** — Recharts `LineChart` with date on X-axis and daily fantasy points on Y-axis.
- **`components/PitcherCalendar.tsx`** — Pitcher × day grid. Fetches `/api/pitchers/schedule`. Rows = SPs with confirmed starts; columns = dates. Blue "vs" for home starts, green "@" for away. Has 7/10/14-day selector.
- **`components/LineupOptimizer.tsx`** — Fetches `GET /api/roster/suggested-lineup`. Shows amber suggestion cards (slot badge, player name, reason) when changes are available; green "optimized" banner when none. Has a Refresh button.
- **`types.ts`** — TypeScript interfaces mirroring the backend Pydantic models.

### Key design details

- **Async wrapping**: `espn-api` is fully synchronous. All calls into it must be wrapped with `asyncio.to_thread()` in async service functions to avoid blocking the event loop.
- **Team identification**: The user's fantasy team is identified by matching `SWID` against `team.owners[*].id`. Falls back to `league.teams[0]` if no match (useful for leagues where owner data is unavailable).
- **Scoring period → date**: `league.scoringPeriodId` is the current day's period number. Historical dates are derived as `today - timedelta(days=(current_sp - sp))` — no hardcoded season-start dates needed.
- **Cache TTLs**: Roster 5 min (user may swap players on ESPN), scoring trends 30 min (historical stats don't change), league metadata 1 hour. On roster TTL miss, `get_roster()` calls `_refresh_league()` — not `_league_instance()` — to guarantee a fresh ESPN fetch. Using `_league_instance()` on a TTL miss would return the forever-cached stale `League`.
- **Slot strings**: espn-api's `POSITION_MAP` converts slot IDs → strings before we ever see them. `player.lineupSlot` and `player.eligibleSlots` are already strings (`"SP"`, `"BE"`, `"UTIL"`, etc.). Do not maintain a separate `SLOT_MAP` or call any conversion function — just use the attributes directly. espn-api's active slot strings include `"OF"`, `"2B/SS"`, `"1B/3B"`, `"IF"`, `"DH"` — these must be in `ACTIVE_SLOTS` in both `lineup_service.py` and `RosterTable.tsx`.
- **Stat keys**: espn-api baseball stores stats as `{'points': X, 'breakdown': Y}` under `player.stats[scoringPeriodId]`. Key `0` is the season aggregate. `player.total_points` is pre-computed by espn-api as `stats.get(0, {}).get('points', 0)` — use that attribute directly rather than digging into the dict. The keys are `'points'` and `'projected_points'`; never `'applied_total'` or `'applied_avg'` (those are football-module conventions that don't exist in the baseball module).
- **Frontend proxy**: Vite's `server.proxy` forwards `/api` to `localhost:8000`. Never use absolute backend URLs in frontend code.
- **Tailwind**: Uses `@tailwindcss/vite` plugin (v4 approach) — no `tailwind.config.js` needed. Import is `@import "tailwindcss"` in `index.css`.
