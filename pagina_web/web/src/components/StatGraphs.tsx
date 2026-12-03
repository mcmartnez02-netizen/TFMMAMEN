import type { CSSProperties, ReactNode } from 'react';
import type { ApiStateName } from '../lib/api';
import { useArmed, useTicker, useTween, useTyped } from '../lib/anim';
import { fmtDuration, fmtNum } from '../lib/heartrate';
import { ORBS } from '../lib/orbs';
import type { Session } from '../lib/stats';

/* =========================================================================
   GRÁFICAS DE LOS TRACKERS
   Pasadas de references/graph_mockups/seleccion.html: misma geometría
   (lienzo de 346 × 170), mismos colores y mismas animaciones. Cada una
   tiene dos versiones:
   - con datos (modo normal),
   - sin datos / modo glitch: se dibuja cuando recibe `null`.
   Animación: con `play` (la tarjeta ya está en pantalla) la gráfica añade
   .is-play y arranca su secuencia una sola vez. Las piezas discretas se
   animan en CSS (styles/v9.css) con su retraso en --d; contadores, texto
   escrito y carruseles van con los ganchos de lib/anim.ts.
   Los textos de aviso ("no signal...", "error", "no data_") usan la clase
   .sg-signal: rosa oscuro sobre fondo claro, blanco sobre magenta.
   ========================================================================= */

const CODE = "'Cascadia Code', ui-monospace, monospace";
const PIXEL = "'Pixelify Sans', 'Cascadia Code', monospace";
const INK = '#1F1E23';
const MUTED = '#55535B';
const PINK = '#FF2E74';
const PAPER = '#F5F5F6';

const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const tf = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
/** dd/mm a mano: Intl con día y mes solos quita el cero inicial en algunos navegadores. */
const dmf = {
  format: (t: number) => {
    const d = new Date(t);
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
  },
};
/** Retraso CSS de una pieza (ms desde que arranca la animación). */
const d = (ms: number) => ({ '--d': `${Math.round(ms)}ms` }) as CSSProperties;

/**
 * Tiempos de cada secuencia (ms desde que la tarjeta entra en pantalla).
 * Trackers.tsx los usa para que el valor grande cuente a la vez que la gráfica.
 */
export const TIMING = {
  heart: { t0: 250, dt: 85 },
  rays: { t0: 300, dt: 110 },
  orb: { t0: 200, dt: 60 },
  timeline: { draw: 150, axis: 500, start: 800, band: 1150, bandMs: 900, end: 2050 },
  clock: { tick: 150, tickDt: 22, arc: 780, arcMs: 1100, dot: 1880, type: 2030, dt: 70 },
  km: { a: 150, b: 380, line: 650, lineMs: 1100 },
};

function Frame({ label, run, children }: { label: string; run: boolean; children: ReactNode }) {
  return (
    <svg className={`sg${run ? ' is-play' : ''}`} viewBox="0 0 346 170" role="img" aria-label={label}>
      {children}
    </svg>
  );
}

/* ---------- pulso medio: corazón de píxeles ------------------------------ */

/** Columnas ocupadas en cada fila del corazón (13 × 11, 91 casillas). */
const HEART_ROWS = [
  [2, 3, 4, 8, 9, 10],
  [1, 2, 3, 4, 5, 7, 8, 9, 10, 11],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  [2, 3, 4, 5, 6, 7, 8, 9, 10],
  [3, 4, 5, 6, 7, 8, 9],
  [4, 5, 6, 7, 8],
  [5, 6, 7],
  [6],
];
const HEART = HEART_ROWS.flatMap((cols, row) => cols.map((col) => ({ col, row })));
/** Orden de llenado: filas de abajo arriba; dentro de cada fila, del centro hacia fuera. */
const HEART_RANK = new Map(
  [...HEART].sort((a, b) => b.row - a.row || Math.abs(a.col - 6) - Math.abs(b.col - 6)).map((c, i) => [c, i]),
);
/** Casillas magenta para un llenado de 0–1. */
export const heartCells = (fill: number) => Math.round(clamp01(fill) * HEART.length);

