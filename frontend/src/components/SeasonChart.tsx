import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { DataPoint } from '../types'

interface Props {
  data: DataPoint[]
}

interface WeekBucket {
  label: string
  points: number
}

function groupByWeek(data: DataPoint[]): WeekBucket[] {
  const buckets: WeekBucket[] = []
  for (let i = 0; i < data.length; i += 7) {
    const chunk = data.slice(i, i + 7)
    const pts = Math.round(chunk.reduce((s, d) => s + d.points, 0) * 10) / 10
    buckets.push({ label: `Wk ${Math.floor(i / 7) + 1}`, points: pts })
  }
  return buckets
}

export default function SeasonChart({ data }: Props) {
  const weeks = useMemo(() => groupByWeek(data), [data])

  if (weeks.length === 0) {
    return <div className="state-empty" style={{ padding: '20px 0' }}>NO SEASON DATA</div>
  }

  const maxPts = Math.max(...weeks.map(w => w.points), 1)

  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={weeks} margin={{ top: 4, right: 8, left: -12, bottom: 0 }} barCategoryGap="20%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 10, fill: 'var(--ink-mute)' }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fontSize: 10, fill: 'var(--ink-mute)' }} width={28} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: 'rgba(255,255,255,.04)' }}
          contentStyle={{
            background: 'var(--panel-2)',
            border: '1px solid var(--line-2)',
            borderRadius: 8,
            fontSize: 12,
            color: 'var(--ink)',
          }}
          formatter={(v: number) => [`${v.toFixed(1)} pts`, 'Points']}
        />
        <Bar dataKey="points" radius={[3, 3, 0, 0]}>
          {weeks.map((w, i) => (
            <Cell
              key={i}
              fill={w.points === maxPts ? 'var(--neon)' : i === weeks.length - 1 ? 'var(--cyan)' : 'var(--line-2)'}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
