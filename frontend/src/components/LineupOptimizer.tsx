import { useEffect, useState } from 'react'
import axios from 'axios'
import type { LineupSuggestion, SuggestedLineupResponse } from '../types'

function SlotBadge({ slot }: { slot: string }) {
  const isPitcher = ['SP', 'RP', 'P'].includes(slot)
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-xs font-mono font-semibold ${
        isPitcher ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
      }`}
    >
      {slot}
    </span>
  )
}

function SuggestionCard({ s }: { s: LineupSuggestion }) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
      <div className="flex items-center gap-2 mb-1">
        <SlotBadge slot={s.suggested_slot} />
        <span className="font-semibold text-gray-900">{s.player_name}</span>
        <span className="text-xs text-gray-400 ml-1">
          ({s.current_slot} → {s.suggested_slot})
        </span>
      </div>
      <p className="text-sm text-gray-600">{s.reason}</p>
    </div>
  )
}

export default function LineupOptimizer() {
  const [data, setData] = useState<SuggestedLineupResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  function refresh() {
    setLoading(true)
    setError(null)
    axios
      .get<SuggestedLineupResponse>('/api/roster/suggested-lineup')
      .then((res) => setData(res.data))
      .catch((e) => setError(axios.isAxiosError(e) ? e.message : 'Failed to load suggestions'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { refresh() }, [])

  const hasSuggestions = (data?.suggestions.length ?? 0) > 0

  return (
    <div className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-semibold text-gray-700">Lineup Suggestions</h2>
        <button
          onClick={refresh}
          disabled={loading}
          className="text-sm text-blue-600 hover:text-blue-800 disabled:opacity-40"
        >
          Refresh
        </button>
      </div>

      {loading && (
        <div className="text-center py-8 text-gray-400 text-sm">Analyzing lineup…</div>
      )}

      {error && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {data && !loading && (
        <>
          {data.notes.map((note, i) => (
            <p key={i} className="text-sm text-gray-500 mb-3">{note}</p>
          ))}

          {!hasSuggestions ? (
            <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-green-700 text-sm font-medium">
              Lineup is optimized for today — all active slots have games.
            </div>
          ) : (
            <div className="space-y-2">
              {data.suggestions.map((s) => (
                <SuggestionCard key={s.player_id} s={s} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
