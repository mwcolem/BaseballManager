# Baseball Manager

A personal fantasy baseball dashboard that pulls live data from ESPN Fantasy and MLB Stats API to help manage your team.

![CI](https://github.com/mwcolem/BaseballManager/actions/workflows/ci.yml/badge.svg)

## Features

- **Roster view** — sortable table with season points, avg/game, WAR (FanGraphs), and injury status
- **Player cards** — click any player to see a season-long scoring chart (weekly buckets) and a recent-trend line chart
- **Live matchup scoreboard** — current week score vs opponent with win probability bar
- **Skipper's Suggestions** — lineup optimizer that compares game counts and probable starts over the next 7 days
- **Wire Activity** — last 5 league add/drops with player stats inline
- **Pitcher calendar** — probable-start grid for your SPs across the next 7–14 days
- **Trade analyzer** — side-by-side stat comparison with overlapping trend charts
- **Waiver recommendations** — per-position upgrade targets sorted by avg points delta
- **League standings** — full table with your position highlighted

## Stack

| Layer | Technology |
|---|---|
| Backend | Python 3.12, FastAPI, uvicorn |
| ESPN data | [`espn-api`](https://pypi.org/project/espn-api/) |
| Pitcher schedules | [MLB Stats API](https://statsapi.mlb.com) |
| WAR | [FanGraphs](https://www.fangraphs.com) leaders API |
| Frontend | React 18, TypeScript, Vite |
| Charts | Recharts |
| Styling | Tailwind CSS v4 |
| Type checking | mypy (strict) |
| Tests | pytest + pytest-asyncio |
| CI | GitHub Actions |

## Setup

### 1. ESPN credentials

Log into [fantasy.espn.com](https://fantasy.espn.com) → DevTools → Application → Cookies → `fantasy.espn.com`. Copy `espn_s2` and `SWID`.

```bash
cp backend/.env.example backend/.env
# Fill in ESPN_S2, SWID, LEAGUE_ID, YEAR
```

### 2. Install dependencies

```bash
# Backend
cd backend && pip install -e ".[dev]"

# Frontend
cd frontend && npm install
```

### 3. Run

```bash
# Both servers in one terminal (frontend: localhost:5175, backend: localhost:8002)
make dev
```

Or separately:

```bash
cd backend && uvicorn app.main:app --reload --port 8002
cd frontend && npm run dev
```

Open [http://localhost:5175](http://localhost:5175).

## API

Swagger docs available at [http://localhost:8002/docs](http://localhost:8002/docs) when the backend is running.

| Endpoint | Description |
|---|---|
| `GET /api/roster` | Your team's roster with stats |
| `GET /api/roster/suggested-lineup` | Lineup suggestions + projected week score |
| `GET /api/players/{id}/trends?days=14` | Daily fantasy points for last N days |
| `GET /api/players/{id}/season` | Full season daily points |
| `GET /api/players/compare?a={id}&b={id}` | Side-by-side player comparison |
| `GET /api/pitchers/schedule?days=7` | Probable starts for your SPs |
| `GET /api/matchup/current` | Current week matchup scores |
| `GET /api/standings` | Full league standings |
| `GET /api/waiver/recommendations` | Waiver wire upgrades by position |
| `GET /api/activity/recent` | Last 5 add/drops in the league |

## Development

```bash
cd backend

# Type check
python -m mypy app/

# Tests
python -m pytest tests/ -v

# Tests with coverage
python -m coverage run -m pytest tests/ && python -m coverage report --include="app/*"
```

CI runs mypy and the full test suite on every pull request via `.github/workflows/ci.yml`.

## Architecture notes

- **Async**: `espn-api` is synchronous. Every call into it is wrapped with `asyncio.to_thread()` to avoid blocking FastAPI's event loop.
- **Caching**: In-process TTL cache (`app/cache.py`) — 5 min for roster, 30 min for scoring trends, 1–2 h for schedule/standings data.
- **Season chart**: Fetches all scoring periods in parallel (up to 10 concurrent ESPN calls via `asyncio.Semaphore`) then groups into weekly buckets for display. Both `matchup_period` and `scoring_period` must be passed to `box_scores()` — ESPN silently ignores `scoring_period` without `matchup_period`.
- **Team identification**: Matched by SWID against `team.owners[*].id`. Falls back to `league.teams[0]` if the league doesn't expose owner data.
- **WAR**: FanGraphs batting + pitching leaders fetched once, normalized by stripping accents, cached 4 hours.
