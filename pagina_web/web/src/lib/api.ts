import { useEffect, useRef, useState } from 'react';

/* =========================================================================
   API DE LA APLICACIÓN
   - Configuración en variables de entorno (web/.env.local; plantilla en
     web/.env.example). Vite las incrusta al compilar.
   - Sesión: OAuth2 con usuario y contraseña → token JWT (caduca a los 30 min).
     El cliente lo guarda, lo renueva antes de que caduque y, si la API
     responde 401, vuelve a entrar una vez y repite la petición.
   - `usePolling` sirve tanto para pedir una vez (stats de los trackers)
     como para pedir sin parar (la gráfica en vivo: lib/live.ts).
   Referencia de la API: ../../API/doc/api-reference.md
   ========================================================================= */

const env = import.meta.env;

export const apiConfig = {
  /** p. ej. http://127.0.0.1:8000 · sin URL, la web no llama a la API */
  url: (env.VITE_API_URL ?? '').trim().replace(/\/+$/, '') || null,
  user: env.VITE_API_USER ?? '',
  password: env.VITE_API_PASSWORD ?? '',
  /** run fijo; si no se indica, se usa el de id más alto */
  runId: env.VITE_API_RUN_ID ? Number(env.VITE_API_RUN_ID) : null,
  /** cada cuántos ms se vuelven a pedir las stats; vacío = una sola vez */
  statsPollMs: Number(env.VITE_API_STATS_POLL_MS) || null,
};

/* ---------- tipos de la API (api-reference.md) --------------------------- */

export type ApiStateName = 'Estresado' | 'Sensible' | 'Relajado' | 'Latente';
export const API_STATES: ApiStateName[] = ['Estresado', 'Latente', 'Sensible', 'Relajado'];

export interface ApiHeartbeat {
  device_timestamp: string;
  bpm: number;
  state: ApiStateName;
  seq: number;
}

export interface ApiStatsSummary {
  total: number;
  avg_bpm: number;
  min_bpm: number;
  max_bpm: number;
}

export interface ApiStatsStates extends ApiStatsSummary {
  state_stats: (ApiStatsSummary & { state: ApiStateName; percentage: number })[];
}

export interface ApiSession {
  /** sic: así se llama el campo en la API */
  first_hearbeat: ApiHeartbeat;
  last_heartbeat: ApiHeartbeat | null;
  total_heartbeats: number;
  /** segundos */
  duration: number;
}

export interface ApiStatsTime {
  run_id: number;
  avg_duration: number;
  max_duration: number;
  min_duration: number;
  sessions: ApiSession[];
}

export interface ApiHeartbeatBatch {
  run_id: number;
  items: ApiHeartbeat[];
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * device_timestamp → epoch ms. La API lo devuelve en UTC pero sin decirlo
 * (no lleva zona horaria), así que hay que añadirla: si no, el navegador lo
 * leería como hora local.
 */
export const apiTime = (s: string) => new Date(/(?:Z|[+-]\d\d:?\d\d)$/.test(s) ? s : `${s}Z`).getTime();

/* ---------- cliente ------------------------------------------------------ */

/** Caducidad (ms) escrita en el token, o null si no se puede leer. */
function jwtExpiry(token: string): number | null {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(part));
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return null;
  }
}

class ApiClient {
  private token: string | null = null;
  private tokenExp = 0;
  private login: Promise<string> | null = null;

  constructor(private readonly cfg: typeof apiConfig) {}

  get enabled() {
    return this.cfg.url != null;
  }

  private getToken(force: boolean): Promise<string> {
    if (!force && this.token && Date.now() < this.tokenExp - 60_000) return Promise.resolve(this.token);
    // una sola entrada a la vez, aunque varias peticiones la necesiten
    this.login ??= (async () => {
      const body = new URLSearchParams({ username: this.cfg.user, password: this.cfg.password, scope: 'read' });
      const res = await fetch(`${this.cfg.url}/token`, { method: 'POST', body });
      if (!res.ok) throw new ApiError(`La API rechazó el acceso (${res.status}).`, res.status);
      const { access_token } = (await res.json()) as { access_token: string };
      this.token = access_token;
      this.tokenExp = jwtExpiry(access_token) ?? Date.now() + 25 * 60_000;
      return access_token;
    })().finally(() => {
      this.login = null;
    });
    return this.login;
  }

