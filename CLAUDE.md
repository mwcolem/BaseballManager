# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

See `ROADMAP.md` for the full product plan (backend API, React dashboard, pitcher schedule, lineup optimizer).

BaseballManager is a fantasy baseball management dashboard that pulls live roster and scoring data from ESPN's fantasy API and displays it in a React frontend. It uses the [`espn-api`](https://pypi.org/project/espn-api/) library (wrapping ESPN's undocumented API) and the MLB Stats API for probable pitcher data.

## Running the App

**Both servers (recommended):**
```bash
make dev
# Backend: http://localhost:8002  (Swagger: http://localhost:8002/docs)
# Frontend: http://localhost:5175
```

**Or separately:**
```bash
# Backend (from backend/)
uvicorn app.main:app --reload --port 8002

# Frontend (from frontend/)
npm run dev  # proxies /api → localhost:8002
```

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
cd backend && pip install -e ".[dev]"
```

Install frontend dependencies:
```bash
cd frontend && npm install
```

## Testing & Type Checking

```bash
cd backend

# Type check (strict mypy — must pass clean)
python -m mypy app/

# Run tests
python -m pytest tests/ -v

# Tests with coverage
python -m coverage run -m pytest tests/ && python -m coverage report --include="app/*"
```

CI runs both on every PR via `.github/workflows/ci.yml`. The workflow uses dummy ESPN credential env vars so `Settings()` initialises without a real `.env` file — all tests mock ESPN API calls.

**mypy rules**: `strict = true`. espn-api and pydantic-settings have no type stubs; both are silenced via `[[tool.mypy.overrides]]` in `pyproject.toml`. Use `Any` for espn-api object parameters. Use `cast(ReturnType, cache.get(...))` whenever returning a cached value from a typed function.

## Architecture

### Module roles

**Backend (`backend/app/`)**

- **`main.py`** — FastAPI app entry point. Configures CORS (allows `localhost:5173/5174/5175`), registers all routers.
- **`config.py`** — Pydantic `Settings` model that reads `ESPN_S2`, `SWID`, `LEAGUE_ID`, `YEAR` from `.env`.
- **`cache.py`** — In-process TTL cache (`TTLCache`). Single global `cache` instance used by all services. Keys expire on read after their TTL.
- **`services/espn_service.py`** — Wraps `espn-api`'s `League` object. `_league_instance()` is `lru_cache`'d (no TTL). `_refresh_league()` clears the lru_cache and creates a fresh `League`, forcing a real ESPN API call; called by `get_roster()` on every cache miss (not just explicit refreshes). `get_cached_league()` is the public accessor for other services that need the League without triggering a refresh. `_find_my_team()` matches the user's team by SWID. `_player_to_response()` maps raw player objects to `PlayerResponse`. Public async API: `get_roster()`, `refresh_league()`.
- **`services/scoring_service.py`** — Fetches per-day fantasy points for the trends chart. Player name is resolved from `league.teams[*].roster` (no extra API call), then each day's score is fetched via `league.box_scores(matchup_period=M, scoring_period=N)`. **Both arguments are required**: espn-api silently ignores `scoring_period` when `matchup_period` is omitted and falls back to the current week, causing every historical data point to return today's score (flat line). `get_player_season()` fetches all scoring periods YTD in parallel using `asyncio.Semaphore(10)` with correct per-period matchup_period mapping: `mp = min(int((sp-1) / sp_per_mp) + 1, current_mp)`. Results cached 30 min (trends) / 1 h (season).
- **`services/mlb_service.py`** — `get_pitcher_schedule(days)` fetches the MLB schedule with `hydrate=probablePitcher` and cross-references against roster SPs by name; `get_team_game_counts(days)` returns a `dict[str, int]` of ESPN abbreviation → games count. Uses `ESPN_TO_MLB_ID` / `MLB_ID_TO_ABBR` dicts. TTL: 2 h for pitcher schedule, 1 h for game counts. ESPN API does not expose probable pitcher data — MLB Stats API is the only source.
- **`services/fangraphs_service.py`** — Fetches batting + pitching WAR from FanGraphs leaders API. Returns `dict[str, float]` keyed by `_normalize(name)`. Two-way players have batting and pitching WAR summed. Cached 4 h. Failures return `{}` without caching so the next request retries.
- **`services/lineup_service.py`** — Fetches roster, pitcher schedule (days=7), and game counts in parallel via `asyncio.gather`. For each active-slot player, computes `week_score = starts * avg_points` (SP) or `games * avg_points` (everyone else). Suggests swapping in any bench player with a higher week_score who is eligible for the slot. Also computes and returns `projected_score` (sum of week_score for current active lineup). 30-minute TTL cache.
- **`services/matchup_service.py`** — `get_current_matchup()` finds the user's box score for the current matchup period via `league.box_scores(matchup_period=N)`, builds `MatchupTeam` objects for both sides, and computes `win_probability = my_score / total_score`. 5-minute TTL cache.
- **`services/standings_service.py`** — Computes `points_for` by iterating `team.schedule` and summing `home_final_score` / `away_final_score` per matchup (espn-api's baseball `Team` has no `points_for` attribute). Returns teams sorted by `team.standing`. 1-hour TTL cache.
- **`services/activity_service.py`** — Calls `league.recent_activity(size=N)`, filters to add/drop actions only (excludes trades), then enriches each transaction by looking up the player in all team rosters to attach `avg_points`, `war` (from FanGraphs), `position`, and `injury_status`. 5-minute TTL cache.
- **`services/waiver_service.py`** — Fetches `league.free_agents(size=150)`, buckets by position group, and for each position finds the weakest roster player and suggests FAs with a positive `avg_points` delta. 30-minute TTL cache.
- **`routers/roster.py`** — `GET /api/roster`, `GET /api/roster/suggested-lineup`, `POST /api/roster/refresh`.
- **`routers/players.py`** — `GET /api/players/{id}/trends?days=14`, `GET /api/players/{id}/season`, `GET /api/players/compare?a={id}&b={id}`.
- **`routers/pitchers.py`** — `GET /api/pitchers/schedule?days=7`. `days` clamped 1–14.
- **`routers/matchup.py`** — `GET /api/matchup/current`, `POST /api/matchup/refresh`.
- **`routers/standings.py`** — `GET /api/standings`, `POST /api/standings/refresh`.
- **`routers/waiver.py`** — `GET /api/waiver/recommendations`, `POST /api/waiver/refresh`.
- **`routers/activity.py`** — `GET /api/activity/recent`.
- **`models/`** — Pydantic response models: `player.py` (`PlayerResponse`, `RosterResponse`, `PlayerCompareData`, `PlayerCompareResponse`), `trends.py` (`DataPoint`, `PlayerTrendsResponse`), `lineup.py` (`LineupSuggestion`, `SuggestedLineupResponse`), `schedule.py` (`PitcherStart`, `PitcherScheduleResponse`), `matchup.py` (`MatchupPlayer`, `MatchupTeam`, `MatchupResponse`), `standing.py` (`TeamStanding`, `StandingsResponse`), `waiver.py` (`FreeAgent`, `WaiverRecommendation`, `PositionGroup`, `WaiverResponse`), `activity.py` (`TransactionItem`, `RecentActivityResponse`).

**Frontend (`frontend/src/`)**

- **`App.tsx`** — Root component. Fetches roster + suggested lineup on load, auto-refreshes every 10 min. Hash-based navigation (`#dashboard`, `#roster`, `#waivers`). Two-column grid: left (roster, wire activity, lineup optimizer, trade analyzer, pitcher calendar), right (standings, waiver recommendations).
- **`components/RosterTable.tsx`** — Sortable player table (active slots first, then bench/IL). Selected row highlights; `renderExpanded` prop injects an inline expansion row directly below the selected player.
- **`components/PlayerCard.tsx`** — Inline panel below the clicked row. Two views: Season (bar chart via `/api/players/{id}/season`) and Recent (line chart via `/api/players/{id}/trends`). Shows season total, avg/game, WAR, and last-N-day total.
- **`components/SeasonChart.tsx`** — Recharts `BarChart` grouping daily `DataPoint`s into 7-day weekly buckets. Best week = orange, current week = cyan, others = neutral.
- **`components/ScoringChart.tsx`** — Recharts `LineChart` for recent trend (daily points on Y, date on X).
- **`components/MatchupView.tsx`** — Live week scoreboard. My score in orange, opponent in cyan. Progress bar shows relative score; win probability displayed below.
- **`components/RecentActivity.tsx`** — "Wire Activity" card. Shows last 5 add/drops with color-coded ADD/DROP badges, player position, avg points, WAR, injury status, team name, and relative timestamp.
- **`components/LineupOptimizer.tsx`** — Fetches `GET /api/roster/suggested-lineup`. Amber suggestion cards when changes available; green "optimized" banner when none. Shows projected week score.
- **`components/TradeAnalyzer.tsx`** — Two player dropdowns, 4-stat comparison grid (avg pts, season, WAR, games this week), dual-line trend chart via `/api/players/compare` and trend endpoints.
- **`components/StandingsCard.tsx`** — Full league standings table. User's team name in orange, live rank chip.
- **`components/WaiverRecommendations.tsx`** — Waiver upgrade suggestions with position filter tabs (ALL + each position with recommendations).
- **`components/PitcherCalendar.tsx`** — SP × day grid. Fetches `/api/pitchers/schedule`. Orange "vs" for home starts, green "@" for away. 7/10/14-day selector.
- **`components/ComparisonChart.tsx`** — Dual-line Recharts chart for trade analyzer overlay.
- **`types.ts`** — TypeScript interfaces mirroring all backend Pydantic models.

