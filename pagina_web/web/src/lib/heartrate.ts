/* =========================================================================
   DATOS DE FRECUENCIA CARDÍACA
   Lectura de CSV/JSON exportados por la aplicación, datos de demostración
   (siempre marcados como ficticios) y métricas derivadas con reglas explícitas.
   ========================================================================= */

export type HRState = 'reposo' | 'alteracion';

export interface HRSample {
  t: number; // epoch ms
  bpm: number;
  state?: HRState;
  /** true si la aplicación registró máxima proximidad en esa lectura */
  prox?: boolean;
}

export type HRSource = 'real' | 'archivo' | 'demo';

export interface HRDataset {
  samples: HRSample[]; // ordenadas por t
  source: HRSource;
  /** nombre del archivo o descripción */
  label: string;
  /** filas descartadas al leer (sin fecha o sin valor válido) */
  discarded: number;
}

/* ---------- lectura ---------------------------------------------------- */

const TIME_KEYS = ['timestamp', 'datetime', 'date_time', 'time', 'date', 'fecha_hora', 'fecha', 't', 'ts', 'created_at', 'hora'];
const BPM_KEYS = ['bpm', 'heart_rate', 'heartrate', 'hr', 'pulsaciones', 'pulso', 'frecuencia', 'value', 'valor'];
const STATE_KEYS = ['state', 'estado', 'status', 'label', 'etiqueta'];
const PROX_KEYS = ['proximity', 'proximidad', 'presence', 'presencia', 'near', 'cerca'];

function parseProx(v: unknown): boolean | undefined {
  if (v == null || String(v).trim() === '') return undefined;
  const s = String(v).trim().toLowerCase();
  if (/^(1|true|s[ií]|yes|max|m[aá]xima|near|cerca)$/.test(s)) return true;
  if (/^(0|false|no|lejos|far)$/.test(s)) return false;
  return undefined;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/^﻿/, '').replace(/[\s-]+/g, '_');

function parseTime(v: unknown, extraTime?: unknown): number | null {
  if (v == null || v === '') return null;
  if (typeof v === 'number' || /^\d+(\.\d+)?$/.test(String(v).trim())) {
    const n = Number(v);
    if (!isFinite(n)) return null;
    // epoch en segundos o en milisegundos
    return n > 1e12 ? n : n > 1e9 ? n * 1000 : null;
  }
  let s = String(v).trim();
  if (extraTime != null && String(extraTime).trim() !== '') s = `${s} ${String(extraTime).trim()}`;
  // dd/mm/aaaa [hh:mm[:ss]]
  const eu = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/);
  if (eu) {
    const [, d, m, y, hh = '0', mm = '0', ss = '0'] = eu;
    return new Date(+y, +m - 1, +d, +hh, +mm, +ss).getTime();
  }
  const ms = Date.parse(s.includes(' ') && !s.includes('T') ? s.replace(' ', 'T') : s);
  return isNaN(ms) ? null : ms;
}

function parseState(v: unknown): HRState | undefined {
  if (v == null) return undefined;
  const s = String(v).trim().toLowerCase();
  if (/^(reposo|rest|resting|calma|calm)$/.test(s)) return 'reposo';
  if (/^(alteraci[oó]n|alterado|active|activo|elevated|alto|stress|estr[eé]s)$/.test(s)) return 'alteracion';
  return undefined;
}

function pick(keys: string[], cols: string[]): string | undefined {
  for (const k of keys) {
    const hit = cols.find((c) => norm(c) === k);
    if (hit) return hit;
  }
  return undefined;
}

function fromRecords(rows: Record<string, unknown>[], source: HRSource, label: string): HRDataset {
  if (!rows.length) return { samples: [], source, label, discarded: 0 };
  const cols = Object.keys(rows[0]);
  const tk = pick(TIME_KEYS, cols);
  const bk = pick(BPM_KEYS, cols);
  const sk = pick(STATE_KEYS, cols);
  const pk = pick(PROX_KEYS, cols);
  // fecha y hora en columnas separadas
  const dateOnly = cols.find((c) => norm(c) === 'fecha' || norm(c) === 'date');
  const timeOnly = cols.find((c) => norm(c) === 'hora' || norm(c) === 'time');
  const split = dateOnly && timeOnly && dateOnly !== timeOnly;
  if (!tk || !bk) {
    throw new Error(
      `No se han encontrado las columnas necesarias. Se esperaba una columna de tiempo (${TIME_KEYS.slice(0, 4).join(', ')}…) y una de pulsaciones (${BPM_KEYS.slice(0, 4).join(', ')}…). Columnas leídas: ${cols.join(', ')}.`,
    );
  }
  let discarded = 0;
  const samples: HRSample[] = [];
  for (const r of rows) {
    const t = split ? parseTime(r[dateOnly!], r[timeOnly!]) : parseTime(r[tk]);
    const bpm = Number(String(r[bk] ?? '').replace(',', '.'));
    if (t == null || !isFinite(bpm) || bpm <= 0 || bpm > 260) {
      discarded++;
      continue;
    }
    samples.push({ t, bpm, state: sk ? parseState(r[sk]) : undefined, prox: pk ? parseProx(r[pk]) : undefined });
  }
  samples.sort((a, b) => a.t - b.t);
  return { samples, source, label, discarded };
}

