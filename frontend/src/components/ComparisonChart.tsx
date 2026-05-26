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

  const addName = recommendation.add.name
  const dropName = recommendation.drop_name

  const addAllZero = addTrends && addTrends.data.every(d => d.points === 0)

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl p-6 w-full max-w-2xl mx-4"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="font-semibold text-gray-900">Scoring Comparison</h3>
            <p className="text-sm text-gray-500 mt-0.5">
              <span className="text-blue-600 font-medium">{addName}</span>
              {' '}
              <span className="text-gray-400">vs</span>
              {' '}
              <span className="text-gray-600 font-medium">{dropName}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            {[7, 14, 30].map(d => (
              <button
                key={d}
                onClick={() => setDays(d)}
                className={`px-2.5 py-1 text-xs rounded-md transition-colors ${
                  days === d
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {d}d
              </button>
            ))}
            <button
              onClick={onClose}
              className="ml-2 text-gray-400 hover:text-gray-600 text-xl leading-none"
            >
              ×
            </button>
          </div>
        </div>

        {loading ? (
          <div className="h-64 flex items-center justify-center text-gray-400 text-sm">
            Loading…
          </div>
        ) : (
          <>
            {addAllZero && (
              <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded px-3 py-2 mb-3">
                No scoring history found for {addName} — they may not have been rostered in any lineup this season.
              </p>
            )}
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="date" tickFormatter={fmtDate} tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} width={32} />
                <Tooltip
                  labelFormatter={fmtDate}
                  formatter={(v: number, name: string) => [v.toFixed(1), name]}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="add"
                  name={addName}
                  stroke="#3b82f6"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
                <Line
                  type="monotone"
                  dataKey="drop"
                  name={dropName}
                  stroke="#9ca3af"
                  strokeWidth={2}
                  strokeDasharray="4 2"
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </>
        )}
      </div>
    </div>
  )
}
