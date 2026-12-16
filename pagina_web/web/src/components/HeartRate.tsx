import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtNum } from '../lib/heartrate';
import { useElementWidth } from '../lib/hooks';
import { DELAY_MS, LiveBuffer, NO_READING, POLL_MS, read, trace, WINDOW_MS, type Reading } from '../lib/live';
import { usePolling } from '../lib/api';
import { GlitchCopy } from './GlitchCopy';
import { Cursor, Glow, Ticks } from './visuals';
import { steps, useScrollVar } from '../lib/motion';
import { useReducedMotion, useUi } from '../lib/ui';

/* ---------- lienzo ------------------------------------------------------ */

const Y_MIN = 40;
const Y_MAX = 190;
const Y_TICKS = [40, 70, 100, 130, 160, 190];

/** Medidas comunes a las dos versiones (en vivo y glitch), para que no salte nada al cambiar. */
function layout(width: number) {
  const W = Math.max(width, 280);
  const narrow = W < 640;
  const H = narrow ? 280 : 420;
  // a la derecha queda sitio para la etiqueta de la media
  const pad = { l: narrow ? 34 : 46, r: narrow ? 42 : 54, t: 34, b: 34 };
  const iw = W - pad.l - pad.r,
    ih = H - pad.t - pad.b;
  /** Por encima de 190 (o por debajo de 40) la línea se queda en el borde. */
  const y = (bpm: number) => pad.t + (1 - (Math.max(Y_MIN, Math.min(Y_MAX, bpm)) - Y_MIN) / (Y_MAX - Y_MIN)) * ih;
  return { W, H, narrow, pad, iw, ih, y, right: W - pad.r, base: pad.t + ih };
}
type Layout = ReturnType<typeof layout>;

function Readout({ bpm, last }: { bpm: string; last: string }) {
  const val = (
    <>
      {/* ancho según las cifras: los números no miden todos lo mismo y moverían la unidad */}
      <span className="hr__bpm tnum" style={{ minWidth: `${bpm.length * 0.53}em` }}>
        {bpm}
      </span>
      <span className="hr__unit">bpm</span>
    </>
  );
  return (
    <div className="hr__readout">
      <div className="hr__val gx">
        {val}
        <GlitchCopy n={2}>{val}</GlitchCopy>
      </div>
      <dl className="hr__meta">
        <div>
          <dt>última lectura</dt>
          <dd className="tnum">{last}</dd>
        </div>
      </dl>
    </div>
  );
}

