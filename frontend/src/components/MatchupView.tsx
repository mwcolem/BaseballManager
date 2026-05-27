import { useEffect, useState } from 'react'
import axios from 'axios'
import type { MatchupResponse } from '../types'

const ACTIVE_SLOTS = new Set([
  'C','1B','2B','3B','SS','OF','2B/SS','1B/3B','LF','CF','RF','DH','UTIL','IF','SP','RP','P',
])

export default function MatchupView() {
  const [data, setData] = useState<MatchupResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load(refresh = false) {
    setLoading(true)
    setError(null)
    try {
      const res = await axios[refresh ? 'post' : 'get']<MatchupResponse>(
        refresh ? '/api/matchup/refresh' : '/api/matchup/current'
      )
      setData(res.data)
    } catch (e) {
      setError(axios.isAxiosError(e) ? (e.response?.data?.detail ?? e.message) : 'Failed to load matchup')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  if (loading) {
    return (
      <div className="scoreboard">
        <span className="label">Week Matchup</span>
        <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--ink-mute)', fontFamily: "'DM Mono', monospace", fontSize: 11, letterSpacing: '.1em' }}>
          LOADING…
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="scoreboard">
        <span className="label">Week Matchup</span>
        <div style={{ textAlign: 'center', padding: '16px 0', color: 'var(--ink-mute)', fontSize: 12 }}>
          {error ?? 'No matchup data'}
        </div>
        <button className="btn-ghost" onClick={() => load(true)} style={{ margin: '0 auto', display: 'block', fontSize: 11 }}>
          Retry
        </button>
      </div>
    )
  }

  const { my_team, opponent, matchup_period, win_probability } = data
  const totalScore = my_team.score + opponent.score
  const myFrac = totalScore > 0 ? my_team.score / totalScore : 0.5

  const myActivePts = my_team.players
    .filter(p => ACTIVE_SLOTS.has(p.lineup_slot))
    .reduce((s, p) => s + p.points, 0)
  const oppActivePts = opponent.players
    .filter(p => ACTIVE_SLOTS.has(p.lineup_slot))
    .reduce((s, p) => s + p.points, 0)

  return (
    <div className="scoreboard">
      <span className="label">Week {matchup_period} · vs {opponent.team_name}</span>
      <div className="sb-grid">
        <div className="sb-team" style={{ textAlign: 'right', alignItems: 'flex-end' }}>
          <div className="name">{my_team.team_name}</div>
          <div className="sub">
            {my_team.players.filter(p => ACTIVE_SLOTS.has(p.lineup_slot)).length} starters
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div className="sb-score led" style={{ color: 'var(--neon)' }}>
            {myActivePts.toFixed(1)}
          </div>
          <div className="sb-sep mono">·</div>
          <div className="sb-score led" style={{ color: 'var(--cyan)' }}>
            {oppActivePts.toFixed(1)}
          </div>
        </div>
        <div className="sb-team">
          <div className="name">{opponent.team_name}</div>
          <div className="sub">
            {opponent.players.filter(p => ACTIVE_SLOTS.has(p.lineup_slot)).length} starters
          </div>
        </div>
      </div>
      <div className="sb-bar">
        <i className="me" style={{ flex: myFrac }} />
        <i className="op" style={{ flex: 1 - myFrac }} />
      </div>
      <div className="sb-meta">
        <span>{(win_probability * 100).toFixed(0)}% win prob</span>
        <span className="mono">Wk {matchup_period}</span>
      </div>
    </div>
  )
}
