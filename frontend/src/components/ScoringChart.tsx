import {
  CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { DataPoint } from '../types'

interface Props {
  data: DataPoint[]
  height?: number
}

function shortDate(iso: string) {
  const [, m, d] = iso.split('-')
  return `${parseInt(m)}/${parseInt(d)}`
}

export default function ScoringChart({ data, height = 200 }: Props) {
  if (data.length === 0) {
    return <div className="state-empty" style={{ padding: '20px 0' }}>NO DATA AVAILABLE</div>
  }

  const chartData = data.map(p => ({ ...p, date: shortDate(p.date) }))

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={chartData} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
        <XAxis dataKey="date" tick={{ fontSize: 11, fill: 'var(--ink-mute)' }} />
        <YAxis tick={{ fontSize: 11, fill: 'var(--ink-mute)' }} />
        <Tooltip
          contentStyle={{
            background: 'var(--panel-2)',
            border: '1px solid var(--line-2)',
            borderRadius: 8,
            fontSize: 12,
            color: 'var(--ink)',
          }}
          formatter={(val) => [typeof val === 'number' ? val.toFixed(1) : val, 'Pts']}
        />
        <Line
          type="monotone"
          dataKey="points"
          stroke="var(--neon)"
          strokeWidth={2}
          dot={{ r: 2, fill: 'var(--neon)', strokeWidth: 0 }}
          activeDot={{ r: 4, fill: 'var(--neon)' }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
