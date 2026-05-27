import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import LineupOptimizer from './components/LineupOptimizer'
import RecentActivity from './components/RecentActivity'
import MatchupView from './components/MatchupView'
import PitcherCalendar from './components/PitcherCalendar'
import PlayerCard from './components/PlayerCard'
import RosterTable from './components/RosterTable'
import StandingsCard from './components/StandingsCard'
import TradeAnalyzer from './components/TradeAnalyzer'
import WaiverRecommendations from './components/WaiverRecommendations'
import type { Player, RosterResponse, SuggestedLineupResponse } from './types'

const ACTIVE_SLOTS = new Set([
  'C','1B','2B','3B','SS','OF','2B/SS','1B/3B','LF','CF','RF','DH','UTIL','IF','SP','RP','P',
])

function relTime(date: Date): string {
  const mins = Math.floor((Date.now() - date.getTime()) / 60_000)
  if (mins < 1) return 'just now'
  if (mins === 1) return '1 min ago'
  return `${mins} min ago`
}

// ---- TopNav ----------------------------------------------------------------

function TopNav({
  teamName, onRefresh, loading, lastUpdated,
}: {
  teamName?: string
  onRefresh: () => void
  loading: boolean
  lastUpdated: Date | null
}) {
  const [, tick] = useState(0)
  const [hash, setHash] = useState(window.location.hash || '#dashboard')

  useEffect(() => {
    const id = setInterval(() => tick(n => n + 1), 30_000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash || '#dashboard')
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  function navLink(label: string, href: string) {
    return (
      <a
        href={href}
        className={hash === href ? 'active' : ''}
        onClick={() => setHash(href)}
      >
        {label}
      </a>
    )
  }

  return (
    <div className="topnav">
      <div className="logo">
        <span className="ball" />
        No, No, Nanette
      </div>
      <nav className="topnav-nav">
        {navLink('Dashboard', '#dashboard')}
        {navLink('Roster', '#roster')}
        {navLink('Waivers', '#waivers')}
      </nav>
      <div className="nav-spacer" />
      {lastUpdated && (
        <span className="chip" style={{ marginRight: 4 }}>
          {relTime(lastUpdated)}
        </span>
      )}
      <button onClick={onRefresh} disabled={loading} className="btn-ghost" style={{ marginRight: 8 }}>
        {loading ? '…' : 'Refresh'}
      </button>
      <div className="topnav-user">
        <div className="avatar">N</div>
        <div className="mono" style={{ fontSize: 12, color: 'var(--ink-dim)' }}>
          {teamName ?? '—'} · 2025
        </div>
      </div>
    </div>
  )
}

// ---- Hero ------------------------------------------------------------------

function Hero({
  roster,
  suggestions,
}: {
  roster: RosterResponse | null
  suggestions: SuggestedLineupResponse | null
}) {
  const players = roster?.players ?? []
  const active = players.filter(p => ACTIVE_SLOTS.has(p.lineup_slot))
  const injuredActive = active.filter(p => p.injured)
  const bench = players.filter(p => p.lineup_slot === 'BE')
  const seasonTotal = active.reduce((s, p) => s + p.total_points, 0)
  const projectedScore = suggestions?.projected_score ?? null
  const suggCount = suggestions?.suggestions.length ?? 0
  const alertCount = injuredActive.length + (suggCount > 0 ? 1 : 0)

  return (
    <section className="hero">
      <div className="hero-row">

        {/* Team summary */}
        <div className="team">
          <span className="label">My Franchise</span>
          <div className="team-name">{roster?.team_name ?? '—'}</div>
          <div className="team-meta">
            <span className="mono">{active.length} active · {bench.length} BE</span>
            {injuredActive.length > 0 && (
              <span style={{ color: 'var(--red)', fontWeight: 600 }}>
                · {injuredActive.length} injured
              </span>
            )}
          </div>
          <div className="stat-row">
            <div className="stat">
              <div className="label">Season Pts</div>
              <div className="v led" style={{ color: 'var(--neon)', fontSize: 20 }}>
                {roster ? seasonTotal.toFixed(0) : '—'}
              </div>
            </div>
            <div className="stat">
              <div className="label">Proj Week</div>
              <div className="v led" style={{ color: 'var(--cyan)', fontSize: 20 }}>
                {projectedScore != null ? projectedScore.toFixed(1) : '—'}
              </div>
            </div>
            <div className="stat">
              <div className="label">Injured</div>
              <div className="v" style={{ color: injuredActive.length > 0 ? 'var(--red)' : 'var(--green)', fontSize: 22 }}>
                {roster ? injuredActive.length : '—'}
              </div>
            </div>
            <div className="stat">
              <div className="label">Moves</div>
              <div className="v" style={{ color: 'var(--neon)', fontSize: 22 }}>
                {suggestions ? suggCount : '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Live matchup scoreboard */}
        <MatchupView />

        {/* Alerts */}
        <div className="alerts">
          <span className="label">
            Dugout Alerts{alertCount > 0 ? ` · ${alertCount} require action` : ' · All clear'}
          </span>

          {alertCount === 0 && (
            <div className="alert neon">
              <span className="led-dot" style={{ background: 'var(--neon)' }} />
              <div className="msg">Lineup fully optimized — no actions needed</div>
            </div>
          )}

          {injuredActive.slice(0, 2).map(p => (
            <div key={p.player_id} className="alert red">
              <span className="led-dot" style={{ background: 'var(--red)' }} />
              <div className="msg">
                {p.name}
                <span className="meta">{p.injury_status ?? 'INJ'} · {p.lineup_slot} slot</span>
              </div>
            </div>
          ))}

          {suggCount > 0 && (
            <div className="alert amber">
              <span className="led-dot" style={{ background: 'var(--amber)' }} />
              <div className="msg">
                {suggCount} lineup change{suggCount !== 1 ? 's' : ''} suggested
                <span className="meta">see Skipper's Suggestions below</span>
              </div>
            </div>
          )}
        </div>

      </div>
    </section>
  )
}

// ---- Ticker ----------------------------------------------------------------

function Ticker() {
  return (
    <div className="ticker">
      <span><b>NO, NO, NANETTE</b> · Fantasy Baseball 2025</span>
      <span>·</span>
      <span><b>LINEUP LOCK</b> · Weekly Sunday 11:59 PM ET</span>
      <span>·</span>
      <span><b>WAIVERS</b> · Tue / Thu / Sat 3 AM ET</span>
      <span>·</span>
      <span>Data: <b>ESPN Fantasy API</b> · <b>MLB Stats API</b> · <b>FanGraphs WAR</b></span>
      <span>·</span>
      <span>Auto-refresh every <b>10 min</b></span>
    </div>
  )
}

// ---- App -------------------------------------------------------------------

export default function App() {
  const [roster, setRoster] = useState<RosterResponse | null>(null)
  const [suggestions, setSuggestions] = useState<SuggestedLineupResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const autoRefreshRef = useRef<ReturnType<typeof setInterval> | null>(null)

  function handleSelectPlayer(player: Player) {
    setSelectedPlayer(prev => prev?.player_id === player.player_id ? null : player)
  }

  async function fetchAll() {
    setLoading(true)
    setError(null)
    try {
      const [rosterRes, suggestRes] = await Promise.allSettled([
        axios.get<RosterResponse>('/api/roster'),
        axios.get<SuggestedLineupResponse>('/api/roster/suggested-lineup'),
      ])
      if (rosterRes.status === 'fulfilled') setRoster(rosterRes.value.data)
      else setError(rosterRes.reason?.message ?? 'Failed to load roster')
      if (suggestRes.status === 'fulfilled') setSuggestions(suggestRes.value.data)
    } finally {
      setLoading(false)
      setLastUpdated(new Date())
    }
  }

  useEffect(() => {
    fetchAll()
    autoRefreshRef.current = setInterval(fetchAll, 10 * 60 * 1000)
    return () => {
      if (autoRefreshRef.current) clearInterval(autoRefreshRef.current)
    }
  }, [])

  const activePlayers = roster?.players ?? []

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      <div className="wrap">
        <TopNav
          teamName={roster?.team_name}
          onRefresh={fetchAll}
          loading={loading}
          lastUpdated={lastUpdated}
        />

        <div id="dashboard" />
        <Hero roster={roster} suggestions={suggestions} />

        {error && (
          <div className="alert red" style={{ marginBottom: 14 }}>
            <span className="led-dot" style={{ background: 'var(--red)' }} />
            <div className="msg">Failed to load roster: {error}</div>
            <button onClick={fetchAll}>Retry</button>
          </div>
        )}

        {loading && !roster && (
          <div className="state-loading" style={{ padding: '60px 0' }}>LOADING ROSTER…</div>
        )}

        {roster && (
          <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 'var(--gap-grid)' }}>

            {/* Left column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
              <div id="roster" className="card">
                <div className="card-head">
                  <h3>Active Roster</h3>
                  <div className="h-meta" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className="chip">
                      {activePlayers.filter(p => ACTIVE_SLOTS.has(p.lineup_slot)).length} active
                    </span>
                    <span className="chip">
                      {activePlayers.filter(p => p.lineup_slot === 'BE').length} BE
                    </span>
                    {activePlayers.some(p => p.injured) && (
                      <span className="chip warn">
                        {activePlayers.filter(p => p.injured).length} IL
                      </span>
                    )}
                  </div>
                </div>
                <RosterTable
                  players={roster.players}
                  selectedId={selectedPlayer?.player_id}
                  onSelect={handleSelectPlayer}
                  renderExpanded={(p) => (
                    <PlayerCard player={p} onClose={() => setSelectedPlayer(null)} />
                  )}
                />
              </div>

              <RecentActivity />
              <LineupOptimizer />
              <TradeAnalyzer players={roster.players} />
              <PitcherCalendar />
            </div>

            {/* Right column */}
            <div id="waivers" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--gap-grid)' }}>
              <StandingsCard />
              <WaiverRecommendations />
            </div>

          </div>
        )}

        <Ticker />
      </div>
    </div>
  )
}
