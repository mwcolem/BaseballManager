import { useEffect, useState } from 'react'
import axios from 'axios'
import type { RecentActivityResponse, TransactionItem } from '../types'

const ACTION_LABEL: Record<string, string> = {
  'FA ADDED': 'ADD',
  'WAIVER ADDED': 'ADD',
  'DROPPED': 'DROP',
}

const ACTION_COLOR: Record<string, string> = {
  'FA ADDED': 'var(--green)',
  'WAIVER ADDED': 'var(--cyan)',
  'DROPPED': 'var(--red)',
}

function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

function Row({ tx }: { tx: TransactionItem }) {
  const label = ACTION_LABEL[tx.action] ?? tx.action
  const color = ACTION_COLOR[tx.action] ?? 'var(--ink-dim)'
  const isAdd = label === 'ADD'

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: '36px 1fr auto',
      alignItems: 'center',
      gap: '0 10px',
      padding: '8px 0',
      borderBottom: '1px solid var(--line)',
    }}>
      <span style={{
        fontFamily: "'DM Mono', monospace",
        fontSize: 10,
        fontWeight: 700,
        color,
        background: `${color}18`,
        border: `1px solid ${color}44`,
        borderRadius: 4,
        padding: '2px 4px',
        textAlign: 'center',
        letterSpacing: '0.04em',
      }}>
        {label}
      </span>

      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 500, color: isAdd ? 'var(--ink)' : 'var(--ink-dim)' }}>
            {tx.player_name}
          </span>
          {tx.position && (
            <span style={{ fontSize: 11, color: 'var(--ink-mute)' }}>{tx.position}</span>
          )}
          {tx.avg_points != null && (
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: 'var(--neon)' }}>
              {tx.avg_points.toFixed(2)} avg
            </span>
          )}
          {tx.war != null && (
            <span style={{ fontFamily: "'DM Mono', monospace", fontSize: 11, color: 'var(--cyan)' }}>
              WAR {tx.war.toFixed(1)}
            </span>
          )}
          {tx.injury_status && (
            <span className="chip warn" style={{ fontSize: 10, padding: '1px 5px' }}>
              {tx.injury_status}
            </span>
          )}
        </div>
        <div style={{ fontSize: 11, color: 'var(--ink-mute)', marginTop: 2 }}>
          {tx.team_name}
        </div>
      </div>

      <div style={{ fontSize: 11, fontFamily: "'DM Mono', monospace", color: 'var(--ink-mute)', textAlign: 'right' }}>
        {relTime(tx.date)}
      </div>
    </div>
  )
}

export default function RecentActivity() {
  const [data, setData] = useState<RecentActivityResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    axios.get<RecentActivityResponse>('/api/activity/recent')
      .then(res => setData(res.data))
      .catch(e => setError(axios.isAxiosError(e) ? e.message : 'Failed to load'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="card">
      <div className="card-head">
        <h3>Wire Activity</h3>
        <span className="chip">Last 5 moves</span>
      </div>

      {loading && <div className="state-loading" style={{ padding: '20px 0' }}>LOADING…</div>}
      {error && (
        <div className="state-error" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {error}
          <button
            className="btn-ghost"
            style={{ fontSize: 11, padding: '2px 8px' }}
            onClick={() => {
              setError(null)
              setLoading(true)
              axios.get<RecentActivityResponse>('/api/activity/recent')
                .then(res => setData(res.data))
                .catch(e => setError(axios.isAxiosError(e) ? e.message : 'Failed to load'))
                .finally(() => setLoading(false))
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && data && (
        data.transactions.length === 0
          ? <div className="state-empty">NO RECENT ACTIVITY</div>
          : <div>
              {data.transactions.map((tx, i) => <Row key={i} tx={tx} />)}
            </div>
      )}
    </div>
  )
}
