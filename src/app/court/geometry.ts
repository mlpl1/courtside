// Court units and small helpers shared by the drawing, the dragging and the static court. Units are centimetres.
import VB from '../../core.js';
import type { Pt } from '../../core.js';
import type { CourtRefs } from '../types.ts';

export const V = VB.VIEW,
  U = 100,
  NS = 'http://www.w3.org/2000/svg';
export const ease = (x: number): number => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
export const easeOut = (x: number): number => 1 - (1 - x) ** 3; // starts at full speed: for motion that answers a touch or carries on
export const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
export const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
export function el(tag: string, attrs: Record<string, string | number>, parent?: Element): SVGElement {
  const n = document.createElementNS(NS, tag) as SVGElement;
  for (const k in attrs) n.setAttribute(k, String(attrs[k]));
  if (parent) parent.appendChild(n);
  return n;
}

// The open plan's name, right-aligned across the strip from "Opponent". A name too long for the room between them is cut
// short with "…"; the whole name stays in data-name, so a resize can fit it again.
export function fitPlanName(ct: CourtRefs['courtText'], name: string): void {
  const el = ct.plan,
    room = +(el.getAttribute('x') || 0) - +(ct.them.getAttribute('x') || 0) - ct.them.getComputedTextLength() - +(el.getAttribute('font-size') || 0);
  el.dataset.name = name;
  el.textContent = name;
  const chars = Array.from(name);
  while (chars.length > 1 && el.getComputedTextLength() > room) {
    chars.pop();
    el.textContent = chars.join('').trimEnd() + '…';
  }
}

// Puck, label and touch sizes follow the drawn size of the court, so a phone gets larger magnets than a laptop.
export function applyScale(refs: CourtRefs, wrap: HTMLElement): { scale: number; R: number; hitR: number; ballR: number } | null {
  const r = wrap.getBoundingClientRect(),
    vw = (V.x1 - V.x0) * U,
    vh = (V.y1 - V.y0) * U;
  if (!r.width || !r.height) return null;
  const scale = Math.min(r.width / vw, r.height / vh),
    svg = refs.svg;
  svg.style.width = (vw * scale).toFixed(1) + 'px';
  svg.style.height = (vh * scale).toFixed(1) + 'px';
  svg.style.left = ((r.width - vw * scale) / 2).toFixed(1) + 'px';
  svg.style.top = ((r.height - vh * scale) / 2).toFixed(1) + 'px';
  const R = Math.min(64, Math.max(50, 18 / scale));
  const hitR = Math.max(R + 14, 27 / scale);
  const ballR = Math.max(13, 6.5 / scale);
  const fs = Math.min(R * 0.74, Math.max(30, 11.5 / scale)),
    nfs = Math.max(24, 10.5 / scale);
  const br = Math.max(R * 0.36, 7.5 / scale),
    bo = R * 0.76;
  for (const id of VB.IDS) {
    const n = refs.nodes[id];
    n.disc.setAttribute('r', String(R));
    n.shadow.setAttribute('r', String(R));
    n.ring.setAttribute('r', String(R + 12));
    // the "me" ring: clear of the passer/hitter ring at its thickest (R+16.5), drawn as four arcs centred on the diagonals
    const mr = R + 25,
      quarter = (Math.PI * mr) / 2,
      gap = quarter * 0.3;
    n.me.setAttribute('r', String(mr));
    n.me.setAttribute('stroke-dasharray', `${(quarter - gap).toFixed(1)} ${gap.toFixed(1)}`);
    n.me.setAttribute('stroke-dashoffset', (-gap / 2).toFixed(1));
    n.label.setAttribute('font-size', fs.toFixed(1));
    n.label.setAttribute('dy', (fs * 0.35).toFixed(1));
    n.name.setAttribute('font-size', nfs.toFixed(1));
    n.name.setAttribute('y', (R + nfs * 1.02).toFixed(1));
    n.name.setAttribute('stroke-width', (nfs * 0.3).toFixed(1));
    n.zb.setAttribute('r', br.toFixed(1));
    n.zb.setAttribute('cx', bo.toFixed(1));
    n.zb.setAttribute('cy', (-bo).toFixed(1));
    n.zt.setAttribute('x', bo.toFixed(1));
    n.zt.setAttribute('y', (-bo + br * 0.43).toFixed(1));
    n.zt.setAttribute('font-size', (br * 1.25).toFixed(1));
  }
  const lfs = Math.max(26, 10 / scale),
    ct = refs.courtText;
  ct.them.setAttribute('font-size', String(lfs));
  ct.them.setAttribute('y', String(V.y0 * U + lfs * 1.35));
  ct.plan.setAttribute('font-size', String(lfs));
  ct.plan.setAttribute('y', String(V.y0 * U + lfs * 1.35));
  fitPlanName(ct, ct.plan.dataset.name || '');
  ct.zone.setAttribute('font-size', String(lfs));
  ct.zone.setAttribute('y', String(V.y1 * U - lfs * 0.55));
  ct.bench.setAttribute('font-size', String(lfs));
  ct.bench.setAttribute('x', String(VB.BENCH[0] * U + R + 16));
  ct.bench.setAttribute('y', String(VB.BENCH[1] * U + lfs * 0.35));
  return { scale, R, hitR, ballR };
}
