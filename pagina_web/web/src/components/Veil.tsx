import { useState } from 'react';
import { useScrollVar } from '../lib/motion';
import { DitherCanvas } from './Dither';

/**
 * Transición hacia TRY AGAIN: en lugar del disco y el haz que giraban, la
 * imagen se descompone en una trama dither de píxeles y se reconstruye como
 * la superficie del cierre. Escena fija durante dos pantallas de scroll.
 */
export function Veil() {
  const [p, setP] = useState(0);
  const ref = useScrollVar<HTMLElement>('pinned', (v) => setP(v), 1);
  return (
    <section ref={ref} className="veil veil--dither" aria-hidden="true">
      <div className="veil__stage">
        <DitherCanvas p={p} />
      </div>
    </section>
  );
}