/** `fill`: 0–1, el pulso medio sobre la escala de 40 a 160 bpm. */
export function HeartGraph({ fill, play }: { fill: number | null; play: boolean }) {
  const run = useArmed(play);
  const { t0, dt } = TIMING.heart;
  const n = fill == null ? 0 : heartCells(fill);
  const pctEnd = fill == null ? 0 : Math.round(clamp01(fill) * 100);
  const k = useTween(run && fill != null, n * dt, t0, true);

  if (fill == null) {
    return (
      <Frame label="Pulso medio sesión: sin señal" run={run}>
        {HEART.map(({ col, row }) => (
          <rect key={`${col}-${row}`} x={r2(98.1 + 11.6 * col)} y={r2(22.7 + 11.6 * row)} width={9} height={9} fill="none" stroke={INK} strokeWidth={0.7} />
        ))}
        <g className="sg-sign sg-blink">
          <rect x={123} y={73} width={100} height={21} fill={INK} />
          <text x={173} y={88} fontFamily={PIXEL} fontSize={12} fill={PAPER} textAnchor="middle">
            no signal...
          </text>
        </g>
      </Frame>
    );
  }
  return (
    <Frame label={`Pulso medio sesión: ${pctEnd} % de la escala`} run={run}>
      {HEART.map((c) => {
        const rank = HEART_RANK.get(c)!;
        const on = rank < n;
        return on ? (
          <rect key={`${c.col}-${c.row}`} className="sg-hq" style={d(t0 + rank * dt)} x={r2(97.6 + 11.6 * c.col)} y={r2(22.2 + 11.6 * c.row)} width={10} height={10} />
        ) : (
          <rect key={`${c.col}-${c.row}`} x={r2(97.6 + 11.6 * c.col)} y={r2(22.2 + 11.6 * c.row)} width={10} height={10} fill="#D9D8DB" />
        );
      })}
      <text x={262.4} y={90} fontFamily={CODE} fontSize={11} fill={INK}>
        {Math.round(pctEnd * k)} %
      </text>
    </Frame>
  );
}

/* ---------- tiempo en Relajado: haz de 72 rayos --------------------------- */

const RAYS = Array.from({ length: 72 }, (_, i) => {
  const a = (i * 5 * Math.PI) / 180;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  return { x1: r2(173 + 20 * s), y1: r2(86 - 20 * c), x2: r2(173 + 70 * s), y2: r2(86 - 70 * c) };
});
/** Rayos magenta para una proporción de 0–1. */
export const raysLit = (share: number) => Math.round(clamp01(share) * RAYS.length);
const NO_SIGNAL = ['no signal', 'no signal.', 'no signal..', 'no signal...'];

/** `share`: 0–1, proporción de latidos en Relajado. Se encienden desde las 12 en sentido horario. */
export function RaysGraph({ share, play }: { share: number | null; play: boolean }) {
  const run = useArmed(play);
  // sin datos: los puntos de "no signal" cargan y el texto se recentra en cada paso
  const loading = useTicker(NO_SIGNAL, 420, run && share == null);
  if (share == null) {
    return (
      <Frame label="Tiempo acumulado en máxima proximidad: sin señal" run={run}>
        <circle cx={173} cy={86} r={20} fill="none" stroke={INK} strokeWidth={1} strokeDasharray="3 4" />
        {RAYS.map((r, i) => (
          <circle key={i} cx={r.x2} cy={r.y2} r={0.9} fill={INK} />
        ))}
        <text className="sg-signal" x={173} y={90} fontFamily={PIXEL} fontSize={10} textAnchor="middle">
          {loading}
        </text>
      </Frame>
    );
  }
  const lit = raysLit(share);
  const { t0, dt } = TIMING.rays;
  return (
    <Frame label={`Tiempo acumulado en máxima proximidad: ${Math.round(share * 100)} % de los latidos`} run={run}>
      {RAYS.map((r, i) =>
        i < lit ? (
          <line key={i} {...r} className="sg-ray" style={d(t0 + i * dt)} strokeLinecap="round" />
        ) : (
          <line key={i} {...r} stroke="#B8B7BB" strokeWidth={0.9} strokeLinecap="round" />
        ),
      )}
      <circle cx={173} cy={86} r={2} fill={INK} />
    </Frame>
  );
}

/* ---------- estado predominante: orbe ASCII ------------------------------- */

/**
 * Con datos, el orbe se escribe fila a fila del centro hacia fuera y luego
 * entra en su animación de reposo (jitter, dim, pulse o breathe). Sin datos
 * (o con `state` null), el orbe roto del estado con el cartel "no data_".
 */
