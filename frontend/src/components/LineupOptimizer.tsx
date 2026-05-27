import { useEffect, useState } from 'react'
import axios from 'axios'
import type { LineupSuggestion, SuggestedLineupResponse } from '../types'

function SuggestionCard({ s }: { s: LineupSuggestion }) {
  const fromCls = s.current_slot === 'BE' ? 'slot be' : s.current_slot === 'IL' ? 'slot il' : 'slot'
  return (
    <div className="sgst">
      <div className="move">
        <span className={fromCls}>{s.current_slot}</span>
        <span className="arrow">→</span>
        <span className="slot">{s.suggested_slot}</span>
        <strong className="name">{s.player_name}</strong>
      </div>
      <div className="why">{s.reason}</div>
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
      .then(res => setData(res.data))
      .catch(e => setError(axios.isAxiosError(e) ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { refresh() }, [])

  const count = data?.suggestions.length ?? 0

  return (
    <div className="card">
      <div className="card-head">
        <h3>Skipper's Suggestions</h3>
        <div className="h-meta" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {!loading && data && count > 0 && (
            <span className="chip live">
              <span className="d" />
              {count} move{count !== 1 ? 's' : ''}
            </span>
          )}
          <button className="btn-ghost" onClick={refresh} disabled={loading}>
            {loading ? '…' : 'Refresh'}
          </button>
        </div>
      </div>

      {loading && <div className="state-loading">ANALYZING LINEUP…</div>}

      {error && <div className="state-error">{error}</div>}

      {data && !loading && (
        <>
          {data.notes.map((note, i) => (
            <p key={i} style={{ color: 'var(--ink-dim)', fontSize: 12, margin: '0 0 8px' }}>{note}</p>
          ))}

          {count === 0 ? (
            <div className="alert neon">
              <span className="led-dot" style={{ background: 'var(--neon)' }} />
              <div className="msg">Lineup is optimized — all active slots have games this week</div>
            </div>
          ) : (
            <div className="suggest">
              {data.suggestions.map(s => <SuggestionCard key={s.player_id} s={s} />)}
            </div>
          )}
        </>
      )}
    </div>
  )
}
