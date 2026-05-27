import { useMemo, useState } from 'react'
import axios from 'axios'
import {
  CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { Player, PlayerCompareResponse, PlayerTrendsResponse } from '../types'

interface Props {
  players: Player[]
}

function fmtDate(d: string) {
  const dt = new Date(d + 'T00:00:00')
  return `${dt.getMonth() + 1}/${dt.getDate()}`
}

function StatBox({ label, a, b, higherIsBetter = true }: {
  label: string
  a: number | null
  b: number | null
  higherIsBetter?: boolean
}) {
  const aVal = a ?? 0
  const bVal = b ?? 0
  const aWins = higherIsBetter ? aVal > bVal : aVal < bVal
  const bWins = higherIsBetter ? bVal > aVal : bVal < aVal
  return (
    <div style={{ textAlign: 'center' }}>
      <div className="label" style={{ marginBottom: 4 }}>{label}</div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', justifyContent: 'center' }}>
        <span
          className="mono"
          style={{ fontSize: 16, fontWeight: 600, color: aWins ? 'var(--neon)' : 'var(--ink-dim)' }}
        >
          {a != null ? (label === 'WAR' ? a.toFixed(1) : a.toFixed(label === 'Games' ? 0 : 2)) : '—'}
        </span>
        <span style={{ color: 'var(--ink-mute)', fontSize: 11 }}>vs</span>
        <span
          className="mono"
          style={{ fontSize: 16, fontWeight: 600, color: bWins ? 'var(--amber)' : 'var(--ink-dim)' }}
        >
          {b != null ? (label === 'WAR' ? b.toFixed(1) : b.toFixed(label === 'Games' ? 0 : 2)) : '—'}
        </span>
      </div>
    </div>
  )
}

export default function TradeAnalyzer({ players }: Props) {
  const [playerA, setPlayerA] = useState<number | ''>('')
  const [playerB, setPlayerB] = useState<number | ''>('')
  const [compare, setCompare] = useState<PlayerCompareResponse | null>(null)
  const [trendsA, setTrendsA] = useState<PlayerTrendsResponse | null>(null)
  const [trendsB, setTrendsB] = useState<PlayerTrendsResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [days, setDays] = useState(14)

  async function analyze() {
    if (!playerA || !playerB) return
    setLoading(true)
    setError(null)
    setCompare(null)
    setTrendsA(null)
    setTrendsB(null)
    try {
      const [cmpRes, tA, tB] = await Promise.all([
        axios.get<PlayerCompareResponse>(`/api/players/compare?a=${playerA}&b=${playerB}`),
        axios.get<PlayerTrendsResponse>(`/api/players/${playerA}/trends?days=${days}`),
        axios.get<PlayerTrendsResponse>(`/api/players/${playerB}/trends?days=${days}`),
      ])
      setCompare(cmpRes.data)
      setTrendsA(tA.data)
      setTrendsB(tB.data)
    } catch (e) {
      setError(axios.isAxiosError(e) ? (e.response?.data?.detail ?? e.message) : 'Failed to compare')
    } finally {
      setLoading(false)
    }
  }

  const chartData = useMemo(() => {
    if (!trendsA || !trendsB) return []
    const map: Record<string, { date: string; a: number; b: number }> = {}
    for (const d of trendsA.data) map[d.date] = { date: d.date, a: d.points, b: 0 }
    for (const d of trendsB.data) {
      if (map[d.date]) map[d.date].b = d.points
      else map[d.date] = { date: d.date, a: 0, b: d.points }
    }
    return Object.values(map).sort((x, y) => x.date.localeCompare(y.date))
  }, [trendsA, trendsB])

  const nameA = compare?.player_a.name ?? players.find(p => p.player_id === playerA)?.name ?? 'Player A'
  const nameB = compare?.player_b.name ?? players.find(p => p.player_id === playerB)?.name ?? 'Player B'

  return (
    <div className="card">
      <div className="card-head">
        <h3>Trade Analyzer</h3>
        <div className="day-tabs">
          {[7, 14, 30].map(d => (
            <button key={d} className={`day-tab${days === d ? ' active' : ''}`} onClick={() => setDays(d)}>
              {d}d
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 10, marginBottom: 12, alignItems: 'flex-end' }}>
        <div>
          <div className="label" style={{ marginBottom: 4 }}>Give up</div>
          <select
            className="ctrl-select"
            style={{ width: '100%' }}
            value={playerA}
            onChange={e => setPlayerA(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">Select player…</option>
            {players.map(p => (
              <option key={p.player_id} value={p.player_id} disabled={p.player_id === playerB}>
                {p.name} ({p.position} · {p.team})
              </option>
            ))}
          </select>
        </div>
        <div>
          <div className="label" style={{ marginBottom: 4 }}>Receive</div>
          <select
            className="ctrl-select"
            style={{ width: '100%' }}
            value={playerB}
            onChange={e => setPlayerB(e.target.value ? Number(e.target.value) : '')}
          >
            <option value="">Select player…</option>
            {players.map(p => (
              <option key={p.player_id} value={p.player_id} disabled={p.player_id === playerA}>
                {p.name} ({p.position} · {p.team})
              </option>
            ))}
          </select>
        </div>
        <button
          className="btn-ghost"
          onClick={analyze}
          disabled={loading || !playerA || !playerB}
          style={{ alignSelf: 'flex-end' }}
        >
          {loading ? '…' : 'Analyze'}
        </button>
      </div>

      {error && <div className="state-error">{error}</div>}

      {compare && (
        <>
          {/* Stat comparison */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 10, marginBottom: 16 }}>
            <StatBox label="Avg Pts" a={compare.player_a.avg_points} b={compare.player_b.avg_points} />
            <StatBox label="Season" a={compare.player_a.total_points} b={compare.player_b.total_points} />
            <StatBox label="WAR" a={compare.player_a.war} b={compare.player_b.war} />
            <StatBox label="Games" a={compare.player_a.games_this_week} b={compare.player_b.games_this_week} />
          </div>

          {/* Player name labels */}
          <div style={{ display: 'flex', gap: 20, marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 12, height: 2, background: 'var(--neon)', borderRadius: 1 }} />
              <span style={{ fontSize: 12, color: 'var(--ink-dim)' }}>{nameA}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div style={{ width: 12, height: 2, background: 'var(--amber)', borderRadius: 1, borderTop: '1px dashed var(--amber)' }} />
              <span style={{ fontSize: 12, color: 'var(--ink-dim)' }}>{nameB}</span>
            </div>
          </div>

          {/* Trend chart */}
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={chartData} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
              <XAxis dataKey="date" tickFormatter={fmtDate} tick={{ fontSize: 10, fill: 'var(--ink-mute)' }} />
              <YAxis tick={{ fontSize: 10, fill: 'var(--ink-mute)' }} width={28} />
              <Tooltip
                labelFormatter={(l) => typeof l === 'string' ? fmtDate(l) : l}
                formatter={(v, name) => [typeof v === 'number' ? v.toFixed(1) : v, name]}
                contentStyle={{ background: 'var(--panel-2)', border: '1px solid var(--line-2)', borderRadius: 8, fontSize: 11, color: 'var(--ink)' }}
              />
              <Legend wrapperStyle={{ fontSize: 11, color: 'var(--ink-dim)' }} />
              <Line type="monotone" dataKey="a" name={nameA} stroke="var(--neon)" strokeWidth={2} dot={false} activeDot={{ r: 3 }} />
              <Line type="monotone" dataKey="b" name={nameB} stroke="var(--amber)" strokeWidth={2} strokeDasharray="4 2" dot={false} activeDot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </>
      )}

      {!compare && !loading && (
        <div className="state-empty" style={{ padding: '16px 0' }}>
          SELECT TWO PLAYERS TO COMPARE
        </div>
      )}
    </div>
  )
}
