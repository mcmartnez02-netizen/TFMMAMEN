import { createContext, useContext, useEffect, useState } from 'react';

/* =========================================================================
   ESTADOS Y PÁGINAS
   - Tres vistas independientes (no anclas de una página larga): se eligen
     con el hash "#/…", así funciona en cualquier alojamiento estático sin
     configurar el servidor ni recargar la página.
   - Estados visuales de la interfaz, globales a las tres vistas:
       normal     · diseño original: fondos neutros, magenta como acento
       glitching  · el glitch está en marcha (escritura, borrado, error)
       corrupted  · magenta dominante y alteraciones gráficas persistentes
       restoring  · transición dither de TRY AGAIN; en el negro, normal
   El estado se escribe en <html data-ui="…"> y el CSS hace el resto.
   ========================================================================= */

export type UiState = 'normal' | 'glitching' | 'corrupted' | 'restoring';
export type Route = 'principal' | 'concepto' | 'caricia';

export const ROUTES: { id: Route; hash: string; label: string }[] = [
  { id: 'principal', hash: '#/', label: 'Principal' },
  { id: 'concepto', hash: '#/concepto', label: 'Concepto' },
  { id: 'caricia', hash: '#/una-caricia-expandida', label: 'Una caricia expandida' },
];

/** Un hash que no empieza por "#/" es un ancla dentro de la vista actual (p. ej. "#noli"). */
export const isRouteHash = (h: string) => h === '' || h === '#' || h.startsWith('#/');

export function routeFromHash(h: string): Route {
  const r = ROUTES.find((x) => x.hash === h || (x.hash !== '#/' && h.startsWith(x.hash)));
  return r ? r.id : 'principal';
}

export interface UiValue {
  ui: UiState;
  setUi: (s: UiState) => void;
  route: Route;
  /** La introducción (pantalla magenta) ya terminó. */
  introDone: boolean;
  /** El glitch ya ha llegado a su final y no debe repetirse al volver a la vista. */
  glitchDone: boolean;
  setGlitchDone: (v: boolean) => void;
  /** Sube en cada TRY AGAIN: las gráficas de los trackers vuelven a su estado inicial. */
  resetKey: number;
  /** TRY AGAIN: trama dither, vuelta arriba bajo el negro y restauración (Restore.tsx). */
  tryAgain: () => void;
}

export const UiContext = createContext<UiValue>({
  ui: 'normal',
  setUi: () => {},
  route: 'principal',
  introDone: true,
  glitchDone: false,
  setGlitchDone: () => {},
  resetKey: 0,
  tryAgain: () => {},
});

export const useUi = () => useContext(UiContext);

export function useReducedMotion() {
  const [r, setR] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setR(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return r;
}