export function parseCSV(text: string, source: HRSource, label: string): HRDataset {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length < 2) return { samples: [], source, label, discarded: 0 };
  const head = lines[0];
  const delim = [';', '\t', ','].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const splitRow = (l: string) => l.split(delim).map((c) => c.trim().replace(/^"|"$/g, ''));
  const cols = splitRow(head);
  const rows = lines.slice(1).map((l) => {
    const cells = splitRow(l);
    return Object.fromEntries(cols.map((c, i) => [c, cells[i]]));
  });
  return fromRecords(rows, source, label);
}

export function parseJSON(text: string, source: HRSource, label: string): HRDataset {
  const data = JSON.parse(text);
  const arr = Array.isArray(data) ? data : data.samples ?? data.data ?? data.registros ?? data.records;
  if (!Array.isArray(arr)) throw new Error('El JSON debe ser una lista de lecturas o un objeto con una lista en "samples" o "data".');
  return fromRecords(arr, source, label);
}

export function parseFile(name: string, text: string, source: HRSource): HRDataset {
  return /\.json$/i.test(name) ? parseJSON(text, source, name) : parseCSV(text, source, name);
}

/* ---------- datos reales empaquetados ------------------------------------
   Coloca el CSV o JSON exportado por la aplicación en src/data/registros/.
   Se carga automáticamente al compilar. Si hay varios, se usa el primero
   por orden alfabético.                                                    */

const bundled = import.meta.glob('../data/registros/*.{csv,json}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export function loadBundledDataset(): HRDataset | null {
  const keys = Object.keys(bundled).sort();
  if (!keys.length) return null;
  const name = keys[0].split('/').pop()!;
  try {
    const ds = parseFile(name, bundled[keys[0]], 'real');
    return ds.samples.length ? ds : null;
  } catch (e) {
    console.error('[wishuwerehere] no se pudo leer', name, e);
    return null;
  }
}

/* ---------- datos de demostración (FICTICIOS) --------------------------- */

export function demoDataset(): HRDataset {
  // Noche ficticia, 22:00 → 07:30, una lectura por minuto, con un hueco sin señal.
  // Fecha deliberadamente irreal (año 2000) para que no se confunda con un registro.
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const start = new Date(2000, 0, 1, 22, 0, 0).getTime();
  const samples: HRSample[] = [];
  let v = 74;
  for (let i = 0; i <= 570; i++) {
    if (i > 248 && i < 301) continue; // hueco: sin señal
    const hour = i / 60;
    const base = 74 - 14 * Math.sin(Math.min(1, hour / 4) * Math.PI * 0.5) + (hour > 8 ? (hour - 8) * 8 : 0);
    const bump = i > 140 && i < 172 ? 16 * Math.sin(((i - 140) / 32) * Math.PI) : 0;
    v += (base + bump - v) * 0.2 + (rnd() - 0.5) * 3.2;
    const bpm = Math.round(v);
    samples.push({ t: start + i * 60_000, bpm, state: bump > 5 ? 'alteracion' : hour > 1 && hour < 8 ? 'reposo' : undefined, prox: i > 140 && i < 196 });
  }
  return { samples, source: 'demo', label: 'vista previa ficticia', discarded: 0 };
}

/* ---------- métricas derivadas (categoría B) ---------------------------- */

export interface HRMetrics {
  n: number;
  first: HRSample;
  last: HRSample;
  mean: number;
  min: number;
  max: number;
  medianInterval: number; // ms
  gapThreshold: number; // ms
  /** tiempo con señal / tiempo total, 0–1 */
  coverage: number;
  recordedMs: number;
  spanMs: number;
  /** proporción de lecturas etiquetadas como reposo; null si no hay etiquetas */
  restShare: number | null;
  hasStates: boolean;
  /** estado con más lecturas etiquetadas y su proporción sobre las etiquetadas */
  predominant: { state: HRState; share: number } | null;
  /** tiempo acumulado en máxima proximidad; null si los datos no la registran */
  proxMs: number | null;
}

