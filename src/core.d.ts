// Types for the DOM-free core (src/core/*.js), which stays JavaScript. `Core` is what the app uses; `CoreInternal` adds
// what only the core and its tests use. `npm test` checks the JavaScript against both (tsconfig.core.json).

export type Pt = [number, number];
export type Id = 'S' | 'OH1' | 'MB1' | 'OPP' | 'OH2' | 'MB2' | 'L';
export type Starter = Exclude<Id, 'L'>;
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
  hist: string[]; // undo snapshots, as JSON
}
export interface View {
  scenario: Scenario;
  side: Side;
  setTo: Role;
  passer: Id | null;
  call: string | null; // the call on screen when it is not the plan's (device only); null = the plan's call for the side
}
// A block call: where the six stand against each of their attacks. The team's, shared by every plan.
export interface Call {
  id: string; // 'c1', 'c2', ...
  name: string; // '' = show the default name
  note: string; // why, up to CALL_NOTE_MAX characters
  at: number; // day last changed (ms / 86400000, floored); 0 = unknown
  def: Record<string, Pt>; // defR.*, defC.*, defL.* spots only
}
export interface Plan {
  id: string; // 'p1', 'p2', ...
  name: string; // '' = show the default name
  at: number; // day number (ms / 86400000, floored); 0 = unknown
  use: Partial<Record<Side, string>>; // the call used against each of their attacks; missing or unknown = the first call
  lanes: Record<string, Partial<Record<Role, LaneCode>>>;
}
// A plan as stores and codes before block calls kept it: its own defence spots instead of a choice of calls.
export interface LegacyPlan extends Omit<Plan, 'use'> {
  def: Record<string, Pt>;
}
export interface Store {
  v: 3;
  lang: Lang | null;
  names: Partial<Record<Id, string>>;
  set: Settings;
  wf: Record<string, Partial<Record<Id, Pt>>>;
  pat: Record<string, Pt>; // team spots; never defence spots
  calls: Call[]; // the team's block calls, at least one
  plans: Plan[]; // at least one
  plan: string; // id of the open plan
  player: boolean; // view-only
  me: Id | null; // the player the view highlights; device only
  from: number; // the share day of the plans last loaded; device only
  match: Match;
  view: View;
}

export interface Lineup {
  step: number;
  weServe: boolean;
  zones: Record<Starter, Zone>;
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
  call: string; // the id of the call on screen
  planCall: string; // the id of the open plan's call for this side
}
export interface ScriptView {
  step: number;
  weServe: boolean;
  scenario: Scenario;
  side?: Side;
  setTo?: Role;
  passer?: Id | null;
  call?: string | null;
}

export interface Pair {
  A: Id;
  B: Id;
  a: Zone;
  b: Zone;
  state: PairState;
  kind: PairKind;
  d: number; // how far B is from A along the pair's axis, in metres (negative: out of order)
}
export type PairState = 'clear' | 'level' | 'fault';
export interface Overlap {
  applies: boolean;
  soft: boolean;
  pairs: Pair[];
  worst: PairState | null; // the worst state among the pairs; null when no check applies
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
  set: Pick<Settings, 'serveMode' | 'liberoZone' | 'libero'>; // what a setup code carries
  wf: Store['wf'];
  pat: Store['pat']; // team spots only
  calls: Call[];
  plans: Plan[];
  plan: string; // the open plan's id
  day: number; // the day the code was shared, 0 = none
  player: boolean; // a view-only code
}
export type Decoded = { ok: true; setup: Setup } | { ok: false; error: ImportError };
export type QuizKind = 'whistle' | 'call' | 'plan';
export type QuizKinds = 'whistle' | 'calls' | 'both';
export interface QuizQuestion {
  kind?: QuizKind; // missing = 'whistle'
  step: number;
  weServe: boolean;
  id: Id;
  side?: Side; // call and plan questions
  call?: string; // call and plan questions: the call checked against
  plan?: string; // plan questions: the plan's id
}
export interface QuizResult {
  ok: boolean;
  legal: boolean;
  state: PairState | null;
  dist: number;
  target: Pt;
  placed: Pt;
  faults: Pair[];
}