export function OrbGraph({ state, glitch, play }: { state: ApiStateName | null; glitch: boolean; play: boolean }) {
  const run = useArmed(play);
  const s = state ?? 'Estresado';
  const orb = ORBS[s];
  const nd = glitch || state == null;
  const rows = (nd ? orb.nd : orb.full).split('\n');
  const mid = (rows.length - 1) / 2;
  const rank = rows.map((_, i) => i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
  const { t0, dt } = TIMING.orb;
  return (
    <div
      className={`orb orb--${orb.idle}${nd ? ' orb--nd' : ''}${run ? ' is-play' : ''}`}
      data-state={s}
      style={{ '--c': orb.color, '--live': `${t0 + rows.length * dt + 80}ms` } as CSSProperties}
      role="img"
      aria-label={`Estado predominante: ${nd ? 'sin datos' : s}`}
    >
      <div className="orb__wrap">
        <pre className="orb__asc">
          {rows.map((line, i) => (
            <span key={i} className="orb__row" style={nd ? undefined : d(t0 + rank.indexOf(i) * dt)}>
              {line}
              {i < rows.length - 1 ? '\n' : ''}
            </span>
          ))}
        </pre>
      </div>
      {nd && <span className="orb__nd sg-signal sg-blink">no data_</span>}
    </div>
  );
}

/* ---------- duración de cada encuentro: línea de tiempo ------------------- */

const TL0 = 20;
const TL1 = 326;

export function TimelineGraph({ data, play }: { data: { span: { start: number; end: number }; sessions: Session[]; last: Session } | null; play: boolean }) {
  const run = useArmed(play);
  if (!data) {
    return (
      <Frame label="Duración de cada encuentro: sin dato" run={run}>
        <line x1={TL0} y1={92} x2={TL1} y2={92} stroke={INK} strokeWidth={1.2} strokeDasharray="3 4" />
        <text x={173} y={80} fontFamily={CODE} fontSize={9} fill={INK} textAnchor="middle">
          sin acontecimientos registrados
        </text>
        <text className="sg-signal sg-blink" x={173} y={108} fontFamily={PIXEL} fontSize={11} textAnchor="middle">
          error
        </text>
      </Frame>
    );
  }
  const T = TIMING.timeline;
  const { span, sessions, last } = data;
  const len = span.end - span.start;
  const sx = (t: number) => r2(len > 0 ? TL0 + ((t - span.start) / len) * (TL1 - TL0) : (TL0 + TL1) / 2);
  const multiDay = new Date(span.start).toDateString() !== new Date(span.end).toDateString();
  const axis = (t: number) => (multiDay ? `${dmf.format(t)} ${tf.format(t)}` : tf.format(t));
  const a = sx(last.start);
  const b = Math.max(sx(last.end), a);
  const anchor = (x: number) => (x > TL1 - 80 ? 'end' : 'start');
  const start = (i: number) => ({ className: 'sg-pop', style: d(T.start + i * 90) });
  const end = (i: number) => ({ className: 'sg-pop', style: d(T.end + i * 90) });
  return (
    <Frame label={`Duración de cada encuentro: última sesión de ${fmtDuration(last.durationMs)}`} run={run}>
      {/* la línea se dibuja de izquierda a derecha */}
      <line x1={TL0} y1={92} x2={TL1} y2={92} stroke={INK} strokeWidth={1.2} className="sg-draw" style={{ '--len': TL1 - TL0, '--ms': '700ms', ...d(T.draw) } as CSSProperties} />
      {/* las etiquetas del eje se ocultan si chocan con las del final de la sesión */}
      {b > TL0 + 70 && (
        <text x={TL0} y={126} fontFamily={CODE} fontSize={8.5} fill={MUTED} textAnchor="start" className="sg-pop" style={d(T.axis)}>
          {axis(span.start)}
        </text>
      )}
      {b < TL1 - 70 && (
        <text x={TL1} y={126} fontFamily={CODE} fontSize={8.5} fill={MUTED} textAnchor="end" className="sg-pop" style={d(T.axis)}>
          {axis(span.end)}
        </text>
      )}
      {sessions
        .filter((s) => s !== last)
        .map((s) => (
          <rect key={s.start} x={sx(s.start)} y={89} width={Math.max(2, sx(s.end) - sx(s.start))} height={6} fill="#B8B7BB" className="sg-pop" style={d(T.axis)} />
        ))}
      {/* inicio, tramo magenta que crece y final */}
      <line x1={a} y1={92} x2={a} y2={64} stroke={MUTED} strokeWidth={0.8} {...start(0)} />
      <circle cx={a} cy={92} r={4} fill={PINK} {...start(1)} />
      <text x={a} y={54} fontFamily={CODE} fontSize={9.5} fill={INK} textAnchor={anchor(a)} {...start(2)}>
        empieza {tf.format(last.start)}
      </text>
      <text x={a} y={66} fontFamily={CODE} fontSize={8.5} fill={MUTED} textAnchor={anchor(a)} {...start(3)}>
        última sesión
      </text>
      <rect x={a} y={88} width={Math.max(2, r2(b - a))} height={8} fill={PINK} className="sg-grow" style={{ '--ms': `${T.bandMs}ms`, ...d(T.band) } as CSSProperties} />
      <line x1={b} y1={92} x2={b} y2={120} stroke={MUTED} strokeWidth={0.8} {...end(0)} />
      <circle cx={b} cy={92} r={4} fill={PINK} {...end(1)} />
      <text x={b} y={134} fontFamily={CODE} fontSize={9.5} fill={INK} textAnchor={anchor(b)} {...end(2)}>
        acaba {tf.format(last.end)}
      </text>
      <text x={b} y={146} fontFamily={CODE} fontSize={8.5} fill={MUTED} textAnchor={anchor(b)} {...end(3)}>
        {fmtDuration(last.durationMs)}
      </text>
    </Frame>
  );
}

/* ---------- desde la última vez: reloj de 24 h ---------------------------- */

const CX = 173;
const CY = 84;
const R = 58;
const DAY = 24 * 3600 * 1000;
const polar = (a: number, r: number) => [r2(CX + r * Math.sin(a)), r2(CY - r * Math.cos(a))] as const;
/** Ángulo de la hora local del día: las 00 arriba, en sentido horario. */
const dayAngle = (t: number) => {
  const dt = new Date(t);
  return ((dt.getHours() * 60 + dt.getMinutes() + dt.getSeconds() / 60) / 1440) * 2 * Math.PI;
};
const TICKS = Array.from({ length: 24 }, (_, h) => {
  const a = (h / 24) * 2 * Math.PI;
  const [x1, y1] = polar(a, 64);
  const [x2, y2] = polar(a, h % 6 ? 67 : 71);
  return { h, x1, y1, x2, y2 };
});
const HOUR_LABELS = [
  { t: '00', h: 0, x: 173, y: 5 },
  { t: '06', h: 6, x: 255, y: 87 },
  { t: '12', h: 12, x: 173, y: 169 },
  { t: '18', h: 18, x: 91, y: 87 },
];

/** Esfera del reloj. Con `animate`, las horas aparecen en sentido horario. */
function Dial({ glitch, animate }: { glitch: boolean; animate: boolean }) {
  const C = TIMING.clock;
  const pop = (h: number) => (animate ? { className: 'sg-pop', style: d(C.tick + h * C.tickDt) } : {});
  return (
    <>
      {glitch ? (
        <circle cx={CX} cy={CY} r={R} fill="none" stroke={INK} strokeOpacity={0.55} strokeWidth={1} strokeDasharray="2 5" />
      ) : (
        <circle cx={CX} cy={CY} r={R} fill="none" stroke={INK} strokeOpacity={0.18} strokeWidth={6} />
      )}
      {TICKS.map(({ h, ...p }) => (
        <line key={h} {...p} stroke={INK} strokeOpacity={0.5} strokeWidth={1} {...pop(h)} />
      ))}
      {HOUR_LABELS.map((l) => (
        <text key={l.t} x={l.x} y={l.y} fontFamily={CODE} fontSize={8.5} fill={glitch ? INK : MUTED} textAnchor="middle" {...pop(l.h)}>
          {l.t}
        </text>
      ))}
    </>
  );
}

/** Arco del final de la última sesión (`end`) hasta ahora (`now`); a partir de 24 h, la vuelta entera. */
export function ClockGraph({ data, play }: { data: { end: number; now: number } | null; play: boolean }) {
  const run = useArmed(play);
  const C = TIMING.clock;
  const day = data ? dmf.format(data.end) : '';
  const year = data ? String(new Date(data.end).getFullYear()) : '';
  const dayTyped = useTyped(day, run && !!data, C.type, C.dt);
  const yearTyped = useTyped(year, run && !!data, C.type + day.length * C.dt, C.dt);

  if (!data) {
    return (
      <Frame label="Fecha recogida de datos: sin señal" run={run}>
        <Dial glitch animate={false} />
        <text x={CX} y={82} fontFamily={CODE} fontSize={15} fill={INK} textAnchor="middle">
          --/--
        </text>
        <text className="sg-signal sg-blink" x={CX} y={98} fontFamily={PIXEL} fontSize={9} textAnchor="middle">
          no signal_
        </text>
      </Frame>
    );
  }
  const { end, now } = data;
  const elapsed = Math.max(0, now - end);
  const full = elapsed >= DAY;
  const a0 = dayAngle(end);
  const a1 = full ? a0 : dayAngle(now);
  const [x0, y0] = polar(a0, R);
  const [x1, y1] = polar(a1, R);
  // el arco se dibuja desde el final de la sesión hacia ahora
  const arcLen = r2(full ? 2 * Math.PI * R : (elapsed / DAY) * 2 * Math.PI * R);
  const draw = { className: 'sg-draw', style: { '--len': arcLen, '--ms': `${C.arcMs}ms`, ...d(C.arc) } as CSSProperties };
  return (
    <Frame label={`Fecha recogida de datos: ${new Date(end).toLocaleDateString('es-ES')}, hace ${fmtDuration(elapsed)}`} run={run}>
      <Dial glitch={false} animate />
      {full ? (
        <circle cx={CX} cy={CY} r={R} fill="none" stroke={PINK} strokeWidth={6} transform={`rotate(${r2((a0 * 180) / Math.PI - 90)} ${CX} ${CY})`} {...draw} />
      ) : (
        elapsed > 60_000 && <path d={`M${x0} ${y0} A${R} ${R} 0 ${elapsed > DAY / 2 ? 1 : 0} 1 ${x1} ${y1}`} fill="none" stroke={PINK} strokeWidth={6} {...draw} />
      )}
      <circle cx={x1} cy={y1} r={5} fill={INK} className="sg-pop" style={d(C.dot)} />
      <text x={CX} y={82} fontFamily={CODE} fontSize={15} fill={INK} textAnchor="middle">
        {dayTyped}
      </text>
      <text x={CX} y={98} fontFamily={CODE} fontSize={10} fill={MUTED} textAnchor="middle">
        {yearTyped}
      </text>
    </Frame>
  );
}

/* ---------- KM distancia: dos cuerpos ------------------------------------- */

const UNKNOWN_KM = ['? km', '?? km', '??? km', '???? km'];

export function KmGraph({ km, play }: { km: number | null; play: boolean }) {
  const run = useArmed(play);
  const K = TIMING.km;
  const glitch = km == null;
  const k = useTween(run && !glitch, K.lineMs, K.line);
  // sin dato: las interrogaciones cargan y la etiqueta se recentra en cada paso
  const unknown = useTicker(UNKNOWN_KM, 520, run && glitch);
  const pop = (ms: number) => (glitch ? {} : { className: 'sg-pop', style: d(ms) });
  return (
    <Frame label={`KM distancia: ${glitch ? 'sin dato' : `${fmtNum(km)} km`}`} run={run}>
      <circle cx={77} cy={86} r={13} fill="none" stroke={INK} strokeWidth={glitch ? 1.6 : 1.2} {...pop(K.a)} />
      <circle cx={269} cy={86} r={13} fill="none" stroke={INK} strokeWidth={glitch ? 1.6 : 1.2} {...pop(K.b)} />
      <line x1={95} y1={86} x2={glitch ? 251 : r2(95 + 156 * k)} y2={86} stroke={glitch ? INK : '#8E8C94'} strokeOpacity={glitch ? 0.55 : 1} strokeWidth={1} strokeDasharray="3 4" />
      <text x={173} y={78} fontFamily={CODE} fontSize={12} fill={glitch ? INK : MUTED} textAnchor="middle" {...pop(K.line)}>
        {glitch ? unknown : `${fmtNum(Math.round(km * k))} km`}
      </text>
      <text x={77} y={118} fontFamily={CODE} fontSize={8.5} fill={glitch ? INK : MUTED} textAnchor="middle" {...pop(K.a)}>
        cuerpo 1
      </text>
      <text x={269} y={118} fontFamily={CODE} fontSize={8.5} fill={glitch ? INK : MUTED} textAnchor="middle" {...pop(K.b)}>
        cuerpo 2
      </text>
    </Frame>
  );
}