  async get<T>(path: string, signal?: AbortSignal): Promise<T> {
    if (!this.cfg.url) throw new ApiError('No hay URL de la API (VITE_API_URL).', null);
    for (const retry of [false, true]) {
      const token = await this.getToken(retry);
      const res = await fetch(`${this.cfg.url}${path}`, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        signal,
      });
      if (res.status === 401 && !retry) {
        this.token = null; // caducado o revocado: se entra de nuevo una vez
        continue;
      }
      if (!res.ok) throw new ApiError(`La API respondió ${res.status} en ${path}.`, res.status);
      return (await res.json()) as T;
    }
    throw new ApiError('La API no aceptó el token.', 401);
  }

  /** El run configurado o, si no hay, el de id más alto. */
  async runId(signal?: AbortSignal): Promise<number> {
    if (this.cfg.runId) return this.cfg.runId;
    const { runs } = await this.get<{ runs: [number, string][] }>('/runs/list', signal);
    if (!runs.length) throw new ApiError('La API no tiene ningún run.', null);
    return Math.max(...runs.map(([id]) => id));
  }

  statsStates = (runId: number, signal?: AbortSignal) => this.get<ApiStatsStates>(`/stats/summary/states?run_id=${runId}`, signal);
  statsTime = (runId: number, signal?: AbortSignal) => this.get<ApiStatsTime>(`/stats/summary/time?run_id=${runId}`, signal);
  /** Lecturas ordenadas por seq, de 500 en 500 como máximo. */
  heartbeats = (runId: number | 'current', limit = 500, offset = 0, signal?: AbortSignal) =>
    this.get<ApiHeartbeatBatch>(`/runs/heartbeats?run_id=${runId}&limit=${limit}&offset=${offset}`, signal);
  heartbeatCount = (runId: number | 'current', signal?: AbortSignal) => this.get<{ id: number; entries: number }>(`/runs/heartbeats/count?run_id=${runId}`, signal);
  /**
   * Para la gráfica en vivo: lecturas desde `from` (epoch ms) hasta ahora, del
   * run configurado o el más reciente. La fecha va siempre en UTC: la API la
   * compara como texto con las guardadas.
   */
  heartbeatsSince = (from: number, limit = 500, offset = 0, signal?: AbortSignal) =>
    this.get<ApiHeartbeatBatch>(
      `/runs/heartbeats/date?run_id=${this.cfg.runId ?? 'current'}&start_date=${new Date(from).toISOString()}&limit=${limit}&offset=${offset}`,
      signal,
    );
}

export const api = new ApiClient(apiConfig);

/* ---------- sondeo ------------------------------------------------------- */

export type ApiStatus = 'off' | 'loading' | 'ok' | 'error';

/**
 * Ejecuta `load` al montar y, con `everyMs`, otra vez cada `everyMs` desde
 * que termina la anterior (nunca se solapan). Un error no borra el último
 * dato bueno. Al desmontar, cancela la petición en curso.
 */
export function usePolling<T>(load: (signal: AbortSignal) => Promise<T>, everyMs: number | null, enabled = api.enabled) {
  const [data, setData] = useState<T | null>(null);
  const [status, setStatus] = useState<ApiStatus>(enabled ? 'loading' : 'off');
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    if (!enabled) {
      setStatus('off');
      return;
    }
    const ctrl = new AbortController();
    let timer = 0;
    const tick = async () => {
      try {
        const next = await loadRef.current(ctrl.signal);
        if (ctrl.signal.aborted) return;
        setData(next);
        setStatus('ok');
        setError(null);
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setStatus('error');
        setError(e instanceof Error ? e.message : String(e));
        console.error('[wishuwerehere] API:', e);
      }
      if (everyMs && !ctrl.signal.aborted) timer = window.setTimeout(tick, everyMs);
    };
    tick();
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [enabled, everyMs]);

  return { data, status, error };
}
