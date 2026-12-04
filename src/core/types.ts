/** One raw position fix from GPS (or the simulator). */
export interface Fix {
  t: number; // wall clock ms
  lat: number;
  lon: number;
  alt: number | null;
  acc: number; // horizontal accuracy, metres
}

/** [moving seconds, cumulative metres] — the shape every ghost / rival is built from. */
export type SeriesPoint = [number, number];
export type Series = SeriesPoint[];

/** Stored route point: [lat, lon, alt|null, moving seconds, metres]. */
export type RoutePoint = [number, number, number | null, number, number];

export interface Split {
  n: number; // 1-based
  sec: number; // moving seconds for this split
  len: number; // metres covered (last split may be partial)
  elev: number; // net elevation change, m
}

export type ZombieLevel = 'off' | 'chill' | 'normal' | 'horde';

export interface ZombieEncounter {
  at: number; // moving second the surge started
  dur: number; // planned seconds
  escaped: boolean;
  skipped?: boolean;
  closest: number; // closest gap, m
  needPace: number; // baseline speed m/s used
  boost: number;
}

export type RivalKind = 'self' | 'pace' | 'friend' | 'bot';

export interface RivalSpec {
  id: string;
  kind: RivalKind;
  name: string;
  /** Series to chase. Pace rivals use a single speed instead. */
  series?: Series;
  speed?: number; // m/s, for pace rivals
  /** Where the race "ends" — reaching it settles the head-to-head. */
  finish?: number;
  color?: string;
}

export interface RivalResult {
  id: string;
  name: string;
  kind: RivalKind;
  finish?: number;
  /** + = you were ahead (seconds) at the finish line or at the end of your run. */
  margin: number;
  beat: boolean;
}

export interface ChaseSummary {
  rivals: RivalResult[];
  zombies?: { level: ZombieLevel; encounters: ZombieEncounter[] };
}

export interface Run {
  id: string;
  title: string;
  startedAt: number;
  distance: number; // m
  movingTime: number; // s
  elapsedTime: number; // s
  elevGain: number; // m
  calories: number;
  splits: Split[];
  splitUnit: number; // metres per split when recorded
  series: Series;
  route: RoutePoint[];
  chase?: ChaseSummary;
  goal?: RunGoal & { hit: boolean };
  source: 'gps' | 'sim';
  notes?: string;
}

/** An optional target for a run: a distance (metres) or a time (seconds). */
export interface RunGoal { kind: 'dist' | 'time'; value: number }
