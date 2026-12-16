import { useEffect, useRef, useState } from 'react';
import { LogoAnimated } from './visuals';
import { useReducedMotion } from '../lib/ui';

/*
  Introducción (una sola vez, al abrir la web; cambiar de página no la repite):
  pantalla magenta → logo animado (dither, acercamiento, latido) → fundido
  que revela el hero. Sin barra de progreso ni porcentajes. Un clic o una
  tecla la saltan. Con movimiento reducido, el logo aparece quieto y la
  pantalla se retira enseguida.
*/
const T_LEAVE = 3300; // empieza el fundido, justo después del segundo pulso
const T_DONE = 4360; // el fundido termina

export function Loader({ onLeave, onDone }: { onLeave: () => void; onDone: () => void }) {
  const reduced = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const [running, setRunning] = useState(false);
  const done = useRef(false);
  const el = useRef<HTMLDivElement>(null);
  const cbs = useRef({ onLeave, onDone });
  cbs.current = { onLeave, onDone };

  /* La animación solo arranca cuando la página está de verdad a la vista:
     pestaña visible, la web dentro de la pantalla (también si va incrustada)
     y tipografías cargadas. Así, al abrir la página por primera vez, la intro
     no se consume en segundo plano antes de que se vea. */
  useEffect(() => {
    let visible = false;
    let fonts = false;
    let raf = 0;
    let started = false;
    const tryStart = () => {
      if (started || !visible || !fonts || document.visibilityState !== 'visible') return;
      started = true;
      raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => setRunning(true))));
    };
    const io = new IntersectionObserver((es) => {
      visible = es.some((e) => e.isIntersecting);
      tryStart();
    });
    if (el.current) io.observe(el.current);
    const onVis = () => tryStart();
    document.addEventListener('visibilitychange', onVis);
    const fontCap = window.setTimeout(() => ((fonts = true), tryStart()), 1500);
    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      fonts = true;
      tryStart();
    });
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(fontCap);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const leaveAt = reduced ? 700 : T_LEAVE;
    let tDone = 0;
    const leave = () => {
      if (done.current) return;
      done.current = true;
      setLeaving(true);
      cbs.current.onLeave();
      tDone = window.setTimeout(() => cbs.current.onDone(), reduced ? 60 : T_DONE - T_LEAVE);
    };
    const tLeave = window.setTimeout(leave, leaveAt);
    /* saltar con clic o tecla, pero no con el primer clic que da foco a la página */
    const t0 = performance.now();
    const skip = () => {
      if (performance.now() - t0 > 1200) leave();
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      window.clearTimeout(tLeave);
      window.clearTimeout(tDone);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [running, reduced]);

  return (
    <div
      ref={el}
      className={`loader ${running ? '' : 'is-waiting'} ${leaving ? 'is-leaving' : ''}`}
      role="status"
      aria-label="Cargando wishuwerehere.exe"
    >
      <div className="loader__logo">
        <LogoAnimated />
      </div>
    </div>
  );
}