/** Regla de hueco: intervalo mayor que 5 veces el intervalo mediano entre lecturas. */
export const GAP_FACTOR = 5;

export function metrics(ds: HRDataset | null): HRMetrics | null {
  if (!ds || !ds.samples.length) return null;
  const s = ds.samples;
  const n = s.length;
  let sum = 0,
    min = Infinity,
    max = -Infinity;
  for (const x of s) {
    sum += x.bpm;
    if (x.bpm < min) min = x.bpm;
    if (x.bpm > max) max = x.bpm;
  }
  const dts: number[] = [];
  for (let i = 1; i < n; i++) dts.push(s[i].t - s[i - 1].t);
  const sorted = [...dts].sort((a, b) => a - b);
  const medianInterval = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const gapThreshold = medianInterval * GAP_FACTOR;
  const recordedMs = dts.reduce((acc, d) => acc + (d <= gapThreshold ? d : 0), 0);
  const spanMs = s[n - 1].t - s[0].t;
  const labelled = s.filter((x) => x.state);
  const hasStates = labelled.length > 0;
  let predominant: HRMetrics['predominant'] = null;
  if (hasStates) {
    const rest = labelled.filter((x) => x.state === 'reposo').length;
    const alt = labelled.length - rest;
    predominant = rest >= alt ? { state: 'reposo', share: rest / labelled.length } : { state: 'alteracion', share: alt / labelled.length };
  }
  const hasProx = s.some((x) => x.prox !== undefined);
  let proxMs: number | null = null;
  if (hasProx) {
    proxMs = 0;
    for (let i = 1; i < n; i++) {
      const d = s[i].t - s[i - 1].t;
      if (d <= gapThreshold && s[i - 1].prox && s[i].prox) proxMs += d;
    }
  }
  return {
    predominant,
    proxMs,
    n,
    first: s[0],
    last: s[n - 1],
    mean: sum / n,
    min,
    max,
    medianInterval,
    gapThreshold,
    coverage: spanMs > 0 ? recordedMs / spanMs : 0,
    recordedMs,
    spanMs,
    restShare: hasStates ? s.filter((x) => x.state === 'reposo').length / n : null,
    hasStates,
  };
}

/* ---------- formato ------------------------------------------------------ */

export const fmtNum = (n: number, d = 0) => n.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d });

export function fmtDuration(ms: number): string {
  const totalMin = Math.round(ms / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d) return `${d} d ${h} h`;
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
  return `${m} min`;
}

const dtf = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const fmtDateTime = (t: number) => dtf.format(t).replace(',', '');

/* ---------- tramos para los anillos (categoría B) -----------------------
   El registro se divide en N tramos de igual duración.
   - cobertura: un tramo tiene señal si lo atraviesa algún intervalo entre
     lecturas consecutivas que no sea un hueco.
   - estado: etiqueta mayoritaria de las lecturas del tramo; si el tramo
     tiene señal pero ninguna lectura etiquetada, queda "sin etiqueta".      */

export type SliceState = 'on' | 'off' | 'rest' | 'alt' | 'plain';

export function timeSlices(ds: HRDataset | null, m: HRMetrics | null, n: number): { coverage: SliceState[]; states: SliceState[] | null } | null {
  if (!ds || !m || m.spanMs <= 0) return null;
  const s = ds.samples;
  const t0 = m.first.t;
  const w = m.spanMs / n;
  const idx = (t: number) => Math.min(n - 1, Math.max(0, Math.floor((t - t0) / w)));
  const cov = new Array<boolean>(n).fill(false);
  for (let i = 1; i < s.length; i++) {
    if (s[i].t - s[i - 1].t > m.gapThreshold) continue;
    const a = idx(s[i - 1].t),
      b = idx(s[i].t - 1e-6);
    for (let k = a; k <= b; k++) cov[k] = true;
  }
  const coverage: SliceState[] = cov.map((c) => (c ? 'on' : 'off'));
  if (!m.hasStates) return { coverage, states: null };
  const counts = Array.from({ length: n }, () => ({ rest: 0, alt: 0, none: 0 }));
  for (const p of s) {
    const c = counts[idx(p.t)];
    if (p.state === 'reposo') c.rest++;
    else if (p.state === 'alteracion') c.alt++;
    else c.none++;
  }
  const states: SliceState[] = counts.map((c, k) => {
    if (!cov[k]) return 'off';
    const max = Math.max(c.rest, c.alt, c.none);
    if (max === 0) return 'plain';
    if (c.alt === max) return 'alt';
    if (c.rest === max) return 'rest';
    return 'plain';
  });
  return { coverage, states };
}
