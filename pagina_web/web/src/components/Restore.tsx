import { useEffect, useRef, useState } from 'react';
import { lockScroll } from '../lib/hooks';
import { useReducedMotion } from '../lib/ui';
import { DitherCanvas } from './Dither';

/*
  TRY AGAIN · restauración. Solo se reproduce al pulsar TRY AGAIN (`run`
  sube en uno). La trama dither tiene tres partes:

    1 · entrada  (p 0 → 0,5)  la tinta sube y cubre la pantalla
    2 · negro    (p = 0,5)    se mantiene mientras, sin que se vea, la página
                              vuelve arriba, la interfaz pasa a "normal" y las
                              gráficas se reinician (onBlack, en App.tsx)
    3 · salida   (p 0,5 → 1)  la tinta se retira y quien visita ya está arriba

  El scroll queda bloqueado durante toda la secuencia. Con movimiento
  reducido no hay trama: onBlack se ejecuta al momento.
*/
const DELAY = 450; // el cuerpo lleno empieza a avanzar hacia el vacío antes de la trama
const IN = 700;
const HOLD = 750;
const OUT = 700;

export function Restore({ run, onBlack }: { run: number; onBlack: () => void }) {
  const reduced = useReducedMotion();
  const [p, setP] = useState(0);
  const black = useRef(onBlack);
  black.current = onBlack;

  useEffect(() => {
    if (run === 0) return;
    if (reduced) {
      black.current();
      return;
    }
    let unlock = lockScroll();
    let fired = false;
    let raf = 0;
    const t0 = performance.now() + DELAY;
    const loop = (now: number) => {
      const t = now - t0;
      let k: number;
      if (t < 0) k = 0;
      else if (t < IN) k = (0.5 * t) / IN;
      else if (t < IN + HOLD) k = 0.5;
      else k = Math.min(1, 0.5 + (0.5 * (t - IN - HOLD)) / OUT);
      if (t >= IN && !fired) {
        fired = true;
        unlock();
        black.current(); // vuelve arriba al instante, bajo el negro
        unlock = lockScroll();
      }
      setP(k);
      if (k < 1) raf = requestAnimationFrame(loop);
      else {
        unlock();
        setP(0);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      unlock();
    };
  }, [run, reduced]);

  return (
    <div className={`restore ${p > 0 && p < 1 ? 'is-on' : ''}`} aria-hidden="true">
      <DitherCanvas p={p} cell={8} />
    </div>
  );
}
