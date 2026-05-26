# Fantasy Baseball Manager - Roadmap

## Tech Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Backend | FastAPI + Python | Async, auto-docs, Pydantic models |
| ESPN Data | `espn-api` (PyPI) | Maintained library wrapping ESPN's undocumented API |
| Pitcher Schedules | MLB Stats API (`statsapi.mlb.com`) | Free, no auth, has probable pitcher data (ESPN doesn't) |
| Frontend | React + Vite + TypeScript | Interactive charts, component model for roster/player cards |
| Charts | Recharts | Native React, good for line/bar scoring trends |
| Styling | Tailwind CSS | Fast utility-class styling for data-dense UI |

## ESPN Credentials Setup

Before the app works, you need two cookies from ESPN:

1. Log into https://fantasy.espn.com in Chrome
2. Open DevTools → Application → Cookies → `fantasy.espn.com`
3. Copy values for `ESPN_S2` and `SWID`
4. Put them in `backend/.env`

## Architecture

```
ESPN Fantasy API ──→ espn_service.py ──┐
                                       ├──→ FastAPI Routers ──→ React Frontend
MLB Stats API ────→ mlb_service.py ───┘         (JSON)         (Recharts, Tables)
```

## Caching Strategy

| Data | TTL | Reason |
|------|-----|--------|
| Roster | 5 min | User may change on ESPN |
| Box scores (past) | 30 min | Immutable once period ends |
| Probable pitchers | 2 hours | Updated 1-2x daily |
| League metadata | 1 hour | Rarely changes |

## Implementation Phases

### Phase 1: Backend Foundation ✅

**Files:**
- `backend/pyproject.toml` — deps: `fastapi`, `uvicorn`, `espn-api`, `httpx`, `pydantic-settings`, `python-dotenv`
- `backend/.env.example` — template: `ESPN_S2=`, `SWID=`, `LEAGUE_ID=`, `YEAR=2025`
- `backend/app/main.py` — FastAPI app with CORS
- `backend/app/config.py` — Pydantic Settings reading `.env`
- `backend/app/services/espn_service.py` — wraps `espn-api` League object
- `backend/app/routers/roster.py` — `GET /api/roster` returning player list

**Key detail:** `espn-api` is synchronous; wrap calls with `asyncio.to_thread()` in FastAPI.

**Verify:** `curl localhost:8000/api/roster` returns JSON with player names.

---

### Phase 2: Frontend Scaffold + Roster Display ✅

**Setup:**
- Scaffold with `npm create vite@latest frontend -- --template react-ts`
- Install: `tailwindcss`, `recharts`, `axios`
- Configure Vite proxy to `localhost:8000` for `/api` routes

**Components:**
- `RosterTable.tsx` — table showing: Name, Position, Team, Today's Status, Season Points, Last 7 Days
- `App.tsx` — layout with header and roster view

**Verify:** Browser at `localhost:5173` shows roster table populated from live ESPN data.

---

### Phase 3: Player Scoring Trends ✅

**Backend:**
- `backend/app/services/scoring_service.py` — iterates `league.box_scores(scoring_period=N)` for each day in lookback window, extracts player's points per day
- `backend/app/routers/players.py` — `GET /api/players/{id}/trends?days=14` returns `[{date, points}]`

**Frontend:**
- `PlayerCard.tsx` — click a player row to expand
- `ScoringChart.tsx` — Recharts LineChart with date on X, points on Y

**Verify:** Click a player, see their scoring graph for last 14 days.

---

### Phase 4: Pitcher Schedule Calendar ✅

**Backend:**
- `backend/app/services/mlb_service.py` — calls MLB Stats API with `hydrate=probablePitcher` and `teamId` filtering
- Static mapping: ESPN team abbreviations → MLB Stats API team IDs
- `backend/app/routers/pitchers.py` — `GET /api/pitchers/schedule?days=7` cross-references roster SPs with probable pitcher data

**Frontend:**
- `PitcherCalendar.tsx` — 7-day grid showing which of your pitchers are starting each day, with opponent and home/away

**Note:** ESPN API does not expose probable pitcher data. MLB Stats API (`statsapi.mlb.com/api/v1/schedule`) is free, requires no auth, and provides this. Relief pitchers are unpredictable and shown as "available daily."

**Verify:** Pitcher calendar shows upcoming probable starters matching MLB data.

---

### Phase 5: Lineup Suggestions ✅

**Backend:**
- `backend/app/services/lineup_service.py` — algorithm: maximize active players with games today, prefer players on hot streaks, start probable pitchers
- `backend/app/routers/roster.py` — `GET /api/roster/suggested-lineup`

**Frontend:**
- `LineupOptimizer.tsx` — shows suggested changes with reasoning (e.g., "Start X — 3-game hitting streak, playing today")

**Verify:** Suggested lineup differs from current when suboptimal players are benched.

---

### Phase 6: Polish ✅

- TTL caching on all ESPN/MLB API calls
- Sortable roster table (all columns)
- FanGraphs WAR integration
- Waiver wire recommendations with side-by-side scoring comparison chart
- Weekly lineup suggestions (game counts over 7-day window)

---

### Phase 7: Matchup, Trade & UX

**Matchup View**
- `backend/app/services/matchup_service.py` — fetches current matchup via `league.box_scores()`, returns both rosters with scores and stat breakdowns
- `backend/app/routers/matchup.py` — `GET /api/matchup/current`
- `frontend/src/components/MatchupView.tsx` — side-by-side view of your roster vs opponent, current score, remaining games

**Trade Analyzer**
- `backend/app/routers/players.py` — `GET /api/players/compare?a={id}&b={id}` returns both players' stats, WAR, schedule
- `frontend/src/components/TradeAnalyzer.tsx` — search/select two players, show WAR, avg pts, upcoming game count, scoring trend overlay (reuses `ComparisonChart`)

**Projected Weekly Score**
- Computed in `lineup_service.py` alongside suggestions — sum of `week_score(player)` across active lineup
- Displayed in the page header as "Projected: X pts this week"

**UX Polish**
- Auto-refresh every 10 minutes with "last updated X min ago" badge
- Loading skeletons on initial page load
- Inline retry on component-level errors (not just top-level Refresh)
- Injured player banner: alert when IL-eligible players are sitting in active slots
- Waiver wire position filter tabs (C / 1B / 2B / … / SP / RP)
