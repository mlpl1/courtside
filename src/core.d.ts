// Types for the DOM-free core (src/core/*.js), covering what the UI uses. The core itself stays JavaScript.

export type Pt = [number, number];
export type Id = 'S' | 'OH1' | 'MB1' | 'OPP' | 'OH2' | 'MB2' | 'L';
export type Zone = 1 | 2 | 3 | 4 | 5 | 6;
export type Lang = 'en' | 'it';
export type ServeMode = 'free' | 'order' | 'old';
export type Scenario = 'start' | 'attack' | 'free';
export type Side = 'R' | 'C' | 'L';
export type Role = 'OH' | 'MB' | 'OPP' | 'OHb';
export type LaneCode = 'L' | 'C' | 'R' | 'BC' | 'BR' | '-';
export type Ctx = 'r' | 't';
export type StageId = 'whistle' | 'pass' | 'set' | 'attack' | 'over' | 'base' | 'block' | 'dig' | 'free';
export type LogCode = 'point' | 'sideout' | 'lost' | 'their' | 'setwon' | 'setlost';
export type ImportError = 'format' | 'version' | 'damaged';
export type PairKind = 'row' | 'col';

export interface Settings {
  serveMode: ServeMode;
  liberoZone: 5 | 6;
  libero: boolean;
  lines: boolean;
  target: number;
}
export interface LogEntry {
  n: number;
  us: number;
  them: number;
  code: LogCode;
  step: number;
  rot: Zone;
  server: Id;
  libero: 'in' | 'out' | null;
  libFor: Id | null;
}
export interface Match {
  step: number;
  weServe: boolean;
  us: number;
  them: number;
  target: number;
  sets: { us: number; them: number };
  n: number;
  log: LogEntry[];
  hist: unknown[];
}
export interface View {
  scenario: Scenario;
  side: Side;
  setTo: Role;
  passer: Id | null;
}
export interface Store {
  v: 1;
  lang: Lang | null;
  names: Partial<Record<Id, string>>;
  set: Settings;
  wf: Record<string, Partial<Record<Id, Pt>>>;
  pat: Record<string, Pt>;
  lanes: Record<string, Partial<Record<Role, LaneCode>>>;
  match: Match;
  view: View;
}

export interface Lineup {
  step: number;
  weServe: boolean;
  zones: Record<Id, Zone>;
  byZone: Record<Zone, Id>;
  court: Id[];
  bench: Id[];
  server: Id;
  serverCourt: Id;
  backMB: Id;
  frontMB: Id;
  frontOH: Id;
  backOH: Id;
  setterFront: boolean;
  mbServing: boolean;
  liberoIn: boolean;
  liberoFor: Id | null;
  starterOf(cid: Id): Id | null;
  zoneOf(cid: Id): Zone;
  roleOf(cid: Id): string;
  isFront(cid: Id): boolean;
}
export type OverlapMode = 'recv' | 'old' | 'order' | 'free';
export interface Pose {
  p: Pt;
  key: string | null;
}
export interface Script {
  L: Lineup;
  scenario: Scenario;
  side: Side;
  ctx: Ctx;
  slots: Record<string, Id>;
  lanes: Record<Role, LaneCode>;
  mode: OverlapMode;
  checkStage: number;
  stages: { id: StageId }[];
  poses: Partial<Record<Id, Pose>>[];
  ball: Pt[];
  arcs: number[];
  hitter: Id | null;
  hitterRole: Role | null;
  lane: LaneCode | null;
  passer: Id | null;
  passers: Id[];
  digger: Id | null;
  bench: Partial<Record<Id, Pt>>;
}
export interface ScriptView {
  step: number;
  weServe: boolean;
  scenario: Scenario;
  side?: Side;
  setTo?: Role;
  passer?: Id | null;
}

export interface Pair {
  A: Id;
  B: Id;
  a: Zone;
  b: Zone;
  state: 'clear' | 'level' | 'fault';
  kind: PairKind;
}
export interface Overlap {
  applies: boolean;
  soft: boolean;
  pairs: Pair[];
  worst: Pair | null;
}
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}
export interface Region {
  zone: 'service' | 'court';
  free: boolean;
  legal: Box | null;
  clear: Box | null;
}
export interface Attacker {
  id: Id;
  role: Role;
  front: boolean;
}

export interface Setup {
  names: Store['names'];
  set: Settings;
  wf: Store['wf'];
  pat: Store['pat'];
  lanes: Store['lanes'];
}
export type Decoded = { ok: true; setup: Setup } | { ok: false; error: ImportError };
export interface QuizQuestion {
  step: number;
  weServe: boolean;
  id: Id;
}
export interface QuizResult {
  ok: boolean;
  legal: boolean;
  state: string;
  dist: number;
  target: Pt;
  placed: Pt;
  faults: Pair[];
}

export interface Core {
  IDS: Id[];
  STARTERS: Id[];
  ROT_ZONES: Zone[];
  BENCH: Pt;
  NAME_MAX: number;
  VIEW: { x0: number; y0: number; x1: number; y1: number };
  FRONT_LANES: LaneCode[];
  BACK_LANES: LaneCode[];
  PARTS: string[];
  normStep(step: number): number;
  roleOfId(id: Id): string;
  lineup(step: number, weServe: boolean, set?: Settings): Lineup;
  checkOverlap(L: Lineup, pos: Partial<Record<Id, Pt>>, mode: OverlapMode): Overlap;
  legalRegion(L: Lineup, pos: Partial<Record<Id, Pt>>, cid: Id, mode: OverlapMode): Region;
  clampWhistle(L: Lineup, cid: Id, p: Pt): Pt;
  attackers(L: Lineup): Attacker[];
  buildScript(store: Store, view: ScriptView): Script;
  setWhistle(store: Store, L: Lineup, cid: Id, p: Pt): void;
  resetWhistle(store: Store, step: number, weServe: boolean): void;
  hasWhistle(store: Store, step: number, weServe: boolean): boolean;
  setAnchor(store: Store, key: string, p: Pt): void;
  resetAnchors(store: Store, prefix?: string): void;
  setLane(store: Store, L: Lineup, ctx: Ctx, role: Role, lane: LaneCode): void;
  resetLanes(store: Store, L: Lineup, ctx: Ctx): void;
  newMatch(o: { step?: number; weServe?: boolean; target?: number }): Match;
  setOver(m: Match): boolean;
  rally(m: Match, weWin: boolean, set: Settings): LogEntry | null;
  undo(m: Match): boolean;
  newSet(m: Match, o: { step: number; weServe: boolean; target: number }): void;
  defaultStore(): Store;
  sanitizeStore(raw: unknown): Store;
  cleanName(v: unknown): string;
  encodeSetup(store: Store): string;
  decodeSetup(text: string): Decoded;
  applySetup(store: Store, setup: Setup): void;
  setupSummary(setup: Setup): Record<string, string | number>;
  quizQuestion(store: Store, rnd: () => number, who: string): QuizQuestion;
  quizCheck(store: Store, q: QuizQuestion, p: Pt): QuizResult;
}
declare const VB: Core;
export default VB;
