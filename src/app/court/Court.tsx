// The court: static lines and labels in JSX, one group per player. Positions, rings, feet, overlays and the ball
// are written every frame by court/draw.js through the refs collected here.
import { createEffect, onSettled } from 'solid-js';
import VB from '../../core.js';
import type { Id } from '../../core.js';
import type { CourtRefs, PuckNodes } from '../types.ts';
import { V, U, fitPlanName } from './geometry.ts';
import { court, resize, kick, script } from '../engine.ts';
import { ui, frozen } from '../uiState.ts';
import { store } from '../state.ts';
import { t, code, nameOf, planName, planNameOf } from '../text.ts';
import { wireDrag } from './drag.ts';
import { quizKey } from './quizKeys.ts';

const ZONES: Record<string, [number, number]> = { 4: [150, 150], 3: [450, 150], 2: [750, 150], 5: [150, 600], 6: [450, 600], 1: [750, 600] };

function Puck(props: { id: Id; node: PuckNodes }) {
  const id = props.id,
    role = VB.roleOfId(id).toLowerCase(),
    n = props.node;
  const onCourt = () => script().L.court.includes(id);
  return (
    <g
      ref={e => {
        n.g = e;
      }}
      class="puck"
      data-id={id}
      aria-label={t(`player.role.${id}`)}
    >
      {/* "who are you": four heavy arcs outside the passer/hitter ring, open at the sides, top and bottom (the name sits there) */}
      <circle
        ref={e => {
          n.me = e;
        }}
        class="me-ring"
        stroke-width="10"
        opacity="0"
      />
      <circle
        ref={e => {
          n.ring = e;
        }}
        class="puck-ring"
        stroke-width="6"
        opacity="0"
      />
      <circle
        ref={e => {
          n.shadow = e;
        }}
        class="puck-shadow"
        cy="6"
      />
      <circle
        ref={e => {
          n.disc = e;
        }}
        class="disc"
        stroke-width="6"
        style={`fill:var(--r-${role})`}
      />
      <rect
        ref={e => {
          n.footL = e;
        }}
        class="foot"
        x="-23"
        y="-15"
        width="11"
        height="30"
        rx="4"
      />
      <rect
        ref={e => {
          n.footR = e;
        }}
        class="foot"
        x="12"
        y="-15"
        width="11"
        height="30"
        rx="4"
      />
      <text
        ref={e => {
          n.label = e;
        }}
        class="code"
        text-anchor="middle"
        style={`fill:var(--r-${role}-ink)`}
      >
        {code(id)}
      </text>
      <text
        ref={e => {
          n.name = e;
        }}
        class="name"
        text-anchor="middle"
      >
        {store.names[id] || ''}
      </text>
      <circle
        ref={e => {
          n.zb = e;
        }}
        class="zb"
      />
      <text
        ref={e => {
          n.zt = e;
        }}
        class="zt"
        text-anchor="middle"
      >
        {onCourt() ? script().L.zoneOf(id) : ''}
      </text>
    </g>
  );
}

