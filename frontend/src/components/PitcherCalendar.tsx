import { useEffect, useState } from 'react'
import axios from 'axios'
import type { PitcherScheduleResponse, PitcherStart } from '../types'

// Build YYYY-MM-DD strings for the next `days` days in local time
function localDateRange(days: number): string[] {
  const now = new Date()
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })
}

function formatDayHeader(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'numeric',
    day: 'numeric',
  })
}

interface StartCellProps {
  start: PitcherStart
}

function StartCell({ start }: StartCellProps) {
  const isHome = start.home_away === 'home'
  return (
    <span className={`text-xs font-semibold ${isHome ? 'text-blue-600' : 'text-green-700'}`}>
      {isHome ? 'vs' : '@'} {start.opponent}
    </span>
  )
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
      .then((res) => setSchedule(res.data))
      .catch((e) => setError(axios.isAxiosError(e) ? e.message : 'Failed to load schedule'))
      .finally(() => setLoading(false))
  }, [days])

  const dates = localDateRange(days)

  // One row per pitcher who has at least one start in the window
  const pitchers = schedule
    ? [...new Map(schedule.starts.map((s) => [s.player_id, s])).values()].sort((a, b) =>
        a.pitcher_name.localeCompare(b.pitcher_name)
      )
    : []

  // Fast lookup: `${playerId}:${date}` → PitcherStart
  const startMap = new Map<string, PitcherStart>(
    (schedule?.starts ?? []).map((s) => [`${s.player_id}:${s.date}`, s])
  )

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold text-gray-700">Pitcher Schedule</h2>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="text-sm border border-gray-300 rounded px-2 py-1 bg-white"
        >
          <option value={7}>7 days</option>
          <option value={10}>10 days</option>
          <option value={14}>14 days</option>
        </select>
      </div>

      {loading && <div className="text-center py-10 text-gray-400 text-sm">Loading schedule…</div>}

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {schedule && !loading && pitchers.length === 0 && (
        <div className="text-center py-10 text-gray-400 text-sm">
          No probable starters found in the next {days} days
        </div>
      )}

      {schedule && !loading && pitchers.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-xs uppercase tracking-wide">
              <tr>
                <th className="px-4 py-3 text-left sticky left-0 bg-gray-50 z-10">Pitcher</th>
                {dates.map((d) => (
                  <th key={d} className="px-3 py-3 text-center min-w-[90px]">
                    {formatDayHeader(d)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {pitchers.map((pitcher) => (
                <tr key={pitcher.player_id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 sticky left-0 bg-white z-10">
                    <div className="font-medium text-gray-900">{pitcher.pitcher_name}</div>
                    <div className="text-xs text-gray-400">{pitcher.mlb_team}</div>
                  </td>
                  {dates.map((d) => {
                    const start = startMap.get(`${pitcher.player_id}:${d}`)
                    return (
                      <td key={d} className="px-3 py-3 text-center">
                        {start ? <StartCell start={start} /> : <span className="text-gray-200">–</span>}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
