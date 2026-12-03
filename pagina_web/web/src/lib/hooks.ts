import { useEffect, useRef, useState } from 'react';

const NOT_SEEN = Symbol('not-seen');

/**
 * Marca un elemento como visible la primera vez que entra en pantalla.
 * Si `reset` cambia (TRY AGAIN), vuelve a "no visto" en ese mismo render y
 * espera a que el elemento entre de nuevo.
 */
export function useInView<T extends Element>(threshold = 0.2, reset: unknown = 0) {
  const ref = useRef<T>(null);
  const [seenFor, setSeenFor] = useState<unknown>(NOT_SEEN);
  const seen = seenFor === reset;
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (!('IntersectionObserver' in window)) {
      setSeenFor(reset);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeenFor(reset);
          io.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -8% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [seen, threshold, reset]);
  return [ref, seen] as const;
}

let locks = 0;
const SCROLL_KEYS = new Set([' ', 'Spacebar', 'PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End']);

/**
 * Bloquea el scroll en la posición actual (rueda, táctil, teclado y barra)
 * sin tocar el overflow, para que la página no salte por la barra de scroll.
 * Devuelve la función que lo libera. El código puede seguir desplazando la
 * página: libera, desplaza y vuelve a bloquear.
 */
export function lockScroll() {
  const y = window.scrollY;
  const stop = (e: Event) => e.preventDefault();
  const key = (e: KeyboardEvent) => {
    const t = e.target as Element | null;
    if (SCROLL_KEYS.has(e.key) && !t?.closest?.('input, textarea, select, button, a, [contenteditable]')) e.preventDefault();
  };
  const pin = () => {
    if (Math.abs(window.scrollY - y) > 0.5) window.scrollTo({ top: y, behavior: 'instant' });
  };
  const opts = { passive: false } as const;
  window.addEventListener('wheel', stop, opts);
  window.addEventListener('touchmove', stop, opts);
  window.addEventListener('keydown', key);
  window.addEventListener('scroll', pin);
  if (locks++ === 0) document.documentElement.classList.add('is-locked');
  let done = false;
  return () => {
    if (done) return;
    done = true;
    window.removeEventListener('wheel', stop);
    window.removeEventListener('touchmove', stop);
    window.removeEventListener('keydown', key);
    window.removeEventListener('scroll', pin);
    if (--locks === 0) document.documentElement.classList.remove('is-locked');
  };
}

/**
 * Tiempo de presencia de quien visita la página: segundos con la pestaña
 * visible. Es un dato realmente medido (por el navegador), no simbólico.
 */
export function usePresence() {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') setSecs((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
  return secs;
}

export const fmtClock = (s: number) =>
  [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, '0')).join(':');

export function useElementWidth<T extends Element>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}