/** Retícula y ejes, con la escala fija de 40 a 190 bpm. */
function Axes({ l }: { l: Layout }) {
  return (
    <>
      {Y_TICKS.map((v) => (
        <g key={v}>
          <line className="hr__grid" x1={l.pad.l} x2={l.right} y1={l.y(v)} y2={l.y(v)} />
          <text className="hr__ylab" x={l.pad.l - 10} y={l.y(v)} dy="0.32em" textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      <line className="hr__axis" x1={l.pad.l} x2={l.right} y1={l.base} y2={l.base} />
      <line className="hr__axis" x1={l.pad.l} x2={l.pad.l} y1={l.pad.t} y2={l.base} />
      <text className="hr__ytitle" x={l.pad.l - 10} y={l.pad.t - 20} textAnchor="end">
        bpm
      </text>
    </>
  );
}

function Waiting() {
  return (
    <p className="hr__waiting" aria-live="polite">
      <span className="hr__waiting-dot" aria-hidden="true">
        •
      </span>{' '}
      waiting for signal<span className="dots-anim" aria-hidden="true" />
      <Cursor />
    </p>
  );
}

/* ---------- gráfica en vivo --------------------------------------------- */

const hms = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const hm = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
/** Separaciones posibles entre horas del eje x. */
const X_STEPS = [30_000, 60_000, 120_000];

const sameReading = (a: Reading, b: Reading) => a.bpm === b.bpm && a.last === b.last && a.mean === b.mean;

/**
 * Los latidos de los últimos 5 minutos, en continuo movimiento: un segundo de
 * eje por segundo real, como en la aplicación de la exposición. La línea solo
 * se rehace cuando llegan latidos; en cada fotograma basta con desplazarla,
 * sin pasar por React.
 */
function LiveChart() {
  const reduced = useReducedMotion();
  const [buffer] = useState(() => new LiveBuffer());
  usePolling((signal) => buffer.load(signal), POLL_MS);

  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const l = useMemo(() => layout(width), [width]);
  const line = useRef<SVGPathElement>(null);
  const meanRef = useRef<SVGGElement>(null);
  const hours = useRef<SVGGElement>(null);
  const [reading, setReading] = useState<Reading>(NO_READING);

  const step = X_STEPS.find((s) => WINDOW_MS / s <= Math.max(3, Math.floor(l.iw / (l.narrow ? 76 : 100)))) ?? X_STEPS[X_STEPS.length - 1];
  const nHours = Math.ceil(WINDOW_MS / step) + 1;

  useEffect(() => {
    if (width <= 0) return;
    const fmt = step < 60_000 ? hms : hm;
    const pxPerMs = l.iw / WINDOW_MS;
    let raf = 0;
    let drawn = -1; // versión de los latidos ya dibujada
    let origin = 0; // hora del borde derecho al dibujarla
    let gapMs = 0;
    let shown = NO_READING;
    let meanY: number | null = null;
    let lastRead = -Infinity;
    let lastPaint = -Infinity;

    const paint = (now: number) => {
      raf = requestAnimationFrame(paint);
      // con movimiento reducido avanza a pasos, uno por segundo
      if (reduced && now - lastPaint < 1000) return;
      lastPaint = now;
      const end = Date.now() - DELAY_MS;

      if (drawn !== buffer.version) {
        const path = trace(buffer.beats, end, pxPerMs, l.y);
        line.current?.setAttribute('d', path.d);
        gapMs = path.gapMs;
        origin = end;
        drawn = buffer.version;
      }
      line.current?.setAttribute('transform', `translate(${(l.right - (end - origin) * pxPerMs).toFixed(2)} 0)`);

      // las horas viajan con la línea y se desvanecen junto a los bordes
      const first = Math.ceil((end - WINDOW_MS) / step) * step;
      Array.from(hours.current?.children ?? []).forEach((g, i) => {
        const t = first + i * step;
        const x = l.right - (end - t) * pxPerMs;
        const label = g.lastElementChild!;
        const text = fmt.format(t);
        if (label.textContent !== text) label.textContent = text;
        g.setAttribute('transform', `translate(${x.toFixed(2)} ${l.base})`);
        g.setAttribute('opacity', Math.max(0, Math.min(1, (x - l.pad.l) / 28, (l.right - x) / 28)).toFixed(2));
      });

      if (now - lastRead > 120) {
        lastRead = now;
        const next = read(buffer.beats, end, gapMs);
        if (!sameReading(shown, next)) setReading(next);
        shown = next;
      }
      if (shown.mean == null) meanY = null;
      else {
        const target = l.y(shown.mean);
        meanY = meanY == null || reduced ? target : meanY + (target - meanY) * 0.08;
        meanRef.current?.setAttribute('transform', `translate(0 ${meanY.toFixed(2)})`);
      }
    };
    raf = requestAnimationFrame(paint);
    return () => cancelAnimationFrame(raf);
  }, [buffer, l, width, step, reduced]);

  const { bpm, last, mean } = reading;
  const empty = last == null;
  return (
    <div className={`hr hr--live ${bpm == null ? 'is-off' : ''} ${empty ? 'is-waiting' : ''}`}>
      <Readout bpm={bpm == null ? '--' : fmtNum(bpm)} last={last == null ? '—' : hms.format(last)} />
      <div className="hr__plot" ref={wrapRef}>
        {width > 0 && (
          <svg
            width={l.W}
            height={l.H}
            viewBox={`0 0 ${l.W} ${l.H}`}
            className="hr__svg"
            role="img"
            aria-label={
              mean == null
                ? 'Gráfica de frecuencia cardíaca sin datos: esperando la señal de la aplicación.'
                : `Frecuencia cardíaca en vivo, últimos ${WINDOW_MS / 60_000} minutos: media de ${fmtNum(mean)} pulsaciones por minuto.`
            }
          >
            <defs>
              <clipPath id="hr-area">
                <rect x={l.pad.l} y={l.pad.t - 2} width={l.iw} height={l.ih + 4} />
              </clipPath>
            </defs>
            <Axes l={l} />
            <g ref={hours}>
              {Array.from({ length: nHours }, (_, i) => (
                <g key={i} opacity={0}>
                  <line className="hr__tick" y2={5} />
                  <text className="hr__xlab" y={22} textAnchor="middle" />
                </g>
              ))}
            </g>
            <g clipPath="url(#hr-area)">
              <path ref={line} className="hr__line" />
            </g>
            {/* la etiqueta va en el margen, al final de la discontinua: nunca tapa la línea */}
            <g ref={meanRef} className="hr__meang">
              <line className="hr__mean" x1={l.pad.l} x2={l.right} />
              <text className="hr__meanlab" x={l.right + 8} y={-3}>
                media
              </text>
              <text className="hr__meanlab tnum" x={l.right + 8} y={11}>
                {mean == null ? '' : fmtNum(mean)}
              </text>
            </g>
          </svg>
        )}
        {empty && <Waiting />}
      </div>
      <div className="hr__foot">
        <p>Eje x: hora de cada lectura · eje y: bpm · discontinua: media de las lecturas en pantalla, sin contar los huecos.</p>
      </div>
    </div>
  );
}

/* ---------- modo glitch: la gráfica está, pero la señal no llega --------- */

const EMPTY_X = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'];

/**
 * Misma gráfica, mismo marco, sin ninguna lectura. Es la versión de la
 * interfaz corrompida: aquí no se pide nada a la API.
 */
function EmptyChart() {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const l = layout(width);
  const x = (i: number) => l.pad.l + (i / (EMPTY_X.length - 1)) * l.iw;
  const plot = (
    <>
      {width > 0 && (
        <svg width={l.W} height={l.H} viewBox={`0 0 ${l.W} ${l.H}`} className="hr__svg" role="img" aria-label="Gráfica de frecuencia cardíaca sin datos: se ha perdido la señal de la aplicación.">
          <Axes l={l} />
          {EMPTY_X.map((t, i) => (
            <g key={t}>
              <line className="hr__grid hr__grid--v" x1={x(i)} x2={x(i)} y1={l.pad.t} y2={l.base} />
              <line className="hr__tick" x1={x(i)} x2={x(i)} y1={l.base} y2={l.base + 5} />
              {(!l.narrow || i % 2 === 0) && (
                <text className="hr__xlab" x={x(i)} y={l.base + 22} textAnchor={i === 0 ? 'start' : i === EMPTY_X.length - 1 ? 'end' : 'middle'}>
                  {t}
                </text>
              )}
            </g>
          ))}
          <text className="hr__xtitle" x={l.right} y={l.pad.t - 20} textAnchor="end">
            hora
          </text>
        </svg>
      )}
      <Waiting />
    </>
  );
  return (
    <div className="hr hr--empty">
      <Readout bpm="--" last="—" />
      <div className="hr__plot" ref={wrapRef}>
        {plot}
        <GlitchCopy kind="figura" n={1}>
          {plot}
        </GlitchCopy>
      </div>
    </div>
  );
}

/* ---------- sección --------------------------------------------------- */

export function HeartRateSection() {
  const { ui } = useUi();
  // misma regla que los trackers: con la interfaz corrompida no hay señal
  const glitch = ui === 'corrupted' || ui === 'restoring';
  // T3 · latido: el resplandor del panel escala en dos pulsos mientras se recorre la gráfica
  const panel = useScrollVar<HTMLDivElement>('through', (p, el) => {
    const beat = steps(p, [[0.15, 0.9], [0.3, 1.1], [0.36, 0.96], [0.42, 1.16], [0.55, 0.92], [0.7, 1.08], [0.76, 0.96], [0.82, 1.12], [1, 0.92]]);
    el.style.setProperty('--beat', beat.toFixed(3));
  }, 0.5);
  const title = (
    <>
      registro<span className="data-title__px">_cardíaco</span>
    </>
  );

  return (
    <section id="datos" className="sec-data" aria-labelledby="datos-h">
      <div ref={panel} className="data-panel">
        <Glow className="data-glow" />
        <header className="data-head">
          <h2 id="datos-h" className="data-title gx gx--fit">
            {title}
            <GlitchCopy flip>{title}</GlitchCopy>
          </h2>
          <p className="data-lead">Cada punto es una lectura de la aplicación, situada en su momento exacto. Lo que falta se queda como falta.</p>
          <Ticks n={8} className="data-ticks" />
        </header>
        <div className="hr-wrap">
          {/* la clave hace que cada versión entre con su fundido; al salir de la versión en vivo se deja de pedir datos */}
          <div key={glitch ? 'glitch' : 'live'} className="hr-fade">
            {glitch ? <EmptyChart /> : <LiveChart />}
          </div>
        </div>
      </div>
    </section>
  );
}
