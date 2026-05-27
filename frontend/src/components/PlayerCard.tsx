import { useEffect, useState } from 'react'
import axios from 'axios'
import type { Player, PlayerTrendsResponse } from '../types'
import SeasonChart from './SeasonChart'
import ScoringChart from './ScoringChart'

interface Props {
  player: Player
  onClose: () => void
}

type View = 'season' | 'recent'

export default function PlayerCard({ player, onClose }: Props) {
  const [view, setView] = useState<View>('season')
  const [seasonData, setSeasonData] = useState<PlayerTrendsResponse | null>(null)
  const [recentData, setRecentData] = useState<PlayerTrendsResponse | null>(null)
  const [recentDays, setRecentDays] = useState(14)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch season data on first open
  useEffect(() => {
    if (seasonData || loading) return
    setLoading(true)
    setError(null)
    axios
      .get<PlayerTrendsResponse>(`/api/players/${player.player_id}/season`)
      .then(res => setSeasonData(res.data))
      .catch(e => setError(axios.isAxiosError(e) ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [player.player_id])

  // Fetch recent trends when that view is selected
  useEffect(() => {
    if (view !== 'recent') return
    setLoading(true)
    setError(null)
    axios
      .get<PlayerTrendsResponse>(`/api/players/${player.player_id}/trends?days=${recentDays}`)
      .then(res => setRecentData(res.data))
      .catch(e => setError(axios.isAxiosError(e) ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [player.player_id, view, recentDays])

  const seasonTotal = seasonData?.data.reduce((s, d) => s + d.points, 0) ?? player.total_points
  const recentTotal = recentData?.data.reduce((s, d) => s + d.points, 0) ?? 0

  return (
    <div className="player-panel">
      <div className="player-panel-head">
        <div>
          <div className="name" style={{ fontSize: 15 }}>{player.name}</div>
          <div className="sub" style={{ marginTop: 2 }}>
            {player.position} · {player.team} ·{' '}
            <span className={`slot${player.lineup_slot === 'BE' ? ' be' : player.lineup_slot === 'IL' ? ' il' : ''}`}>
              {player.lineup_slot}
            </span>
            {player.war != null && (
              <span className="mono" style={{ marginLeft: 8, color: 'var(--cyan)', fontSize: 12 }}>
                WAR {player.war.toFixed(1)}
              </span>
            )}
            {player.injured && (
              <span className="chip warn" style={{ marginLeft: 8 }}>{player.injury_status ?? 'INJ'}</span>
            )}
          </div>
        </div>
        <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
      </div>

      {/* Stat strip */}
      <div className="player-panel-stats">
        <div>
          <div className="pstat-label">Season</div>
          <div className="pstat-val">{seasonTotal.toFixed(1)}</div>
        </div>
        <div>
          <div className="pstat-label">Avg / game</div>
          <div className="pstat-val">{player.avg_points.toFixed(2)}</div>
        </div>
        {player.war != null && (
          <div>
            <div className="pstat-label">WAR</div>
            <div className="pstat-val" style={{ color: 'var(--cyan)' }}>{player.war.toFixed(1)}</div>
          </div>
        )}
        {view === 'recent' && recentData && (
          <div>
            <div className="pstat-label">Last {recentDays}d</div>
            <div className="pstat-val">{recentTotal.toFixed(1)}</div>
          </div>
        )}
      </div>

      {/* View toggle + controls */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 10, alignItems: 'center' }}>
        <button
          className={`day-tab${view === 'season' ? ' active' : ''}`}
          onClick={() => setView('season')}
        >
          Season
        </button>
        <button
          className={`day-tab${view === 'recent' ? ' active' : ''}`}
          onClick={() => setView('recent')}
        >
          Recent
        </button>
        {view === 'recent' && (
          <div className="day-tabs" style={{ marginLeft: 4 }}>
            {[7, 14, 30].map(d => (
              <button
                key={d}
                className={`day-tab${recentDays === d ? ' active' : ''}`}
                onClick={() => setRecentDays(d)}
              >
                {d}d
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && (
        <div className="state-loading" style={{ padding: '20px 0' }}>
          {view === 'season' ? 'LOADING SEASON DATA…' : 'LOADING…'}
        </div>
      )}
      {error && <div className="state-error">{error}</div>}

      {!loading && !error && view === 'season' && seasonData && (
        <SeasonChart data={seasonData.data} />
      )}
      {!loading && !error && view === 'recent' && recentData && (
        <ScoringChart data={recentData.data} />
      )}
    </div>
  )
}
