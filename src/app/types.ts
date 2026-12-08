// Types shared by the app modules (the core's own types live in src/core.d.ts).
import type { Id, Pt, QuizKinds, QuizQuestion, QuizResult, Decoded, Setup } from '../core.js';

export type SheetName = 'rally' | 'score' | 'team' | 'quiz' | 'rules';
export type VerdictState = 'play' | 'free' | 'clear' | 'level' | 'fault' | 'softok' | 'softoff';
export interface Info {
  state: VerdictState;
  badge: string;
  title: string;
  text: string;
}

export interface Drag {
  id: Id;
  key: string;
  i: number;
  pid: number;
  off: Pt;
  touch: boolean;
  moved: boolean;
  sx: number;
  sy: number;
  t0: number;
  tap: boolean;
}
export interface Timeline {
  t: number;
  play: { start: number } | null;
  tween: { from: number; to: number; start: number; dur: number } | null;
  morph: { from: Partial<Record<Id, Pt>>; start: number; dur: number; out: boolean } | null; // out: an interrupted glide, ease-out
  drag: Drag | null;
  settle: { id: Id; lift: number; start: number } | null; // a puck touched and let go without moving, dropping back
  raf: number;
  hint: string | null;
  hintUntil: number;
  ver: number;
  scale: number;
  R: number;
  hitR: number;
  ballR: number;
}

export interface PuckNodes {
  g: SVGGElement;
  me: SVGCircleElement;
  ring: SVGCircleElement;
  shadow: SVGCircleElement;
  disc: SVGCircleElement;
  footL: SVGRectElement;
  footR: SVGRectElement;
  label: SVGTextElement;
  name: SVGTextElement;
  zb: SVGCircleElement;
  zt: SVGTextElement;
}
export interface CourtRefs {
  svg: SVGSVGElement;
  layers: Record<'region' | 'lines' | 'routes' | 'ghost' | 'pucks' | 'ball', SVGGElement>;
  nodes: Record<Id, PuckNodes>;
  courtText: Record<'them' | 'plan' | 'zone' | 'bench', SVGTextElement>;
  ballG: SVGGElement;
  ballShadow: SVGEllipseElement;
}

export interface QuizState {
  on: boolean;
  who: string;
  kinds: QuizKinds;
  q: QuizQuestion | null;
  p: Pt | null;
  res: QuizResult | null;
  right: number;
  total: number;
}
export interface UiState {
  sheet: SheetName | null;
  quiz: QuizState;
  newSet: { step: number; weServe: boolean; target: number };
  imp: { text: string; res: Decoded | null; done: boolean };
  armed: string | null;
  pending: Setup | null;
  hashSeen: string | null;
}