export interface Core {
  IDS: readonly Id[];
  STARTERS: readonly Starter[];
  ROT_ZONES: Zone[];
  BENCH: Pt;
  NAME_MAX: number;
  VIEW: { x0: number; y0: number; x1: number; y1: number };
  FRONT_LANES: readonly LaneCode[];
  BACK_LANES: readonly LaneCode[];
  normStep(step: number): number;
  roleOfId(id: Id): string;
  lineup(step: number, weServe: boolean, set?: Pick<Settings, 'libero'>): Lineup;
  checkOverlap(L: Lineup, pos: Partial<Record<Id, Pt>>, mode: OverlapMode): Overlap;
  legalRegion(L: Lineup, pos: Partial<Record<Id, Pt>>, cid: Id, mode: OverlapMode): Region;
  clampWhistle(L: Lineup, cid: Id, p: Pt): Pt;
  attackers(L: Lineup): Attacker[];
  buildScript(store: Store, view: ScriptView): Script;
  // who blocks, takes the tip, defends the left or right side or stays deep, from where each stands; each id once, left to right
  readDefence(pose: Partial<Record<Id, { p: Pt }>>, side: Side): { block: Id[]; tip: Id[]; left: Id[]; right: Id[]; deep: Id[] };
  setWhistle(store: Store, L: Lineup, cid: Id, p: Pt): void;
  resetWhistle(store: Store, step: number, weServe: boolean): void;
  hasWhistle(store: Store, step: number, weServe: boolean): boolean;
  setAnchor(store: Store, key: string, p: Pt): boolean; // false for an unknown key; defence keys go to the call on screen
  resetAnchors(store: Store, prefix?: string, withCall?: boolean): void; // withCall: the call on screen's spots too
  setLane(store: Store, L: Lineup, ctx: Ctx, role: Role, lane: LaneCode): boolean;
  resetLanes(store: Store, L: Lineup, ctx: Ctx): void;
  newMatch(o: { step?: number; weServe?: boolean; target?: number }): Match;
  setOver(m: Match): boolean;
  rally(m: Match, weWin: boolean, set: Settings): LogEntry | null;
  undo(m: Match): boolean;
  newSet(m: Match, o: { step: number; weServe: boolean; target: number }): void;
  PLAN_NAME_MAX: number;
  cleanPlanName(v: unknown): string;
  openPlan(store: Pick<Store, 'plans' | 'plan'>): Plan;
  hasOwnSpots(store: Store, withCall?: boolean): boolean;
  hasOwnLanes(store: Store, L: Lineup, ctx: Ctx): boolean;
  nextPlanName(store: Store, shown: string): string;
  addPlan(store: Store, name: string, day: number): Plan;
  removePlan(store: Store, id: string): boolean;
  choosePlan(store: Store, id: string): boolean;
  renamePlan(store: Store, id: string, raw: string): boolean;
  CALLS_MAX: number;
  CALL_NOTE_MAX: number;
  cleanCallNote(v: unknown): string;
  isCallKey(key: string): boolean;
  planCall(store: Pick<Store, 'calls' | 'plans' | 'plan'>, side: Side): Call;
  shownCall(store: Pick<Store, 'calls' | 'plans' | 'plan'>, side: Side, pick: string | null): Call;
  addCall(store: Store, name: string, day: number): Call | null; // null at CALLS_MAX
  removeCall(store: Store, id: string): boolean;
  renameCall(store: Store, id: string, raw: string): boolean;
  setCallNote(store: Store, id: string, raw: string): boolean;
  useCall(store: Store, side: Side, id: string): boolean;
  nextCallName(store: Store, base: string): string;
  defaultStore(): Store;
  sanitizeStore(raw: unknown): Store;
  cleanName(v: unknown): string;
  encodeSetup(store: Store, day?: number, player?: boolean): string;
  decodeSetup(text: string): Decoded;
  applySetup(store: Store, setup: Setup): void;
  setupSummary(setup: Setup): Record<string, string | number>;
  sameSetup(store: Store, setup: Setup): boolean;
  quizQuestion(store: Store, rnd: () => number, who: string, kinds?: QuizKinds): QuizQuestion; // who: a court id, or 'any'
  quizCheck(store: Store, q: QuizQuestion, p: Pt): QuizResult;
  quizPlanChoices(store: Pick<Store, 'calls' | 'plans'>): { plan: string; side: Side; call: string }[];
  clampQuiz(L: Lineup, q: QuizQuestion, p: Pt): Pt;
  sameQuestion(a: QuizQuestion | null, b: QuizQuestion): boolean;
}
// What only the core uses (and the unit tests reach): its own tables and helpers. The core parts are typed with this.
export interface CoreInternal extends Core {
  START: Record<Starter, Zone>;
  FRONT: Zone[];
  zonesAt(step: number): Record<Starter, Zone>;
  FOOT: { len: number; stance: number };
  COURT: { w: number; d: number };
  SERVICE: { y0: number; y1: number };
  COL_PAIRS: [Zone, Zone][];
  ROW_PAIRS: [Zone, Zone][];
  overlapMode(weServe: boolean, serveMode: ServeMode): OverlapMode;
  ANCHORS: Readonly<Record<string, Readonly<Pt>>>;
  anchor(store: Partial<Pick<Store, 'pat' | 'calls' | 'plans' | 'plan' | 'view'>> | null | undefined, key: string): Pt;
  clampAnchor(key: string, p: Pt): Pt | null;
  slots(L: Lineup, set?: Settings): Record<string, Id>;
  whistleKey(step: number, weServe: boolean, serveMode: ServeMode): string;
  defaultWhistle(step: number, weServe: boolean, serveMode: ServeMode, set: Settings, pat?: Store['pat']): Partial<Record<Starter, Pt>>;
  whistle(store: Store, step: number, weServe: boolean): Partial<Record<Starter, Pt>>;
  passers(store: Store, L: Lineup): Id[];
  defaultLanes(store: Store, L: Lineup, ctx: Ctx): Record<Role, LaneCode>;
  lanes(store: Store, L: Lineup, ctx: Ctx): Record<Role, LaneCode>;
  callsFromPlans(plans: LegacyPlan[]): { calls: Call[]; plans: Plan[] }; // the one upgrade path from plans with their own defence
  QUIZ_RADIUS: number;
  SETUP_ANCHORS: readonly string[]; // anchor order of the version 1 setup code
  round2(v: number): number;
  worstOf(pairs: Pair[]): PairState; // 'clear' for no pairs
}
declare const VB: Core;
export default VB;
