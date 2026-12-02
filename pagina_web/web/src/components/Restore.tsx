import { useEffect, useRef, useState } from 'react';
import { useReducedMotion, useUi } from '../lib/ui';
import { DitherCanvas } from './Dither';

/*
  TRY AGAIN · restauración. Cuando la interfaz entra en "restoring", una trama
  dither cubre la pantalla; en el punto en que la cubre por completo, la
  interfaz vuelve a "normal" (sin que se vea el cambio de colores) y la trama
  se retira. No toca los datos: solo el estado visual.
*/
const DURATION = 1350;

export function Restore() {
  const { ui, setUi } = useUi();
  const reduced = useReducedMotion();
  const [p, setP] = useState(0);
  const running = useRef(false);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  useEffect(() => {
    if (ui !== 'restoring' || running.current) return;
    if (reduced) {
      setUi('normal');
      return;
    }
    running.current = true;
    let swapped = false;
    const t0 = performance.now();
    const loop = (now: number) => {
      const k = Math.min(1, (now - t0) / DURATION);
      setP(k);
      if (!swapped && k >= 0.5) {
        swapped = true;
        setUi('normal');
      }
      if (k < 1) raf.current = requestAnimationFrame(loop);
      else {
        running.current = false;
        setP(0);
      }
    };
    raf.current = requestAnimationFrame(loop);
    // sin limpieza aquí: el cambio a "normal" a mitad de la trama no debe detenerla
  }, [ui, reduced, setUi]);

  return (
    <div className={`restore ${p > 0 && p < 1 ? 'is-on' : ''}`} aria-hidden="true">
      <DitherCanvas p={p} cell={8} />
    </div>
  );
}
