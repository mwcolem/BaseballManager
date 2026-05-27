import { useEffect, useState } from 'react'
import axios from 'axios'
import type { StandingsResponse } from '../types'

function rank(n: number): string {
  if (n === 1) return '1st'
  if (n === 2) return '2nd'
  if (n === 3) return '3rd'
  return `${n}th`
}

export default function StandingsCard() {
  const [data, setData] = useState<StandingsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get<StandingsResponse>('/api/standings')
      setData(res.data)
    } catch (e) {
      setError(axios.isAxiosError(e) ? e.message : 'Failed to load standings')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const myTeam = data?.teams.find(t => t.is_my_team)

  return (
    <div className="card">
      <div className="card-head">
        <h3>League Standings</h3>
        <div className="h-meta" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {myTeam && (
            <span className="chip live">
              <span className="d" />
              {rank(myTeam.rank)} of {data!.teams.length}
            </span>
          )}
          <button className="btn-ghost" onClick={load} disabled={loading}>
            {loading ? '…' : 'Refresh'}
          </button>
        </div>
      </div>

      {loading && <div className="state-loading">LOADING STANDINGS…</div>}

      {error && (
        <div className="alert red">
          <span className="led-dot" style={{ background: 'var(--red)' }} />
          <div className="msg">{error}</div>
          <button onClick={load}>Retry</button>
        </div>
      )}

      {data && !loading && (
        <div className="stand">
          {data.teams.map(t => (
            <>
              <div key={`${t.rank}-rk`} className="rk">
                {String(t.rank).padStart(2, '0')}
              </div>
              <div key={`${t.rank}-nm`} className={`nm${t.is_my_team ? ' me' : ''}`}>
                {t.team_name}
              </div>
              <div key={`${t.rank}-rec`} className="rec">
                {t.wins}–{t.losses}{t.ties > 0 ? `–${t.ties}` : ''}
              </div>
              <div key={`${t.rank}-pts`} className="pts">
                {t.points_for.toFixed(1)}
              </div>
            </>
          ))}
        </div>
      )}
    </div>
  )
}
