import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { GlitchCopy } from './GlitchCopy';
import { asciiField, CHAR_W, LINE_H, type Motif } from '../lib/ascii';

/* ---------- logo: dos cuerpos que se acercan sin llegar a tocarse ----- */

/*
  Construcción: dos círculos de radio 11 sobre una retícula de 64 × 28.
  Centros en x = 14 y x = 50: quedan 14 unidades de aire entre los bordes.
  Ese hueco es el lugar de la transmisión (el latido), nunca del contacto.
*/
const LOGO_W = 64,
  LOGO_H = 28;

export function Logo({ h = 22, title = 'wishuwerehere.exe', className = '' }: { h?: number; title?: string; className?: string }) {
  return (
    <svg className={`logo ${className}`} height={h} viewBox={`0 0 ${LOGO_W} ${LOGO_H}`} {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}>
      <circle className="logo__a" cx="14" cy="14" r="11" />
      <circle className="logo__b" cx="50" cy="14" r="11" />
      {/* latido en el hueco: se dispara al pasar el cursor */}
      <circle className="logo__wave" cx="32" cy="14" r="2" />
      <circle className="logo__wave logo__wave--2" cx="32" cy="14" r="2" />
    </svg>
  );
}

/* Matriz de Bayer 8 × 8: orden en que aparecen las celdas del tramado. */
const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

/**
 * Logo animado de la pantalla de carga: los círculos aparecen con un tramado
 * dither, se acercan, se detienen y en el hueco nace una onda breve de latido
 * (dos pulsos) que se desvanece. Todo con CSS: transform y opacity.
 */
export function LogoAnimated({ title = 'wishuwerehere.exe' }: { title?: string }) {
  const cell = 0.8;
  const cells = useMemo(() => {
    const out: { x: number; y: number; d: number }[] = [];
    // el tramado cubre la zona que recorren los círculos (más ancha que el logo final)
    for (let y = 0; y * cell < LOGO_H; y++)
      for (let x = Math.floor(-12 / cell); x * cell < LOGO_W + 12; x++) {
        out.push({ x: x * cell, y: y * cell, d: BAYER[((y % 8) + 8) % 8][((x % 8) + 8) % 8] });
      }
    return out;
  }, []);
  return (
    <svg className="logo logo--anim" viewBox={`-12 0 ${LOGO_W + 24} ${LOGO_H}`} role="img" aria-label={title} overflow="visible">
      <defs>
        <mask id="logo-dither" maskUnits="userSpaceOnUse" x="-12" y="0" width={LOGO_W + 24} height={LOGO_H}>
          {cells.map((c, i) => (
            <rect key={i} className="logo__cell" x={c.x} y={c.y} width={cell + 0.02} height={cell + 0.02} fill="#fff" style={{ animationDelay: `${c.d * 13.5}ms` }} />
          ))}
        </mask>
      </defs>
      <g mask="url(#logo-dither)">
        <circle className="logo__a logo__a--move" cx="14" cy="14" r="11" />
        <circle className="logo__b logo__b--move" cx="50" cy="14" r="11" />
      </g>
      <circle className="logo__pulse" cx="32" cy="14" r="1.5" />
      <circle className="logo__pulse logo__pulse--2" cx="32" cy="14" r="1.5" />
    </svg>
  );
}

/** Marcas de encuadre "- | - | - |" de las referencias. */
export function Ticks({ n = 6, className = '' }: { n?: number; className?: string }) {
  return (
    <span className={`ticks ${className}`} aria-hidden="true">
      {'- | '.repeat(n).trim()}
    </span>
  );
}

/** Cursor parpadeante. */
export const Cursor = ({ ch = '_' }: { ch?: string }) => (
  <span className="cursor" aria-hidden="true">
    {ch}
  </span>
);

/** "• texto" de estado de sistema, con el punto en rosa. `glitch`: se anima en el estado corrompido. */
export function Status({ children, className = '', glitch = false }: { children: ReactNode; className?: string; glitch?: boolean }) {
  const text = (
    <>
      <span className="status__dot" aria-hidden="true">
        •
      </span>{' '}
      {children}
    </>
  );
  return (
    <p className={`status ${glitch ? 'gx' : ''} ${className}`}>
      {text}
      {glitch && <GlitchCopy n={1}>{text}</GlitchCopy>}
    </p>
  );
}

