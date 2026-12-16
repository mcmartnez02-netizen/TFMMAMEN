/* =========================================================================
   DATOS DE FRECUENCIA CARDÍACA
   Regla de los huecos y formato de números y duraciones. Los latidos de la
   gráfica principal están en lib/live.ts; las stats, en lib/stats.ts.
   ========================================================================= */

/** Regla de hueco: intervalo mayor que 5 veces el intervalo mediano entre lecturas. */
export const GAP_FACTOR = 5;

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
