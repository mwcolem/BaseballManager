import { useEffect, useState, Fragment } from 'react'
import axios from 'axios'
import type { PitcherScheduleResponse, PitcherStart } from '../types'

function localDateRange(days: number): string[] {
  const now = new Date()
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
}

function formatDayHeader(iso: string, isToday: boolean): string {
  if (isToday) return 'Today'
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric' })
}

export default function PitcherCalendar() {
  const [schedule, setSchedule] = useState<PitcherScheduleResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [days, setDays] = useState(7)

  useEffect(() => {
    setLoading(true)
    setError(null)
    axios
      .get<PitcherScheduleResponse>(`/api/pitchers/schedule?days=${days}`)
      .then(res => setSchedule(res.data))
      .catch(e => setError(axios.isAxiosError(e) ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [days])

  const dates = localDateRange(days)

  const pitchers = schedule
    ? [...new Map(schedule.starts.map(s => [s.player_id, s])).values()]
        .sort((a, b) => a.pitcher_name.localeCompare(b.pitcher_name))
    : []

  const startMap = new Map<string, PitcherStart>(
    (schedule?.starts ?? []).map(s => [`${s.player_id}:${s.date}`, s])
  )

  const cols = `170px repeat(${days}, 1fr)`

  return (
    <div className="card">
      <div className="card-head">
        <h3>Pitcher Schedule · 2-Start Finder</h3>
        <div className="h-meta" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select
            className="ctrl-select"
            value={days}
            onChange={e => setDays(Number(e.target.value))}
          >
            <option value={7}>7 days</option>
            <option value={10}>10 days</option>
            <option value={14}>14 days</option>
          </select>
        </div>
      </div>

      {loading && <div className="state-loading">LOADING SCHEDULE…</div>}
      {error && <div className="state-error">{error}</div>}

      {schedule && !loading && pitchers.length === 0 && (
        <div className="state-empty">NO PROBABLE STARTERS IN NEXT {days} DAYS</div>
      )}

      {schedule && !loading && pitchers.length > 0 && (
        <div className="matrix" style={{ overflowX: 'auto' }}>
          <div className="matrix-inner" style={{ display: 'grid', gridTemplateColumns: cols, minWidth: 0 }}>
            {/* Header */}
            <div className="mh">Pitcher</div>
            {dates.map((d, i) => (
              <div key={d} className={`mh${i === 0 ? ' today' : ''}`}>
                {formatDayHeader(d, i === 0)}
              </div>
            ))}

            {/* Rows */}
            {pitchers.map(pitcher => (
              <Fragment key={pitcher.player_id}>
                <div className="mp">
                  <div className="name">{pitcher.pitcher_name}</div>
                  <div className="sub">{pitcher.mlb_team}</div>
                </div>
                {dates.map(d => {
                  const start = startMap.get(`${pitcher.player_id}:${d}`)
                  if (!start) return <div key={d} className="mc">—</div>
                  const home = start.home_away === 'home'
                  return (
                    <div key={d} className={`mc ${home ? 'home' : 'away'}`}>
                      {home ? 'vs' : '@'} {start.opponent}
                    </div>
                  )
                })}
              </Fragment>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