/* ---------- placeholder de imagen ------------------------------------ */

type Tone = 'fog' | 'blush' | 'lilac' | 'dusk';
/** Campos de color tomados de las referencias: núcleo rojo-naranja, halo lavanda, rosa y algún pastel. */
const BLOBS: Record<Tone, string[]> = {
  fog: ['#e7a7bf', '#cbc2e3', '#9f9ea4'],
  blush: ['#ff8fb2', '#f6b49a', '#d9cdea'],
  lilac: ['#b9addb', '#f2a6c2', '#e5e3ea'],
  dusk: ['#ff4f8a', '#7f7c88', '#c9c0e2'],
};

interface PlateProps {
  id: string;
  note: string;
  motif: Motif;
  src?: string | null;
  alt: string;
  tone?: Tone;
  render?: 'ascii' | 'dots';
  /** ancho / alto; sin él, ocupa la altura del contenedor */
  aspect?: number;
  cols?: number;
  seed?: number;
  className?: string;
  caption?: ReactNode;
  children?: ReactNode;
}

/**
 * Imagen editorial. Sin `src`, dibuja el motivo previsto en ASCII o en matriz
 * de puntos sobre un campo desenfocado, y lo identifica como placeholder.
 */
export function Plate({ id, note, motif, src, alt, tone = 'fog', render = 'ascii', aspect, cols = 110, seed = 1, className = '', caption, children }: PlateProps) {
  const a = aspect ?? 16 / 9;
  const rows = Math.max(8, Math.round((cols * CHAR_W) / (LINE_H * a)));
  const field = useMemo(() => (src ? '' : asciiField(motif, cols, rows, seed)), [src, motif, cols, rows, seed]);
  const dotRows = Math.round(48 / a);
  const dots = useMemo(() => (src || render !== 'dots' ? '' : asciiField(motif, 48, dotRows, seed, 1, 1)), [src, render, motif, dotRows, seed]);
  const b = BLOBS[tone];
  const r = (k: number) => ((Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;

  const style = {
    ...(aspect ? { aspectRatio: String(aspect) } : {}),
    ['--cols' as string]: cols,
    ['--rows' as string]: rows,
  } as CSSProperties;

  return (
    <figure className={`plate plate--${tone} ${src ? 'plate--img' : 'plate--ph'} ${className}`}>
      <div className="plate__frame" style={style}>
        {src ? (
          <img src={src} alt={alt} loading="lazy" decoding="async" />
        ) : (
          <>
            <div className="plate__blur" aria-hidden="true">
              {b.map((c, k) => (
                <i key={k} style={{ background: c, left: `${10 + r(k) * 60}%`, top: `${5 + r(k + 3) * 55}%`, width: `${45 + r(k + 6) * 35}%`, height: `${50 + r(k + 9) * 40}%` }} />
              ))}
            </div>
            {render === 'ascii' ? (
              <pre className="plate__ascii" aria-hidden="true">
                {field}
              </pre>
            ) : (
              <svg className="plate__dots" viewBox={`0 0 48 ${dotRows}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                {dots.split('\n').flatMap((line, y) =>
                  [...line].map((ch, x) => {
                    const d = ' .:-=+*#%@'.indexOf(ch) / 9;
                    return d > 0.22 ? <circle key={`${x}-${y}`} cx={x + 0.5} cy={y + 0.5} r={0.18 + d * 0.26} /> : null;
                  }),
                )}
              </svg>
            )}
            <i className="grain" aria-hidden="true" />
            <Ticks n={5} className="plate__tk plate__tk--a" />
            <Ticks n={5} className="plate__tk plate__tk--b" />
            <span className="plate__tag">
              <span className="plate__id">{id}.placeholder</span> {note}
            </span>
            <span className="sr-only">{alt} (imagen pendiente)</span>
          </>
        )}
        {children}
      </div>
      {caption && <figcaption className="plate__cap">{caption}</figcaption>}
    </figure>
  );
}

/* ---------- formas de puntos de los trackers ------------------------- */

const N = 15;
function cellsFor(shape: 'triangle' | 'circle') {
  const out: { x: number; y: number }[] = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const cx = x + 0.5,
        cy = y + 0.5;
      if (shape === 'circle') {
        if (Math.hypot(cx - N / 2, cy - N / 2) <= N / 2 - 0.1) out.push({ x, y });
      } else {
        // triángulo equilátero con el vértice arriba
        const top = 1,
          bottom = N - 1;
        if (cy < top || cy > bottom) continue;
        const half = ((cy - top) / (bottom - top)) * (N / 2) * 1.02;
        if (Math.abs(cx - N / 2) <= half) out.push({ x, y });
      }
    }
  return out;
}

/**
 * Triángulo o círculo hecho de puntos. `fill` (0–1) rellena desde abajo con
 * el valor medido o derivado; con `null`, la forma queda solo como contorno
 * de puntos huecos: no hay dato que la llene.
 */
export function DotShape({ shape, fill, label, on }: { shape: 'triangle' | 'circle'; fill: number | null; label: string; on: boolean }) {
  const cells = useMemo(() => cellsFor(shape), [shape]);
  const ys = cells.map((c) => c.y);
  const y0 = Math.min(...ys),
    y1 = Math.max(...ys);
  const level = fill == null ? -1 : y1 + 1 - Math.max(0, Math.min(1, fill)) * (y1 + 1 - y0);
  return (
    <svg className={`dshape dshape--${shape} ${fill == null ? 'dshape--void' : ''} ${on ? 'is-on' : ''}`} viewBox={`0 0 ${N} ${N}`} role="img" aria-label={label}>
      {cells.map(({ x, y }) => {
        const filled = fill != null && y + 0.5 >= level;
        return (
          <circle
            key={`${x}-${y}`}
            className={filled ? 'dshape__on' : 'dshape__off'}
            cx={x + 0.5}
            cy={y + 0.5}
            r={filled ? 0.38 : 0.2}
            style={filled ? { transitionDelay: `${(y1 - y) * 80}ms` } : undefined}
          />
        );
      })}
    </svg>
  );
}

/* ---------- haz de líneas rojas (referencia "LOVE") ------------------- */

/**
 * Un haz de N curvas que se interpolan entre dos trazos: la cinta ondulada
 * de la referencia. En Readymag es una imagen SVG estática; lo que se anima
 * es su rotación y su escala.
 */
export function LineBundle({ n = 22, className = '', seed = 0 }: { n?: number; className?: string; seed?: number }) {
  const paths = useMemo(() => {
    const out: string[] = [];
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      let d = '';
      for (let k = 0; k <= 120; k++) {
        const u = k / 120;
        const a = u * Math.PI * 2;
        // lazo abierto que se cierra sobre sí mismo, como un abrazo incompleto
        const r = 0.34 + 0.07 * Math.sin(3 * a + s * 2.4 + seed) + 0.05 * s;
        const x = 0.5 + r * Math.sin(a * 0.92 + 0.3) * (1 + 0.18 * Math.sin(a * 2 + s * 1.7));
        const y = 0.52 - r * Math.cos(a * 0.92 + 0.3) * 0.86 + 0.06 * Math.sin(a * 4 + s * 3.1 + seed);
        d += `${k ? 'L' : 'M'}${(x * 1000).toFixed(1)},${(y * 1000).toFixed(1)}`;
      }
      out.push(d);
    }
    return out;
  }, [n, seed]);
  return (
    <svg className={`bundle ${className}`} viewBox="0 0 1000 1000" aria-hidden="true">
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </svg>
  );
}

/** Resplandor de color con grano: el fondo desenfocado de las referencias. */
export function Glow({ className = '', colors = ['#f3c3d3', '#ff2e74', '#cdc4e4', '#e7a7bf'] }: { className?: string; colors?: string[] }) {
  return (
    <div className={`glow ${className}`} aria-hidden="true">
      <i style={{ background: colors[2], left: '8%', top: '10%', width: '70%', height: '78%' }} />
      <i style={{ background: colors[3], left: '40%', top: '30%', width: '55%', height: '60%' }} />
      <i style={{ background: colors[0], left: '22%', top: '26%', width: '50%', height: '52%' }} />
      <i style={{ background: colors[1], left: '32%', top: '36%', width: '28%', height: '30%' }} />
      <b className="grain" />
    </div>
  );
}