### Key design details

- **Async wrapping**: `espn-api` is fully synchronous. All calls into it must be wrapped with `asyncio.to_thread()` in async service functions to avoid blocking the event loop.
- **Team identification**: The user's fantasy team is identified by matching `SWID` against `team.owners[*].id`. Falls back to `league.teams[0]` if no match (useful for leagues where owner data is unavailable).
- **Scoring period → date**: `league.scoringPeriodId` is the current day's period number. Historical dates are derived as `today - timedelta(days=(current_sp - sp))` — no hardcoded season-start dates needed.
- **Season data parallel fetch**: `get_player_season()` fires up to 10 concurrent ESPN calls (`asyncio.Semaphore(10)`). Each call must pass the correct `matchup_period` for that `scoring_period`, computed as `mp = min(int((sp-1) / sp_per_mp) + 1, current_mp)` where `sp_per_mp = current_sp / current_mp`.
- **Cache TTLs**: Roster 5 min, scoring trends 30 min, season 1 h, lineup suggestions 30 min, matchup 5 min, standings 1 h, pitcher schedule 2 h, activity 5 min, WAR 4 h. On roster TTL miss, `get_roster()` calls `_refresh_league()` — not `_league_instance()` — to guarantee a fresh ESPN fetch.
- **Slot strings**: espn-api's `POSITION_MAP` converts slot IDs → strings before we ever see them. `player.lineupSlot` and `player.eligibleSlots` are already strings (`"SP"`, `"BE"`, `"UTIL"`, etc.). Do not maintain a separate `SLOT_MAP`. Active slot strings include `"OF"`, `"2B/SS"`, `"1B/3B"`, `"IF"`, `"DH"` — these must be in `ACTIVE_SLOTS` in both `lineup_service.py` and `RosterTable.tsx`.
- **Stat keys**: espn-api baseball stores stats as `{'points': X, 'breakdown': Y}` under `player.stats[scoringPeriodId]`. Key `0` is the season aggregate. `player.total_points` is pre-computed by espn-api — use that attribute directly. The keys are `'points'` and `'projected_points'`; never `'applied_total'` or `'applied_avg'` (those are football-module conventions).
- **activity_service player lookup**: `league.recent_activity()` returns player names as strings (the `player_map` in espn-api's base league maps IDs → names, not Player objects). Stats are enriched by cross-referencing the name against `league.teams[*].roster` via a normalized-name dict. Players no longer on any roster (recently dropped free agents) will have `None` for stats.
- **Frontend proxy**: Vite's `server.proxy` forwards `/api` to `localhost:8002`. Never use absolute backend URLs in frontend code.
- **Tailwind**: Uses `@tailwindcss/vite` plugin (v4 approach) — no `tailwind.config.js` needed. Import is `@import "tailwindcss"` in `index.css`.
