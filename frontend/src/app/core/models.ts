// Types des données renvoyées par le serveur Wonderland (API REST et WebSockets /ws/live).

export interface LevelResult {
  level: number;
  status: string;
  ticks: number;
  hp: number;
  hats: number;
}

export interface Latency {
  average_ms: number;
  max_ms: number;
  timeouts: number;
}

/** Partie en cours (RunInfo côté serveur). */
export interface RunInfo {
  id: string;
  team_id: string;
  mode: 'practice' | 'campaign';
  levels: number[];
  status: string;
  current_level: number | null;
  current_tick: number;
  total_ticks: number;
  levels_completed: number[];
  results: LevelResult[];
  latency: Latency;
  kills: number;
  score: number;
  achievements_unlocked: string[];
  started_at: number;
  ended_at: number | null;
}

/** Partie terminée, telle qu'enregistrée en base. */
export interface SavedRun {
  id: string;
  mode: 'practice' | 'campaign';
  status: string;
  levels: number[];
  levels_completed: number[];
  results: LevelResult[];
  total_ticks: number;
  kills: number;
  score: number;
  latency: Latency;
  started_at: number;
  ended_at: number | null;
}

export interface Achievement {
  id: string | null;
  name: string; // "???" tant qu'il n'est pas débloqué
  description: string | null;
  hint: string; // énigme
  extra_hint: string | null; // indice clair, révélé par l'organisation
  points: number;
  unlocked: boolean;
  teams?: number; // catalogue public uniquement
}

export interface TeamDashboard {
  id: string;
  name: string;
  unlocked_level: number;
  achievement_points: number;
  achievements_unlocked: number;
  achievements_total: number;
  achievements: Achievement[];
  active_run: RunInfo | null;
  runs: SavedRun[];
}

export interface LeaderboardRow {
  rank: number;
  team_id: string;
  team: string;
  achievements: number;
  achievements_total: number;
  last_unlock_at: number | null;
  achievement_points: number;
  max_level: number;
  best_campaign_score: number;
  runs: number;
}

export interface AdminStatus {
  accept_runs: boolean;
  leaderboard_frozen: boolean;
  hint_level: number;
  featured: string | null;
  active_runs: RunInfo[];
}

/** Partie listée pour le journal de debug (admin). */
export interface RecentRun {
  id: string;
  team_id: string;
  mode: 'practice' | 'campaign';
  status: string;
  current_level: number | null;
  current_tick: number;
  started_at: number;
}

/** Une ligne du journal de debug : action jouée, note du bot, événements du tick. */
export interface DebugEntry {
  index: number;
  level: number;
  tick: number;
  action: string | null;
  timed_out: boolean;
  note: string | null;
  hp: number;
  x: number;
  y: number;
  events: string[];
}

export interface DebugLog {
  run_id: string;
  team_id: string;
  status: string;
  entries: DebugEntry[];
}

export type Facing = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

/** Image d'une partie envoyée aux spectateurs (tout est visible, brouillard compris). */
export interface Frame {
  type: 'frame';
  run_id: string;
  team_id: string;
  team: string;
  mode: 'practice' | 'campaign';
  levels_completed: number[];
  total_ticks: number;
  progress: number;
  level: number;
  level_name: string;
  tick: number;
  max_ticks: number;
  status: string;
  vision_radius: number | null;
  grid: string[];
  player: {
    x: number;
    y: number;
    hp: number;
    max_hp: number;
    facing: Facing;
    weapon: string;
    parrying: boolean;
    hats: number;
  };
  mobs: {
    id: number;
    kind: string;
    x: number;
    y: number;
    hp: number;
    max_hp: number;
    facing: Facing;
    state: string;
    boss: boolean;
  }[];
  items: { id: number; kind: 'HAT' | 'POTION' | 'LAUNCHER'; x: number; y: number }[];
  traps: { x: number; y: number; hidden: boolean; active: boolean }[];
  projectiles: { id: number; x: number; y: number; direction: Facing; kind: string }[];
  events: { type: string; [key: string]: unknown }[];
}

export type LiveMessage =
  | { type: 'snapshot'; featured: string | null; runs: Frame[] }
  | Frame
  | { type: 'featured'; run_id: string | null; team: string | null }
  | { type: 'highlight'; run_id: string; kind: string; text: string }
  | { type: 'run_end'; run: RunInfo; team: string }
  | { type: 'leaderboard'; rows: LeaderboardRow[] }
  | { type: 'announcement'; text: string };
