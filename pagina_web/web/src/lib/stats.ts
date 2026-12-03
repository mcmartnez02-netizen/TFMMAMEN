import { api, apiConfig, usePolling, type ApiStateName, type ApiStatsStates, type ApiStatsTime } from './api';

/* =========================================================================
   STATS DE LOS TRACKERS
   Lo que necesitan las seis gráficas, calculado a partir de
   /stats/summary/states y /stats/summary/time del run activo.
   Reglas (categoría B: derivado con una regla explícita):
   - pulso medio: avg_bpm del run.
   - Relajado: porcentaje de latidos en estado Relajado; el tiempo es ese
     porcentaje aplicado a la suma de las duraciones de las sesiones.
   - estado predominante: el estado con más latidos.
   - última sesión: la que empieza más tarde (inicio, fin y duración).
   ========================================================================= */

export interface Session {
  start: number; // epoch ms
  end: number;
  durationMs: number;
}

export interface TrackerStats {
  runId: number;
  /** null si el run no tiene latidos */
  avgBpm: number | null;
  relajado: { share: number; ms: number } | null;
  predominant: ApiStateName | null;
  sessions: Session[]; // ordenadas por inicio
  lastSession: Session | null;
  /** del inicio de la primera sesión al final de la última */
  span: { start: number; end: number } | null;
}

/** device_timestamp no lleva zona horaria: se lee como hora local del dispositivo. */
const ts = (s: string) => new Date(s).getTime();

export function toTrackerStats(runId: number, st: ApiStatsStates, tm: ApiStatsTime): TrackerStats {
  const sessions: Session[] = tm.sessions
    .map((s) => {
      const start = ts(s.first_hearbeat.device_timestamp);
      const end = s.last_heartbeat ? ts(s.last_heartbeat.device_timestamp) : start;
      return { start, end, durationMs: s.duration * 1000 };
    })
    .filter((s) => isFinite(s.start) && isFinite(s.end))
    .sort((a, b) => a.start - b.start);

  const has = st.total > 0;
  const rel = st.state_stats.find((s) => s.state === 'Relajado');
  const top = [...st.state_stats].sort((a, b) => b.total - a.total)[0];
  const recordedMs = sessions.reduce((a, s) => a + s.durationMs, 0);

  return {
    runId,
    avgBpm: has ? st.avg_bpm : null,
    relajado: has && rel ? { share: rel.percentage / 100, ms: (rel.percentage / 100) * recordedMs } : null,
    predominant: has && top && top.total > 0 ? top.state : null,
    sessions,
    lastSession: sessions.length ? sessions[sessions.length - 1] : null,
    span: sessions.length ? { start: sessions[0].start, end: Math.max(...sessions.map((s) => s.end)) } : null,
  };
}

export async function loadTrackerStats(signal?: AbortSignal): Promise<TrackerStats> {
  const runId = await api.runId(signal);
  const [st, tm] = await Promise.all([api.statsStates(runId, signal), api.statsTime(runId, signal)]);
  return toTrackerStats(runId, st, tm);
}

/** Stats del run activo: se piden al entrar y, si VITE_API_STATS_POLL_MS, cada cierto tiempo. */
export const useTrackerStats = () => usePolling(loadTrackerStats, apiConfig.statsPollMs);
