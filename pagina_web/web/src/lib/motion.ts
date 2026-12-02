import { useEffect, useRef } from 'react';

/* =========================================================================
   MOTOR DE TRANSICIONES
   Reproduce la lógica de Readymag: cada animación es una lista de pasos
   (move · opacity · rotate · scale) que avanza con el scroll, el cursor,
   el clic o la carga. Aquí el progreso del scroll se escribe como variable
   CSS (--p, de 0 a 1) en el elemento, y los pasos se calculan en CSS o con
   `steps()`. Nada de filtros, recortes ni dibujos de trazo: solo lo que
   Readymag puede animar de forma nativa.
   ========================================================================= */

export type ScrollMode =
  /** el elemento recorre el viewport: 0 cuando su parte superior entra por abajo, 1 cuando su parte inferior sale por arriba */
  | 'through'
  /** sección alta con escena fija: 0 al fijarse, 1 al soltarse */
  | 'pinned';

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Escribe --p en el elemento y llama a `onP` en cada fotograma de scroll.
 * Con movimiento reducido, fija --p en `rest` y no escucha el scroll.
 */
export function useScrollVar<T extends HTMLElement>(mode: ScrollMode = 'through', onP?: (p: number, el: T) => void, rest = 1) {
  const ref = useRef<T>(null);
  const cb = useRef(onP);
  cb.current = onP;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced()) {
      el.style.setProperty('--p', String(rest));
      cb.current?.(rest, el);
      return;
    }
    let raf = 0;
    const update = () => {
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = mode === 'pinned' ? -r.top / Math.max(1, r.height - vh) : (vh - r.top) / (vh + r.height);
      const c = Math.max(0, Math.min(1, p));
      el.style.setProperty('--p', c.toFixed(4));
      cb.current?.(c, el);
    };
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [mode, rest]);
  return ref;
}

/** Interpolación por pasos, como la lista de pasos de Readymag: [[p, valor], …]. */
export function steps(p: number, keys: [number, number][]) {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [p1, v1] = keys[i];
    const [p0, v0] = keys[i - 1];
    if (p <= p1) {
      const t = (p - p0) / Math.max(1e-6, p1 - p0);
      const e = t * t * (3 - 2 * t); // ease in-out
      return v0 + (v1 - v0) * e;
    }
  }
  return keys[keys.length - 1][1];
}
