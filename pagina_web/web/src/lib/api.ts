import { useEffect, useState } from 'react';
import { api } from '../content/site';
import { parseJSON, type HRDataset } from './heartrate';

/* =========================================================================
   INTEGRACIÓN CON LA API (preparada, sin conectar)
   No se ha inventado ningún endpoint, campo ni estructura. Mientras no haya
   documentación, la respuesta se pasa al mismo lector que usan los archivos
   exportados por la app (una lista de lecturas, o un objeto con la lista en
   "samples", "data", "registros" o "records"). Cuando llegue la
   documentación real, solo hay que adaptar `adaptApiPayload`.
   ========================================================================= */

export type ApiStatus = 'off' | 'loading' | 'ok' | 'error';

/** Punto único de adaptación a la API real. */
export function adaptApiPayload(text: string): HRDataset {
  return parseJSON(text, 'real', 'API de la aplicación');
}

export function useApiDataset() {
  const [ds, setDs] = useState<HRDataset | null>(null);
  const [status, setStatus] = useState<ApiStatus>(api.url ? 'loading' : 'off');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const url = api.url;
    if (!url) return;
    let alive = true;
    let timer = 0;
    const load = async () => {
      try {
        const res = await fetch(url, { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`La API respondió ${res.status}.`);
        const next = adaptApiPayload(await res.text());
        if (!alive) return;
        setDs(next.samples.length ? next : null);
        setStatus('ok');
        setError(null);
      } catch (e) {
        if (!alive) return;
        setStatus('error');
        setError(e instanceof Error ? e.message : String(e));
      }
      if (alive && api.pollMs) timer = window.setTimeout(load, api.pollMs);
    };
    load();
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, []);

  return { ds, status, error };
}
