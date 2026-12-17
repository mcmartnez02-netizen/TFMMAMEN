import { api, apiTime } from './api';
import { GAP_FACTOR } from './heartrate';

/* =========================================================================
   GRÁFICA PRINCIPAL EN VIVO · datos
   Latidos del run activo dentro de una ventana de tiempo fija. Primero se
   pide la ventana entera; después, cada POLL_MS, solo lo último.
   Referencia visual: references/graph_mockups/46-pulso-en-vivo.html
   ========================================================================= */

/** Escala de tiempo de la gráfica (elegida con el mockup 46). */
export const WINDOW_MS = 2 * 60_000; // El primer númer son los min
/** Cada cuánto se piden latidos nuevos. */
export const POLL_MS = 1500;
/**
 * El borde derecho es "ahora − 5 s". La aplicación sube los latidos de 3 en 3
 * y la web los pide cada 1,5 s: sin este margen la línea avanzaría a saltos.
 */
export const DELAY_MS = 5000;
/** Un hueco dura, como mínimo, esto (además de GAP_FACTOR × el intervalo mediano). */
const GAP_MIN_MS = 3000;
/** Se vuelve a pedir un poco de lo ya recibido, por si un envío llegó tarde. */
const OVERLAP_MS = 30_000;
/** Lo que se guarda a la izquierda de la ventana, para que la línea llegue al borde. */
const MARGIN_MS = 10_000;
const PAGE = 500;

export interface Beat {
  seq: number;
  t: number; // epoch ms
  bpm: number;
}

/** Primer índice con t >= valor (la lista está ordenada por t). */
export function firstFrom(beats: Beat[], t: number) {
  let a = 0,
    b = beats.length;
  while (a < b) {
    const m = (a + b) >> 1;
    if (beats[m].t < t) a = m + 1;
    else b = m;
  }
  return a;
}

/** Latidos recibidos. Vive fuera del estado de React: la gráfica lo lee en cada fotograma. */
export class LiveBuffer {
  beats: Beat[] = [];
  /** sube cuando cambian los latidos: la gráfica sabe que debe rehacer la línea */
  version = 0;
  private runId: number | null = null;

  /** Pide lo que falta y lo añade. Se llama al entrar y en cada sondeo (usePolling). */
  async load(signal: AbortSignal): Promise<void> {
    const oldest = Date.now() - DELAY_MS - WINDOW_MS - MARGIN_MS;
    const last = this.beats[this.beats.length - 1];
    const from = last ? Math.max(oldest, Math.min(last.t, Date.now()) - OVERLAP_MS) : oldest;
    let got = await this.fetchFrom(from, signal);
    if (got.runId !== this.runId && from > oldest) got = await this.fetchFrom(oldest, signal); // run nuevo: la ventana entera
    if (got.runId !== this.runId) {
      this.runId = got.runId;
      this.beats = [];
      this.version++;
    }

    const known = new Set(this.beats.map((b) => b.seq));
    const fresh = got.beats.filter((b) => !known.has(b.seq));
    const kept = this.beats.filter((b) => b.t >= oldest);
    if (!fresh.length && kept.length === this.beats.length) return;
    this.beats = [...kept, ...fresh].sort((a, b) => a.t - b.t);
    this.version++;
  }

  private async fetchFrom(from: number, signal: AbortSignal) {
    const beats: Beat[] = [];
    for (let offset = 0; ; offset += PAGE) {
      const { run_id, items } = await api.heartbeatsSince(from, PAGE, offset, signal);
      for (const h of items) {
        const t = apiTime(h.device_timestamp);
        if (isFinite(t)) beats.push({ seq: h.seq, t, bpm: h.bpm });
      }
      if (items.length < PAGE) return { runId: run_id, beats };
    }
  }
}

/**
 * Trazado de la ventana que termina en `end`, con la x en píxeles desde `end`
 * (hacia la izquierda, negativa). La línea se corta en los huecos: nunca se
 * une lo que no se midió.
 */
export function trace(beats: Beat[], end: number, pxPerMs: number, y: (bpm: number) => number) {
  // un latido de más por la izquierda, para que la línea llegue al borde
  const s = beats.slice(Math.max(0, firstFrom(beats, end - WINDOW_MS) - 1));
  const dts = s.slice(1).map((b, i) => b.t - s[i].t);
  dts.sort((a, b) => a - b);
  const gapMs = Math.max(GAP_MIN_MS, (dts[dts.length >> 1] ?? 0) * GAP_FACTOR);
  let d = '';
  s.forEach((b, i) => {
    const starts = i === 0 || b.t - s[i - 1].t > gapMs;
    const alone = starts && (i === s.length - 1 || s[i + 1].t - b.t > gapMs);
    d += `${starts ? 'M' : 'L'}${((b.t - end) * pxPerMs).toFixed(1)} ${y(b.bpm).toFixed(1)}${alone ? 'h0.1' : ''}`;
  });
  return { d, gapMs };
}

export interface Reading {
  /** pulso en el borde derecho; null si ahora mismo no hay señal */
  bpm: number | null;
  /** hora del último latido en pantalla */
  last: number | null;
  /** media de los latidos en pantalla: en los huecos no hay latidos, así que no cuentan */
  mean: number | null;
}

export const NO_READING: Reading = { bpm: null, last: null, mean: null };

/** Lo que se lee en la ventana que termina en `end`. */
export function read(beats: Beat[], end: number, gapMs: number): Reading {
  const a = firstFrom(beats, end - WINDOW_MS);
  const b = firstFrom(beats, end + 1);
  if (a >= b) return NO_READING;
  let sum = 0;
  for (let i = a; i < b; i++) sum += beats[i].bpm;
  const last = beats[b - 1];
  return { bpm: end - last.t <= gapMs ? last.bpm : null, last: last.t, mean: sum / (b - a) };
}
