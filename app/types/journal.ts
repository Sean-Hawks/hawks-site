export type JournalGroup = {
  label: string;
  name?: string;
  count: number;
  timed: number;
  minutes: number;
  approximate: boolean;
};
export type JournalDay = {
  date: string;
  groups: JournalGroup[];
  metrics?: DayMetrics;
  catalog?: { posts: number; talks: number; anime: number; games: number; movies: number; artists: number };
};

export type DayMetrics = {
  sleep?: number;
  naps?: number;
  napOnly?: boolean;
  steps?: number;
  focusSeconds?: number;
  sessions: number;
};
export type SkillNode = {
  name: string;
  done?: boolean;
  children: SkillNode[];
  activity: { date: string; minutes?: number; focusSeconds?: number; approximate?: boolean }[];
};
export type Branch = {
  topic: string;
  label: string;
  derived: boolean;
  nodes: SkillNode[];
};
export type Snapshot = {
  days: JournalDay[];
  branches: Branch[];
  issues: string[];
};
