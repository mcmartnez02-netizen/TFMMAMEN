import { useCallback, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { fmtDateTime, fmtDuration, fmtNum, metrics, parseFile, GAP_FACTOR, type HRDataset, type HRSample } from '../lib/heartrate';
import { useElementWidth } from '../lib/hooks';
import { Cursor, Glow, Ticks } from './visuals';
import { steps, useScrollVar } from '../lib/motion';

/* ---------- escalas y ticks -------------------------------------------- */

const MIN = 60_000,
  HOUR = 60 * MIN,
  DAY = 24 * HOUR;
const STEPS = [MIN, 5 * MIN, 15 * MIN, 30 * MIN, HOUR, 2 * HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY, 30 * DAY];
const tf = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });
const df = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit' });

function timeTicks(t0: number, t1: number, maxTicks: number) {
  const span = t1 - t0;
  const step = STEPS.find((s) => span / s <= maxTicks) ?? STEPS[STEPS.length - 1];
  const off = new Date(t0).getTimezoneOffset() * MIN;
  const ticks: number[] = [];
  for (let t = Math.ceil((t0 - off) / step) * step + off; t <= t1; t += step) ticks.push(t);
  const fmt = step >= DAY || span > 36 * HOUR ? (t: number) => (step >= DAY ? df.format(t) : `${df.format(t)} ${tf.format(t)}`) : (t: number) => tf.format(t);
  return { ticks, fmt };
}

