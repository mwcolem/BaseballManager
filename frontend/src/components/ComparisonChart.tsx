import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import {
  CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { PlayerTrendsResponse, WaiverRecommendation } from '../types'

interface Props {
  recommendation: WaiverRecommendation
  onClose: () => void
}

function fmtDate(d: string) {
  const dt = new Date(d + 'T00:00:00')
  return `${dt.getMonth() + 1}/${dt.getDate()}`
}

export default function ComparisonChart({ recommendation, onClose }: Props) {
  const [days, setDays] = useState(14)
  const [addTrends, setAddTrends] = useState<PlayerTrendsResponse | null>(null)
  const [dropTrends, setDropTrends] = useState<PlayerTrendsResponse | null>(null)
  const [loading, setLoading] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const [addRes, dropRes] = await Promise.all([
        axios.get<PlayerTrendsResponse>(`/api/players/${recommendation.add.player_id}/trends?days=${days}`),
        axios.get<PlayerTrendsResponse>(`/api/players/${recommendation.drop_player_id}/trends?days=${days}`),
      ])
      setAddTrends(addRes.data)
      setDropTrends(dropRes.data)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [days])

  const chartData = useMemo(() => {
    if (!addTrends || !dropTrends) return []
    const map: Record<string, { date: string; add: number; drop: number }> = {}
    for (const d of addTrends.data) map[d.date] = { date: d.date, add: d.points, drop: 0 }
    for (const d of dropTrends.data) {
      if (map[d.date]) map[d.date].drop = d.points
      else map[d.date] = { date: d.date, add: 0, drop: d.points }
    }
    return Object.values(map).sort((a, b) => a.date.localeCompare(b.date))
  }, [addTrends, dropTrends])

  const addAllZero = addTrends?.data.every(d => d.points === 0)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={e => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div className="modal-title">Scoring Comparison</div>
            <div className="modal-sub">
              <span style={{ color: 'var(--neon)' }}>{recommendation.add.name}</span>
              <span style={{ color: 'var(--ink-mute)', margin: '0 6px' }}>vs</span>
              <span style={{ color: 'var(--amber)' }}>{recommendation.drop_name}</span>
              <span style={{ color: 'var(--ink-mute)', marginLeft: 8 }}>
                Δ avg +{recommendation.points_delta.toFixed(2)} pts/game
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="day-tabs">
              {[7, 14, 30].map(d => (
                <button
                  key={d}
                  className={`day-tab${days === d ? ' active' : ''}`}
                  onClick={() => setDays(d)}
                >
                  {d}d
                </button>
              ))}
            </div>
            <button className="modal-close" onClick={onClose}>×</button>
          </div>
        </div>

        {loading ? (
          <div className="state-loading" style={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            LOADING…
          </div>
        ) : (
          <>
            {addAllZero && (
              <div className="alert amber" style={{ marginBottom: 12 }}>
                <span className="led-dot" style={{ background: 'var(--amber)' }} />
                <div className="msg">
                  No scoring history for {recommendation.add.name} — may not have been rostered this season
                </div>
              </div>
            )}
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: -8, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
                <XAxis dataKey="date" tickFormatter={fmtDate} tick={{ fontSize: 11, fill: 'var(--ink-mute)' }} />
                <YAxis tick={{ fontSize: 11, fill: 'var(--ink-mute)' }} width={32} />
                <Tooltip
                  labelFormatter={(label) => typeof label === 'string' ? fmtDate(label) : label}
                  formatter={(v, name) => [typeof v === 'number' ? v.toFixed(1) : v, name]}
                  contentStyle={{
                    background: 'var(--panel-2)',
                    border: '1px solid var(--line-2)',
                    borderRadius: 8, fontSize: 12, color: 'var(--ink)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: 'var(--ink-dim)' }} />
                <Line
                  type="monotone" dataKey="add" name={recommendation.add.name}
                  stroke="var(--neon)" strokeWidth={2} dot={false} activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone" dataKey="drop" name={recommendation.drop_name}
                  stroke="var(--amber)" strokeWidth={2} strokeDasharray="4 2"
                  dot={false} activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </>
        )}
      </div>
    </div>
  )
}
