import { useState, type ReactNode } from 'react'
import type { Player } from '../types'

interface Props {
  players: Player[]
  selectedId?: number
  onSelect: (player: Player) => void
  renderExpanded?: (player: Player) => ReactNode
}

type SortKey = 'lineup_slot' | 'name' | 'position' | 'team' | 'total_points' | 'avg_points' | 'war' | 'status'
type SortDir = 'asc' | 'desc'

const ACTIVE_SLOTS = new Set([
  'C','1B','2B','3B','SS','OF','2B/SS','1B/3B','LF','CF','RF','DH','UTIL','IF','SP','RP','P',
])

function slotBadge(slot: string) {
  const cls = slot === 'IL' ? 'slot il' : slot === 'BE' ? 'slot be' : 'slot'
  return <span className={cls}>{slot}</span>
}

function slotOrder(slot: string) {
  if (ACTIVE_SLOTS.has(slot)) return 0
  if (slot === 'BE') return 1
  return 2
}

export default function RosterTable({ players, selectedId, onSelect, renderExpanded }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('lineup_slot')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  function handleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortKey(key)
      setSortDir(key === 'total_points' || key === 'avg_points' || key === 'war' ? 'desc' : 'asc')
    }
  }

  const sorted = [...players].sort((a, b) => {
    let cmp = 0
    switch (sortKey) {
      case 'lineup_slot':
        cmp = slotOrder(a.lineup_slot) - slotOrder(b.lineup_slot)
          || a.lineup_slot.localeCompare(b.lineup_slot)
          || b.total_points - a.total_points
        break
      case 'name':         cmp = a.name.localeCompare(b.name); break
      case 'position':     cmp = a.position.localeCompare(b.position); break
      case 'team':         cmp = a.team.localeCompare(b.team); break
      case 'total_points': cmp = a.total_points - b.total_points; break
      case 'avg_points':   cmp = a.avg_points - b.avg_points; break
      case 'war':          cmp = (a.war ?? -Infinity) - (b.war ?? -Infinity); break
      case 'status':
        cmp = (a.injured ? 1 : 0) - (b.injured ? 1 : 0)
          || (a.injury_status ?? '').localeCompare(b.injury_status ?? '')
        break
    }
    return sortDir === 'asc' ? cmp : -cmp
  })

  function th(label: string, key: SortKey, right = false) {
    const active = sortKey === key
    const arrow = active ? (sortDir === 'asc' ? ' ↑' : ' ↓') : ''
    return (
      <th
        className={right ? 'r' : ''}
        style={{ color: active ? 'var(--neon)' : undefined }}
        onClick={() => handleSort(key)}
      >
        {label}{arrow}
      </th>
    )
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="tbl">
        <thead>
          <tr>
            {th('Slot', 'lineup_slot')}
            {th('Player', 'name')}
            {th('Avg', 'avg_points', true)}
            {th('Season', 'total_points', true)}
            {th('WAR', 'war', true)}
            {th('Status', 'status')}
          </tr>
        </thead>
        <tbody>
          {sorted.map(p => (
            <>
              <tr
                key={p.player_id}
                onClick={() => onSelect(p)}
                className={selectedId === p.player_id ? 'selected' : ''}
              >
                <td>{slotBadge(p.lineup_slot)}</td>
                <td>
                  <div className="name">{p.name}</div>
                  <div className="sub">{p.position} · {p.team}</div>
                </td>
                <td className="r mono">{p.avg_points.toFixed(2)}</td>
                <td className="r mono">{p.total_points.toFixed(1)}</td>
                <td className="r mono" style={{ color: p.war != null ? 'var(--cyan)' : 'var(--ink-mute)' }}>
                  {p.war != null ? p.war.toFixed(1) : '—'}
                </td>
                <td>
                  {p.injured
                    ? <span className="chip warn">{p.injury_status ?? 'INJ'}</span>
                    : <span className="chip">{p.team}</span>
                  }
                </td>
              </tr>
              {selectedId === p.player_id && renderExpanded && (
                <tr key={`${p.player_id}-expanded`}>
                  <td colSpan={6} style={{ padding: 0, borderBottom: '1px solid var(--line)' }}>
                    {renderExpanded(p)}
                  </td>
                </tr>
              )}
            </>
          ))}
        </tbody>
      </table>
    </div>
  )
}
