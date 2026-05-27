import { useEffect, useState } from 'react'
import axios from 'axios'
import type { WaiverResponse, PositionGroup, WaiverRecommendation } from '../types'
import ComparisonChart from './ComparisonChart'

function WaiverGroup({ group, onSelect }: { group: PositionGroup; onSelect: (rec: WaiverRecommendation) => void }) {
  return (
    <div className="wv-group">
      <div className="wv">
        {group.recommendations.map(rec => (
          <div key={rec.add.player_id} className="wvrow" onClick={() => onSelect(rec)}>
            <div className="wv-pos">{group.position}</div>
            <div>
              <div className="name">{rec.add.name}</div>
              <div className="swap">drop {rec.drop_name}</div>
            </div>
            <div className="mono" style={{ fontSize: 11, color: 'var(--ink-dim)' }}>
              {rec.add.percent_owned.toFixed(0)}%
            </div>
            <div className="delta">+{rec.points_delta.toFixed(1)}</div>
            <button
              className="add-btn"
              onClick={e => { e.stopPropagation(); onSelect(rec) }}
            >
              View
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function WaiverRecommendations() {
  const [data, setData] = useState<WaiverResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<WaiverRecommendation | null>(null)
  const [activePos, setActivePos] = useState<string>('ALL')

  async function load(refresh = false) {
    setLoading(true)
    setError(null)
    try {
      const res = await axios[refresh ? 'post' : 'get']<WaiverResponse>(
        refresh ? '/api/waiver/refresh' : '/api/waiver/recommendations'
      )
      setData(res.data)
      setActivePos('ALL')
    } catch (e) {
      setError(axios.isAxiosError(e) ? e.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const positions = data ? ['ALL', ...data.groups.map(g => g.position)] : ['ALL']
  const filtered = data
    ? (activePos === 'ALL' ? data.groups : data.groups.filter(g => g.position === activePos))
    : []

  return (
    <div className="card">
      <div className="card-head">
        <h3>Waiver Wire</h3>
        <button className="btn-ghost" onClick={() => load(true)} disabled={loading}>
          {loading ? '…' : 'Refresh'}
        </button>
      </div>

      {/* Position filter tabs */}
      {data && data.groups.length > 0 && (
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
          {positions.map(pos => (
            <button
              key={pos}
              className={`day-tab${activePos === pos ? ' active' : ''}`}
              onClick={() => setActivePos(pos)}
            >
              {pos}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="alert red" style={{ marginBottom: 8 }}>
          <span className="led-dot" style={{ background: 'var(--red)' }} />
          <div className="msg">{error}</div>
          <button onClick={() => load()}>Retry</button>
        </div>
      )}

      {loading && !data && <div className="state-loading">FETCHING FREE AGENTS…</div>}

      {data && filtered.length === 0 && (
        <div className="alert neon">
          <span className="led-dot" style={{ background: 'var(--neon)' }} />
          <div className="msg">
            {activePos === 'ALL'
              ? 'No upgrades found — roster looks strong at every position'
              : `No ${activePos} upgrades available`}
          </div>
        </div>
      )}

      {filtered.map(group => (
        <WaiverGroup key={group.position} group={group} onSelect={setSelected} />
      ))}

      {selected && (
        <ComparisonChart recommendation={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  )
}
