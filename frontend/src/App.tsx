import { useEffect, useState } from 'react'
import axios from 'axios'
import LineupOptimizer from './components/LineupOptimizer'
import PitcherCalendar from './components/PitcherCalendar'
import PlayerCard from './components/PlayerCard'
import RosterTable from './components/RosterTable'
import WaiverRecommendations from './components/WaiverRecommendations'
import type { Player, RosterResponse } from './types'

function App() {
  const [roster, setRoster] = useState<RosterResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedPlayer, setSelectedPlayer] = useState<Player | null>(null)

  function handleSelectPlayer(player: Player) {
    setSelectedPlayer((prev) => (prev?.player_id === player.player_id ? null : player))
  }

  async function fetchRoster() {
    setLoading(true)
    setError(null)
    try {
      const res = await axios.get<RosterResponse>('/api/roster')
      setRoster(res.data)
    } catch (e: unknown) {
      const msg = axios.isAxiosError(e) ? e.message : 'Unknown error'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchRoster() }, [])

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900">Fantasy Baseball Manager</h1>
          {roster && (
            <p className="text-sm text-gray-500 mt-0.5">{roster.team_name}</p>
          )}
        </div>
        <button
          onClick={fetchRoster}
          disabled={loading}
          className="px-4 py-2 text-sm rounded-md bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
        >
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6">
        {error && (
          <div className="mb-4 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            Failed to load roster: {error}
          </div>
        )}

        {loading && !roster && (
          <div className="text-center py-20 text-gray-400">Loading roster…</div>
        )}

        {roster && (
          <>
            <h2 className="text-lg font-semibold text-gray-700 mb-3">
              Roster — {roster.players.length} players
            </h2>
            <RosterTable
              players={roster.players}
              selectedId={selectedPlayer?.player_id}
              onSelect={handleSelectPlayer}
            />
            {selectedPlayer && (
              <PlayerCard
                player={selectedPlayer}
                onClose={() => setSelectedPlayer(null)}
              />
            )}
            <LineupOptimizer />
            <WaiverRecommendations />
            <PitcherCalendar />
          </>
        )}
      </main>
    </div>
  )
}

export default App