export default function Court() {
  const w = (V.x1 - V.x0) * U,
    h = (V.y1 - V.y0) * U;
  const refs = { layers: {}, nodes: {}, courtText: {} } as CourtRefs;
  const placing = () => frozen() && !!ui.quiz.q; // a quiz question is open: the court takes keys
  for (const id of VB.IDS) refs.nodes[id] = {} as PuckNodes;
  let wrap!: HTMLDivElement;
  const lines = { class: 'c-line', 'stroke-width': 5 };
  const bench = () => (script().L.bench.length || frozen() ? t('court.label.bench') : '');

  // the plan's name follows the open plan (the asked plan during a plan question) and the language ("Opponent" beside it changes length too)
  createEffect(
    () => [ui.quiz.on && ui.quiz.q?.kind === 'plan' ? planNameOf(ui.quiz.q.plan!) : planName(VB.openPlan(store)), t('court.label.them')],
    ([name]) => {
      if (refs.courtText.plan) fitPlanName(refs.courtText, name);
    }
  );

  onSettled(() => {
    court.refs = refs;
    court.wrap = wrap;
    resize();
    const unwire = wireDrag(refs.svg);
    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(resize);
      ro.observe(wrap);
    }
    addEventListener('resize', resize);
    document.fonts?.ready.then(resize); // the plan's name is fitted by measuring it, which needs the board's font
    kick();
    return () => {
      unwire();
      if (ro) ro.disconnect();
      removeEventListener('resize', resize);
      court.refs = null;
    };
  });

  return (
    <div
      class="court-wrap"
      id="courtWrap"
      ref={e => {
        wrap = e;
      }}
    >
      <svg
        ref={e => {
          refs.svg = e;
        }}
        id="court"
        role={placing() ? 'application' : 'img'}
        tabindex={placing() ? 0 : undefined}
        preserveAspectRatio="xMidYMid meet"
        viewBox={`${V.x0 * U} ${V.y0 * U} ${w} ${h}`}
        aria-label={placing() ? t('quiz.court', { name: nameOf(ui.quiz.q!.id) }) : t('court.aria.court')}
        onKeyDown={quizKey}
      >
        <defs>
          <pattern id="hatch" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="18" class="hatch-fill" />
          </pattern>
        </defs>
        <rect x={V.x0 * U} y={V.y0 * U} width={w} height={h} class="c-free" />
        <rect x="0" y={V.y0 * U} width="900" height={-V.y0 * U} class="c-opp" />
        <rect x="0" y="0" width="900" height="900" class="c-court" />
        <rect x="0" y="0" width="900" height="300" class="c-front" />
        {Object.keys(ZONES).map(z => (
          <text x={ZONES[z][0]} y={ZONES[z][1] + 60} text-anchor="middle" font-size="170" class="c-zone">
            {z}
          </text>
        ))}
        {/* Lines are 5 cm wide and belong to the court (rule 1.3). Attack-line extensions and service-zone marks as in rules 1.3.4 and 1.4.2. */}
        <g {...lines}>
          <rect x="2.5" y="0" width="895" height="897.5" />
          <line x1="0" y1="300" x2="900" y2="300" />
          <line x1="2.5" y1={V.y0 * U} x2="2.5" y2="0" />
          <line x1="897.5" y1={V.y0 * U} x2="897.5" y2="0" />
          <line x1="-20" y1="300" x2={V.x0 * U} y2="300" stroke-dasharray="15 20" />
          <line x1="920" y1="300" x2={V.x1 * U} y2="300" stroke-dasharray="15 20" />
          <line x1="2.5" y1="920" x2="2.5" y2="935" />
          <line x1="897.5" y1="920" x2="897.5" y2="935" />
        </g>
        <rect x="-50" y="-7" width="1000" height="14" class="c-net" />
        <rect x="-50" y="-2" width="1000" height="4" class="c-tape" />
        <circle cx="-50" cy="0" r="11" class="c-post" />
        <circle cx="950" cy="0" r="11" class="c-post" />
        {[-1, 895].flatMap(ax => [0, 1, 2, 3].map(i => <rect x={ax} y={-43 + i * 9} width="6" height="9" fill={i % 2 ? '#FFFFFF' : '#D7262E'} />))}
        <text
          ref={e => {
            refs.courtText.them = e;
          }}
          x="22"
          text-anchor="start"
          class="c-label"
        >
          {t('court.label.them')}
        </text>
        {/* the open game plan, across the net strip from "Opponent": which plan the pucks follow, always in view */}
        <text
          ref={e => {
            refs.courtText.plan = e;
          }}
          id="planName"
          x="878"
          text-anchor="end"
          class="c-label"
        />
        <text
          ref={e => {
            refs.courtText.zone = e;
          }}
          x="450"
          text-anchor="middle"
          class="c-label"
        >
          {t('court.label.serveZone')}
        </text>
        <text
          ref={e => {
            refs.courtText.bench = e;
          }}
          text-anchor="start"
          class="c-label"
        >
          {bench()}
        </text>
        <g
          ref={e => {
            refs.layers.region = e;
          }}
        />
        <g
          ref={e => {
            refs.layers.lines = e;
          }}
        />
        <g
          ref={e => {
            refs.layers.routes = e;
          }}
        />
        <g
          ref={e => {
            refs.layers.ghost = e;
          }}
        />
        <g
          ref={e => {
            refs.layers.pucks = e;
          }}
        >
          {VB.IDS.map(id => (
            <Puck id={id} node={refs.nodes[id]} />
          ))}
        </g>
        <g
          ref={e => {
            refs.layers.ball = e;
          }}
          pointer-events="none"
        >
          <ellipse
            ref={e => {
              refs.ballShadow = e;
            }}
            class="ball-shadow"
          />
          <g
            ref={e => {
              refs.ballG = e;
            }}
            id="ball"
          >
            <circle r="10" fill="#FFD21F" stroke="#14213D" stroke-width="1.2" />
            <path d="M-9 -3.2C-4 -7.6 4 -7.6 9 -3.2M-9 3.2C-4 7.6 4 7.6 9 3.2" stroke="#1D4FB8" stroke-width="3" fill="none" stroke-linecap="round" />
          </g>
        </g>
      </svg>
    </div>
  );
}
