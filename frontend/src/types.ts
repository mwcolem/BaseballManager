export interface Player {
  player_id: number
  name: string
  position: string
  team: string
  lineup_slot: string
  eligible_slots: string[]
  total_points: number
  avg_points: number
  injured: boolean
  injury_status: string | null
  war: number | null
}

export interface RosterResponse {
  team_name: string
  players: Player[]
}

export interface DataPoint {
  date: string
  points: number
  projected?: number
}

export interface PlayerTrendsResponse {
  player_id: number
  name: string
  days: number
  data: DataPoint[]
}

export interface PitcherStart {
  pitcher_name: string
  player_id: number
  mlb_team: string
  date: string
  opponent: string | null
  home_away: string | null
  confirmed: boolean
}

export interface PitcherScheduleResponse {
  days: number
  starts: PitcherStart[]
}

export interface FreeAgent {
  player_id: number
  name: string
  position: string
  team: string
  eligible_slots: string[]
  total_points: number
  avg_points: number
  percent_owned: number
}

export interface WaiverRecommendation {
  add: FreeAgent
  drop_name: string
  drop_player_id: number
  drop_avg_points: number
  points_delta: number
}

export interface PositionGroup {
  position: string
  recommendations: WaiverRecommendation[]
}

export interface WaiverResponse {
  groups: PositionGroup[]
}

export interface LineupSuggestion {
  player_id: number
  player_name: string
  current_slot: string
  suggested_slot: string
  reason: string
}

export interface SuggestedLineupResponse {
  suggestions: LineupSuggestion[]
  notes: string[]
  projected_score: number
}

export interface MatchupPlayer {
  player_id: number
  name: string
  position: string
  lineup_slot: string
  points: number
  projected_points: number
}

export interface MatchupTeam {
  team_name: string
  score: number
  projected_score: number
  players: MatchupPlayer[]
}

export interface MatchupResponse {
  matchup_period: number
  my_team: MatchupTeam
  opponent: MatchupTeam
  win_probability: number
}

export interface TeamStanding {
  rank: number
  team_name: string
  wins: number
  losses: number
  ties: number
  points_for: number
  is_my_team: boolean
}

export interface StandingsResponse {
  teams: TeamStanding[]
}

export interface TransactionItem {
  date: string
  team_name: string
  action: string
  player_name: string
  position: string | null
  avg_points: number | null
  war: number | null
  injury_status: string | null
}

export interface RecentActivityResponse {
  transactions: TransactionItem[]
}

export interface PlayerCompareData {
  player_id: number
  name: string
  position: string
  team: string
  avg_points: number
  total_points: number
  war: number | null
  games_this_week: number
}

export interface PlayerCompareResponse {
  player_a: PlayerCompareData
  player_b: PlayerCompareData
}
