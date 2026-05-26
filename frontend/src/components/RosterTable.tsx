import { useState } from 'react'
import type { Player } from '../types'

interface Props {
  players: Player[]
  selectedId?: number
  onSelect: (player: Player) => void
}

type SortKey = 'lineup_slot' | 'name' | 'position' | 'team' | 'total_points' | 'avg_points' | 'war' | 'status'
type SortDir = 'asc' | 'desc'

const ACTIVE_SLOTS = new Set(['C', '1B', '2B', '3B', 'SS', 'OF', '2B/SS', '1B/3B', 'LF', 'CF', 'RF', 'DH', 'UTIL', 'IF', 'SP', 'RP', 'P'])

function slotBadge(slot: string) {
  const active = ACTIVE_SLOTS.has(slot)
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-xs font-mono font-semibold ${
        slot === 'IL'
          ? 'bg-red-100 text-red-700'
          : slot === 'BE'
          ? 'bg-gray-100 text-gray-500'
          : active
          ? 'bg-blue-100 text-blue-700'
          : 'bg-gray-100 text-gray-500'
      }`}
    >
      {slot}
    </span>
  )
}

function SortIcon({ active, dir }: { active: boolean; dir: SortDir }) {
  if (!active) return <span className="ml-1 text-gray-300">↕</span>
  return <span className="ml-1">{dir === 'asc' ? '↑' : '↓'}</span>
}

function slotOrder(slot: string) {
  if (ACTIVE_SLOTS.has(slot)) return 0
  if (slot === 'BE') return 1
  return 2 // IL
}

export default function RosterTable({ players, selectedId, onSelect }: Props) {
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
      case 'name':      cmp = a.name.localeCompare(b.name); break
      case 'position':  cmp = a.position.localeCompare(b.position); break
      case 'team':      cmp = a.team.localeCompare(b.team); break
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

  function th(label: string, key: SortKey, align: 'left' | 'right' = 'left') {
    return (
      <th
        className={`px-4 py-3 text-${align} cursor-pointer select-none hover:text-gray-700 whitespace-nowrap`}
        onClick={() => handleSort(key)}
      >
        {label}
        <SortIcon active={sortKey === key} dir={sortDir} />
      </th>
    )
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 shadow-sm">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wide">
          <tr>
            {th('Slot', 'lineup_slot')}
            {th('Name', 'name')}
            {th('Pos', 'position')}
            {th('Team', 'team')}
            {th('Season Pts', 'total_points', 'right')}
            {th('Avg Pts', 'avg_points', 'right')}
            {th('WAR', 'war', 'right')}
            {th('Status', 'status')}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-white">
          {sorted.map((p) => (
            <tr
              key={p.player_id}
              onClick={() => onSelect(p)}
              className={`cursor-pointer transition-colors ${
                selectedId === p.player_id ? 'bg-blue-50' : 'hover:bg-gray-50'
              }`}
            >
              <td className="px-4 py-3">{slotBadge(p.lineup_slot)}</td>
              <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
              <td className="px-4 py-3 text-gray-500">{p.position}</td>
              <td className="px-4 py-3 text-gray-500">{p.team}</td>
              <td className="px-4 py-3 text-right font-mono">{p.total_points.toFixed(1)}</td>
              <td className="px-4 py-3 text-right font-mono text-gray-500">{p.avg_points.toFixed(2)}</td>
              <td className="px-4 py-3 text-right font-mono text-gray-500">
                {p.war != null ? p.war.toFixed(1) : <span className="text-gray-300">—</span>}
              </td>
              <td className="px-4 py-3">
                {p.injured ? (
                  <span className="text-red-600 font-semibold">{p.injury_status ?? 'INJ'}</span>
                ) : (
                  <span className="text-green-600">Active</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
