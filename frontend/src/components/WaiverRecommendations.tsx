import { useEffect, useState } from 'react'
import axios from 'axios'
import type { WaiverResponse, PositionGroup, WaiverRecommendation } from '../types'
import ComparisonChart from './ComparisonChart'

function PositionBadge({ pos }: { pos: string }) {
  return (
    <span className="inline-block px-2 py-0.5 rounded text-xs font-mono font-semibold bg-blue-100 text-blue-700 w-8 text-center">
      {pos}
    </span>
  )
}

function GroupTable({ group, onSelect }: { group: PositionGroup; onSelect: (rec: WaiverRecommendation) => void }) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-2">
        <PositionBadge pos={group.position} />
        <span className="text-xs text-gray-400">{group.recommendations.length} recommendation{group.recommendations.length !== 1 ? 's' : ''}</span>
      </div>
      <div className="rounded-lg border border-gray-200 overflow-hidden">
        <table className="min-w-full text-sm">
          <thead className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wide">
            <tr>
              <th className="px-4 py-2 text-left">Add</th>
              <th className="px-4 py-2 text-right">Avg</th>
              <th className="px-4 py-2 text-right">% Own</th>
              <th className="px-4 py-2 text-left pl-6">Drop</th>
              <th className="px-4 py-2 text-right">Avg</th>
              <th className="px-4 py-2 text-right">Δ Avg</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 bg-white">
            {group.recommendations.map((rec) => (
              <tr
                key={rec.add.player_id}
                onClick={() => onSelect(rec)}
                className="cursor-pointer hover:bg-blue-50 transition-colors"
              >
                <td className="px-4 py-2.5">
                  <span className="font-medium text-gray-900">{rec.add.name}</span>
                  <span className="ml-1.5 text-xs text-gray-400">{rec.add.team}</span>
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-gray-700">{rec.add.avg_points.toFixed(2)}</td>
                <td className="px-4 py-2.5 text-right font-mono text-gray-400 text-xs">{rec.add.percent_owned.toFixed(0)}%</td>
                <td className="px-4 py-2.5 pl-6 text-gray-500">
                  <span className="text-xs text-gray-400 mr-1">drop</span>
                  {rec.drop_name}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-gray-400">{rec.drop_avg_points.toFixed(2)}</td>
                <td className="px-4 py-2.5 text-right font-mono font-semibold text-green-600">
                  +{rec.points_delta.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function WaiverRecommendations() {
  const [data, setData] = useState<WaiverResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<WaiverRecommendation | null>(null)

  async function load(refresh = false) {
    setLoading(true)
    setError(null)
    try {
      const res = await axios[refresh ? 'post' : 'get']<WaiverResponse>(
        refresh ? '/api/waiver/refresh' : '/api/waiver/recommendations'
      )
      setData(res.data)
    } catch (e) {
      setError(axios.isAxiosError(e) ? e.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-gray-700">Waiver Wire Recommendations</h2>
        <button
          onClick={() => load(true)}
          disabled={loading}
          className="px-3 py-1.5 text-sm rounded-md bg-white border border-gray-300 text-gray-600 hover:bg-gray-50 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm mb-4">
          {error}
        </div>
      )}

      {loading && !data && (
        <div className="text-center py-12 text-gray-400 text-sm">
          Fetching free agents… this may take a moment.
        </div>
      )}

      {data && data.groups.length === 0 && (
        <div className="p-4 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">
          No upgrades found — your roster looks strong at every position.
        </div>
      )}

      {data && data.groups.map((group) => (
        <GroupTable key={group.position} group={group} onSelect={setSelected} />
      ))}

      {selected && (
        <ComparisonChart recommendation={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  )
}
