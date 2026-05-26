import { useEffect, useState } from 'react'
import axios from 'axios'
import type { Player, PlayerTrendsResponse } from '../types'
import ScoringChart from './ScoringChart'

interface Props {
  player: Player
  onClose: () => void
}

export default function PlayerCard({ player, onClose }: Props) {
  const [trends, setTrends] = useState<PlayerTrendsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [days, setDays] = useState(14)

  useEffect(() => {
    setLoading(true)
    setError(null)
    axios
      .get<PlayerTrendsResponse>(`/api/players/${player.player_id}/trends?days=${days}`)
      .then((res) => setTrends(res.data))
      .catch((e) => setError(axios.isAxiosError(e) ? e.message : 'Failed'))
      .finally(() => setLoading(false))
  }, [player.player_id, days])

  const totalInWindow = trends?.data.reduce((s, d) => s + d.points, 0) ?? 0

  return (
    <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-4">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold text-gray-900 text-base">{player.name}</h3>
          <p className="text-sm text-gray-500">
            {player.position} · {player.team} · {player.lineup_slot}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="text-sm border border-gray-300 rounded px-2 py-1 bg-white"
          >
            <option value={7}>7 days</option>
            <option value={14}>14 days</option>
            <option value={30}>30 days</option>
          </select>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-lg leading-none"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
      </div>

      {loading && <p className="text-sm text-gray-400 text-center py-8">Loading…</p>}
      {error && <p className="text-sm text-red-500 text-center py-4">{error}</p>}

      {trends && !loading && (
        <>
          <div className="flex gap-6 mb-3 text-sm">
            <div>
              <span className="text-gray-500">Last {days}d pts</span>
              <span className="ml-2 font-mono font-semibold text-gray-900">
                {totalInWindow.toFixed(1)}
              </span>
            </div>
            <div>
              <span className="text-gray-500">Season total</span>
              <span className="ml-2 font-mono font-semibold text-gray-900">
                {player.total_points.toFixed(1)}
              </span>
            </div>
            <div>
              <span className="text-gray-500">Avg/day</span>
              <span className="ml-2 font-mono font-semibold text-gray-900">
                {player.avg_points.toFixed(2)}
              </span>
            </div>
          </div>
          <ScoringChart data={trends.data} />
        </>
      )}
    </div>
  )
}