/** Divide la serie en tramos continuos: un hueco es un intervalo mayor que GAP_FACTOR × el intervalo mediano. */
function segments(s: HRSample[], gap: number) {
  const out: HRSample[][] = [];
  let cur: HRSample[] = [];
  for (let i = 0; i < s.length; i++) {
    if (i && s[i].t - s[i - 1].t > gap) {
      out.push(cur);
      cur = [];
    }
    cur.push(s[i]);
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Reduce puntos para el trazado conservando mínimos y máximos por columna de píxel. */
function decimate(seg: HRSample[], x: (t: number) => number) {
  if (seg.length < 1200) return seg;
  const out: HRSample[] = [];
  let col = -1,
    lo: HRSample | null = null,
    hi: HRSample | null = null;
  const flush = () => {
    if (lo && hi) out.push(...(lo.t < hi.t ? [lo, hi] : lo === hi ? [lo] : [hi, lo]));
  };
  for (const p of seg) {
    const c = Math.floor(x(p.t));
    if (c !== col) {
      flush();
      col = c;
      lo = hi = p;
    } else {
      if (p.bpm < lo!.bpm) lo = p;
      if (p.bpm > hi!.bpm) hi = p;
    }
  }
  flush();
  return out;
}

/* ---------- gráfica ---------------------------------------------------- */

function Chart({ ds }: { ds: HRDataset }) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [idx, setIdx] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const m = useMemo(() => metrics(ds)!, [ds]);
  const s = ds.samples;

  const W = Math.max(width, 280);
  const narrow = W < 640;
  const H = narrow ? 280 : 420;
  const lane = m.hasStates ? 14 : 0;
  const pad = { l: narrow ? 34 : 46, r: narrow ? 8 : 16, t: 34, b: 34 + lane };
  const iw = W - pad.l - pad.r,
    ih = H - pad.t - pad.b;

  const yLo = Math.floor((m.min - 4) / 10) * 10;
  const yHi = Math.ceil((m.max + 4) / 10) * 10;
  const yStep = yHi - yLo > 70 ? 20 : 10;
  const t0 = m.first.t,
    t1 = Math.max(m.last.t, m.first.t + 1);

  const x = useCallback((t: number) => pad.l + ((t - t0) / (t1 - t0)) * iw, [pad.l, t0, t1, iw]);
  const y = (b: number) => pad.t + (1 - (b - yLo) / (yHi - yLo)) * ih;

  const segs = useMemo(() => segments(s, m.gapThreshold), [s, m.gapThreshold]);
  const paths = useMemo(
    () =>
      segs.map((seg) =>
        decimate(seg, x)
          .map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.bpm).toFixed(1)}`)
          .join(''),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [segs, x, yLo, yHi, ih],
  );
  const { ticks, fmt } = timeTicks(t0, t1, Math.max(3, Math.floor(iw / (narrow ? 70 : 110))));
  const yTicks: number[] = [];
  for (let v = yLo; v <= yHi; v += yStep) yTicks.push(v);

  // carril de estados (solo si los datos traen etiquetas)
  const stateRuns = useMemo(() => {
    if (!m.hasStates) return [];
    const runs: { a: number; b: number; st: string }[] = [];
    for (let i = 0; i < s.length; i++) {
      const st = s[i].state;
      if (!st) continue;
      const last = runs[runs.length - 1];
      const tEnd = s[i + 1] && s[i + 1].t - s[i].t <= m.gapThreshold ? s[i + 1].t : s[i].t + m.medianInterval;
      if (last && last.st === st && Math.abs(last.b - s[i].t) <= m.gapThreshold) last.b = tEnd;
      else runs.push({ a: s[i].t, b: tEnd, st });
    }
    return runs;
  }, [s, m]);

  const nearest = (t: number) => {
    let lo = 0,
      hi = s.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (s[mid].t < t) lo = mid;
      else hi = mid;
    }
    return Math.abs(s[lo].t - t) <= Math.abs(s[hi].t - t) ? lo : hi;
  };

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = svgRef.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const t = t0 + ((px - pad.l) / iw) * (t1 - t0);
    setIdx(nearest(Math.max(t0, Math.min(t1, t))));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const step = e.shiftKey ? 10 : 1;
    const cur = idx ?? s.length - 1;
    const map: Record<string, number> = { ArrowLeft: cur - step, ArrowRight: cur + step, Home: 0, End: s.length - 1 };
    if (e.key in map) {
      e.preventDefault();
      setIdx(Math.max(0, Math.min(s.length - 1, map[e.key])));
    } else if (e.key === 'Escape') setIdx(null);
  };

  const sel = idx != null ? s[idx] : m.last;
  const meanY = y(m.mean);

  return (
    <div className="hr">
      <div className="hr__readout" aria-live="polite">
        <div className="hr__val">
          <span className="hr__bpm tnum">{fmtNum(sel.bpm)}</span>
          <span className="hr__unit">bpm</span>
        </div>
        <dl className="hr__meta">
          <div>
            <dt>{idx == null ? 'última lectura' : 'lectura'}</dt>
            <dd className="tnum">{fmtDateTime(sel.t)}</dd>
          </div>
          {m.hasStates && (
            <div>
              <dt>estado registrado</dt>
              <dd>{sel.state === 'reposo' ? 'reposo' : sel.state === 'alteracion' ? 'alteración' : 'sin etiqueta'}</dd>
            </div>
          )}
          <div>
            <dt>posición</dt>
            <dd className="tnum">
              {fmtNum((idx ?? s.length - 1) + 1)} de {fmtNum(s.length)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="hr__plot" ref={wrapRef}>
        {width > 0 && (
          <svg
            ref={svgRef}
            width={W}
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            className="hr__svg"
            tabIndex={0}
            role="img"
            aria-label={`Frecuencia cardíaca entre ${fmtDateTime(t0)} y ${fmtDateTime(t1)}: ${fmtNum(s.length)} lecturas, mínimo ${m.min}, máximo ${m.max}, media ${fmtNum(m.mean)} pulsaciones por minuto. Usa las flechas para recorrer las lecturas.`}
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setIdx(null)}
            onKeyDown={onKey}
            onBlur={() => setIdx(null)}
          >
            {/* rejilla */}
            {yTicks.map((v) => (
              <g key={v}>
                <line className="hr__grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
                <text className="hr__ylab" x={pad.l - 10} y={y(v)} dy="0.32em" textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            {ticks.map((t) => (
              <g key={t}>
                <line className="hr__tick" x1={x(t)} x2={x(t)} y1={pad.t + ih} y2={pad.t + ih + 5} />
                <text className="hr__xlab" x={x(t)} y={pad.t + ih + lane + 22} textAnchor="middle">
                  {fmt(t)}
                </text>
              </g>
            ))}
            <line className="hr__axis" x1={pad.l} x2={W - pad.r} y1={pad.t + ih} y2={pad.t + ih} />

            {/* media (derivada) */}
            <line className="hr__mean" x1={pad.l} x2={W - pad.r} y1={meanY} y2={meanY} />
            <text className="hr__meanlab" x={W - pad.r} y={meanY - 7} textAnchor="end">
              media {fmtNum(m.mean)}
            </text>

            {/* huecos sin señal */}
            {segs.slice(1).map((seg, i) => {
              const a = segs[i][segs[i].length - 1];
              const b = seg[0];
              const xa = x(a.t),
                xb = x(b.t);
              return (
                <g key={`gap${i}`} className="hr__gap">
                  <rect x={xa} y={pad.t} width={Math.max(0, xb - xa)} height={ih} />
                  <line x1={xa} y1={y(a.bpm)} x2={xb} y2={y(b.bpm)} />
                  {xb - xa > 56 && (
                    <text x={(xa + xb) / 2} y={pad.t + 12} textAnchor="middle">
                      sin señal
                    </text>
                  )}
                </g>
              );
            })}

            {/* serie */}
            {paths.map((d, i) => (
              <path key={i} className="hr__line" d={d} />
            ))}

            {/* carril de estados */}
            {stateRuns.map((r, i) => (
              <rect key={i} className={`hr__state hr__state--${r.st}`} x={x(r.a)} width={Math.max(1, x(r.b) - x(r.a) - 1)} y={pad.t + ih + 6} height={6} />
            ))}

            {/* lectura seleccionada */}
            {idx != null && (
              <g className="hr__cross">
                <line x1={x(sel.t)} x2={x(sel.t)} y1={pad.t} y2={pad.t + ih} />
                <circle cx={x(sel.t)} cy={y(sel.bpm)} r={4.5} />
              </g>
            )}
            {idx == null && <circle className="hr__last" cx={x(m.last.t)} cy={y(m.last.bpm)} r={3.5} />}
            <text className="hr__ytitle" x={pad.l - 10} y={pad.t - 20} textAnchor="end">
              bpm
            </text>
          </svg>
        )}
      </div>

      <div className="hr__foot">
        <p>
          {narrow ? 'Arrastra sobre la gráfica para consultar cada lectura.' : 'Pasa el cursor o usa las flechas del teclado para consultar cada lectura.'} Los tramos punteados son
          intervalos sin señal (más de {GAP_FACTOR} veces el intervalo habitual, {fmtDuration(m.medianInterval * GAP_FACTOR)}): no se interpolan.
        </p>
        {m.hasStates && (
          <p className="hr__legend">
            <span className="sw sw--reposo" aria-hidden="true" /> reposo <span className="sw sw--alteracion" aria-hidden="true" /> alteración
            <span className="hr__legendnote">(según las etiquetas incluidas en los datos)</span>
          </p>
        )}
      </div>

      <details className="hr__table">
        <summary>Ver las lecturas como tabla</summary>
        <div className="hr__tablewrap">
          <table>
            <thead>
              <tr>
                <th scope="col">fecha y hora</th>
                <th scope="col">bpm</th>
                {m.hasStates && <th scope="col">estado</th>}
              </tr>
            </thead>
            <tbody>
              {s.slice(0, 500).map((p) => (
                <tr key={p.t}>
                  <td className="tnum">{fmtDateTime(p.t)}</td>
                  <td className="tnum">{p.bpm}</td>
                  {m.hasStates && <td>{p.state === 'alteracion' ? 'alteración' : p.state ?? ''}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {s.length > 500 && <p className="hr__tablenote">Se muestran las primeras 500 de {fmtNum(s.length)} lecturas.</p>}
        </div>
      </details>
    </div>
  );
}

/* ---------- estado sin datos: la gráfica está, esperando la señal ---- */

const EMPTY_Y = [40, 60, 80, 100, 120, 140, 160];
const EMPTY_X = ['00:00', '04:00', '08:00', '12:00', '16:00', '20:00', '24:00'];

/**
 * Misma gráfica, mismo marco, sin ninguna lectura: ejes, retícula, escala de
 * 40 a 160 bpm y un día de 24 h como marco de tiempo. No se dibuja ninguna
 * pulsación: la línea aparece cuando llegan datos reales.
 */
function EmptyChart() {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const W = Math.max(width, 280);
  const narrow = W < 640;
  const H = narrow ? 280 : 420;
  const pad = { l: narrow ? 34 : 46, r: narrow ? 8 : 16, t: 34, b: 34 };
  const iw = W - pad.l - pad.r,
    ih = H - pad.t - pad.b;
  const y = (b: number) => pad.t + (1 - (b - 40) / 120) * ih;
  const x = (i: number) => pad.l + (i / (EMPTY_X.length - 1)) * iw;
  return (
    <div className="hr hr--empty">
      <div className="hr__readout">
        <div className="hr__val">
          <span className="hr__bpm tnum">--</span>
          <span className="hr__unit">bpm</span>
        </div>
        <dl className="hr__meta">
          <div>
            <dt>última lectura</dt>
            <dd>—</dd>
          </div>
          <div>
            <dt>posición</dt>
            <dd>— de —</dd>
          </div>
        </dl>
      </div>
      <div className="hr__plot" ref={wrapRef}>
        {width > 0 && (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="hr__svg" role="img" aria-label="Gráfica de frecuencia cardíaca sin datos: esperando la señal de la aplicación.">
            {EMPTY_Y.map((v) => (
              <g key={v}>
                <line className="hr__grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
                <text className="hr__ylab" x={pad.l - 10} y={y(v)} dy="0.32em" textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
            {EMPTY_X.map((t, i) => (
              <g key={t}>
                <line className="hr__grid hr__grid--v" x1={x(i)} x2={x(i)} y1={pad.t} y2={pad.t + ih} />
                <line className="hr__tick" x1={x(i)} x2={x(i)} y1={pad.t + ih} y2={pad.t + ih + 5} />
                {(!narrow || i % 2 === 0) && (
                  <text className="hr__xlab" x={x(i)} y={pad.t + ih + 22} textAnchor={i === 0 ? 'start' : i === EMPTY_X.length - 1 ? 'end' : 'middle'}>
                    {t}
                  </text>
                )}
              </g>
            ))}
            <line className="hr__axis" x1={pad.l} x2={W - pad.r} y1={pad.t + ih} y2={pad.t + ih} />
            <line className="hr__axis" x1={pad.l} x2={pad.l} y1={pad.t} y2={pad.t + ih} />
            <text className="hr__ytitle" x={pad.l - 10} y={pad.t - 20} textAnchor="end">
              bpm
            </text>
            <text className="hr__xtitle" x={W - pad.r} y={pad.t - 20} textAnchor="end">
              hora
            </text>
          </svg>
        )}
        <p className="hr__waiting" aria-live="polite">
          <span className="hr__waiting-dot" aria-hidden="true">
            •
          </span>{' '}
          waiting for signal<span className="dots-anim" aria-hidden="true" />
          <Cursor />
        </p>
      </div>
    </div>
  );
}

/* ---------- sección --------------------------------------------------- */

export function HeartRateSection({ ds, setDs }: { ds: HRDataset | null; setDs: (d: HRDataset | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  // T3 · latido: el resplandor del panel escala en dos pulsos mientras se recorre la gráfica
  const panel = useScrollVar<HTMLDivElement>('through', (p, el) => {
    const beat = steps(p, [[0.15, 0.9], [0.3, 1.1], [0.36, 0.96], [0.42, 1.16], [0.55, 0.92], [0.7, 1.08], [0.76, 0.96], [0.82, 1.12], [1, 0.92]]);
    el.style.setProperty('--beat', beat.toFixed(3));
  }, 0.5);
  const [error, setError] = useState<string | null>(null);

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      const parsed = parseFile(f.name, await f.text(), 'archivo');
      if (!parsed.samples.length) throw new Error('El archivo no contiene lecturas válidas con fecha y pulsaciones.');
      setError(null);
      setDs(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section id="datos" className="sec-data" aria-labelledby="datos-h">
      <div ref={panel} className="data-panel">
        <Glow className="data-glow" />
        <header className="data-head">
          <h2 id="datos-h" className="data-title">
            registro<span className="data-title__px">_cardíaco</span>
          </h2>
          <p className="data-lead">Cada punto es una lectura de la aplicación, situada en su momento exacto. Lo que falta se queda como falta.</p>
          <Ticks n={8} className="data-ticks" />
        </header>
        <div className="hr-wrap">
          <SourceBar ds={ds} onLoad={() => fileRef.current?.click()} onClear={() => setDs(null)} />
          <input ref={fileRef} type="file" accept=".csv,.json,.txt,text/csv,application/json" hidden onChange={onFile} />
          {error && (
            <p className="hr__error" role="alert">
              No se ha podido leer el archivo. {error}
            </p>
          )}
          {ds && ds.samples.length ? (
            <Chart ds={ds} />
          ) : (
            <>
              <EmptyChart />
              <div className="hr-empty__text">
                <p>
                  Aún no hay registros cargados. Esta gráfica lee el archivo CSV o JSON que exporta la aplicación: una marca temporal y un valor de
                  pulsaciones por fila.
                </p>
                <div className="hr-empty__actions">
                  <button className="textbtn" onClick={() => fileRef.current?.click()}>
                    Cargar un archivo de registro
                  </button>
                </div>
                <p className="hr-empty__note">El archivo se lee solo en este navegador; no se sube a ningún sitio.</p>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function SourceBar({ ds, onLoad, onClear }: { ds: HRDataset | null; onLoad: () => void; onClear: () => void }) {
  if (!ds) return null;
  const m = metrics(ds);
  return (
    <div className={`srcbar srcbar--${ds.source}`} role="status">
      {ds.source === 'demo' ? (
        <p>
          <strong className="srcbar__flag">datos ficticios</strong> Vista previa generada para comprobar el diseño. No corresponde a ninguna medición.
        </p>
      ) : (
        <p>
          <strong className="srcbar__flag">{ds.source === 'real' ? 'registro de la aplicación' : 'archivo cargado'}</strong> {ds.label}, {fmtNum(m?.n ?? 0)} lecturas
          {ds.discarded ? `, ${fmtNum(ds.discarded)} filas descartadas por no tener fecha o valor válido` : ''}.
        </p>
      )}
      <div className="srcbar__actions">
        <button className="textbtn" onClick={onLoad}>
          Cargar otro archivo
        </button>
        {ds.source === 'archivo' && (
          <button className="textbtn textbtn--quiet" onClick={onClear}>
            Quitar el archivo
          </button>
        )}
      </div>
    </div>
  );
}
