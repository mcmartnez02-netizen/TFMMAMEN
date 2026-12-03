import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './ui';

/* =========================================================================
   ANIMACIONES DE LAS GRÁFICAS DE STATS
   Ganchos pequeños que reproducen las secuencias del mockup
   (references/graph_mockups/seleccion.html). Las piezas discretas
   (casillas, rayos, marcas) se animan en CSS con retrasos (--d); aquí
   solo lo que necesita JavaScript: contadores, escritura y carruseles.
   Con movimiento reducido, todo se muestra ya en su estado final.
   ========================================================================= */

/**
 * `true` dos fotogramas después de que `play` pase a `true`. Así el
 * elemento se pinta primero en su estado inicial y las transiciones CSS
 * llegan a verse aunque el componente se monte ya en pantalla.
 */
export function useArmed(play: boolean) {
  const reduced = useReducedMotion();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!play) {
      setArmed(false);
      return;
    }
    if (reduced) {
      setArmed(true);
      return;
    }
    let r2 = 0;
    const r1 = requestAnimationFrame(() => {
      r2 = requestAnimationFrame(() => setArmed(true));
    });
    return () => {
      cancelAnimationFrame(r1);
      cancelAnimationFrame(r2);
    };
  }, [play, reduced]);
  return armed;
}

/** De 0 a 1 en `ms`, empezando `delay` ms después de que `run` pase a true. */
export function useTween(run: boolean, ms: number, delay = 0, linear = false) {
  const reduced = useReducedMotion();
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!run || reduced) {
      setK(0);
      return;
    }
    let raf = 0;
    const t0 = performance.now() + delay;
    const step = (now: number) => {
      const x = Math.min(1, Math.max(0, (now - t0) / Math.max(1, ms)));
      setK(linear ? x : 1 - Math.pow(1 - x, 3));
      if (x < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [run, ms, delay, linear, reduced]);
  return run && reduced ? 1 : k;
}

/**
 * El texto escrito letra a letra (`dt` ms por letra) desde `delay`. Se
 * escribe una sola vez: si después cambia (p. ej. la hora actual), el
 * texto nuevo aparece entero, sin volver a escribirse.
 */
export function useTyped(text: string, run: boolean, delay = 0, dt = 70) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  const textRef = useRef(text);
  textRef.current = text;
  useEffect(() => {
    setN(0);
    if (!run || reduced) return;
    let i = 0;
    let timer = 0;
    const step = () => {
      i++;
      if (i >= textRef.current.length) return setN(Infinity);
      setN(i);
      timer = window.setTimeout(step, dt);
    };
    timer = window.setTimeout(step, delay);
    return () => window.clearTimeout(timer);
  }, [run, delay, dt, reduced]);
  return run && reduced ? text : text.slice(0, n);
}

/** Recorre `frames` en bucle cada `ms` mientras `run` (carruseles del modo glitch). */
export function useTicker(frames: string[], ms: number, run: boolean) {
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    setI(0);
    if (!run || reduced) return;
    const id = window.setInterval(() => setI((x) => (x + 1) % frames.length), ms);
    return () => window.clearInterval(id);
  }, [frames.length, ms, run, reduced]);
  return reduced ? frames[frames.length - 1] : frames[i];
}
