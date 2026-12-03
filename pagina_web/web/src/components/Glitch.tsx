import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { images } from '../content/site';
import { lockScroll } from '../lib/hooks';
import { useReducedMotion, useUi } from '../lib/ui';
import { Plate, Status } from './visuals';

/* =========================================================================
   GLITCH · LA WEB INTENTA REPARARSE
   Al llegar con el scroll, la sección se ajusta a la pantalla y el scroll
   queda bloqueado hasta el final. Secuencia en el tiempo, sobre la imagen a
   pantalla completa:

   A · se escribe el mensaje 01, pausa de lectura y se borra (backspace)
   B · se escribe el mensaje 02 con atascos, pausa y se borra
   C · glitch fuerte: la imagen se fragmenta
   D · "Unable to restore contact." solo, centrado; la señal falla
   E · fundido a magenta: la interfaz pasa al estado corrompido
   después · el mensaje se queda un momento y se apaga; la página salta, sin
   que se vea (magenta sobre magenta), al cierre, donde aparecen TRY AGAIN y
   todo lo que lo rodea (End en Archive.tsx). Ahí se libera el scroll.

   El scroll no empuja ni salta la secuencia: solo el reloj la hace avanzar.
   ========================================================================= */

const PHRASE = 'All the space between our bodies';
const GLYPHS = '#%@*+=-:./\\|_<>[]{}01';
const SLICES = 9;

const M1 = '> restore_presence(): the signal still remembers you.';
const M2 = '> reconnect_touch(): I can find your pulse, not your skin.';
const FINAL = 'Unable to restore contact.';

const rnd = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ---------- escritura y borrado carácter a carácter -------------------- */

interface Typing {
  /** momento (ms) en que aparece cada carácter */
  at: number[];
  /** letras que primero salen mal y se corrigen: índice → { glifo, ms } */
  wrong: Record<number, { g: string; ms: number }>;
  end: number;
}

function typing(text: string, start: number, base: number, pauses: [string, number][], wrong: [string, string][] = []): Typing {
  const at: number[] = [];
  const pauseAt: Record<number, number> = {};
  for (const [after, ms] of pauses) {
    const i = text.indexOf(after);
    if (i >= 0) pauseAt[i + after.length - 1] = ms;
  }
  const wrongAt: Typing['wrong'] = {};
  for (const [word, g] of wrong) {
    const i = text.indexOf(word);
    if (i >= 0) wrongAt[i] = { g, ms: 150 };
  }
  let t = start;
  for (let i = 0; i < text.length; i++) {
    t += base * (0.7 + rnd(i, text.length) * 0.65);
    at.push(Math.round(t));
    if (wrongAt[i]) t += wrongAt[i].ms;
    if (pauseAt[i]) t += pauseAt[i];
  }
  return { at, wrong: wrongAt, end: t };
}

/** Borrado (backspace): momento en que desaparece cada carácter, del último al primero. */
function erasing(n: number, start: number, base: number) {
  const at: number[] = [];
  let t = start;
  for (let k = 0; k < n; k++) {
    // arranca más despacio y acelera, como una tecla mantenida
    const accel = k < 3 ? 2.2 - k * 0.4 : 1;
    t += base * accel * (0.75 + rnd(k, n + 3) * 0.5);
    at.push(Math.round(t));
  }
  return { at, end: t };
}

const count = (at: number[], t: number) => {
  let n = 0;
  while (n < at.length && at[n] <= t) n++;
  return n;
};

const T1 = typing(M1, 650, 40, [
  ['>', 180],
  ['restore_presence()', 340],
  [':', 120],
]);
const E1 = erasing(M1.length, T1.end + 1700, 16.5);
const B_START = E1.end + 360;
const T2 = typing(
  M2,
  B_START,
  45,
  [
    ['>', 200],
    ['_touch()', 420],
    ['pulse,', 520],
  ],
  [
    ['find', '#'],
    ['skin', '%'],
  ],
);
const E2 = erasing(M2.length, T2.end + 1800, 16.5);
const C_START = E2.end + 290;
const D_START = C_START + 1900;
const TF = typing(FINAL, D_START + 280, 38, [['restore', 130]]);
const E_START = D_START + 2800;
const END = E_START + 1700;
/** el mensaje final empieza a apagarse */
const LEAVE = END + 1000;
/** salto al cierre y fin del bloqueo */
const JUMP = LEAVE + 600;

/** Inversiones breves durante la fase C: tres, nunca más de tres por segundo. */
const INVERT: [number, number][] = [
  [C_START + 320, C_START + 400],
  [C_START + 1000, C_START + 1070],
  [C_START + 1560, C_START + 1620],
];

type Phase = 'A' | 'B' | 'C' | 'D' | 'E' | 'done';
const phaseAt = (t: number): Phase => (t < B_START ? 'A' : t < C_START ? 'B' : t < D_START ? 'C' : t < E_START ? 'D' : t < END ? 'E' : 'done');

const ease = (x: number) => x * x * (3 - 2 * x);
function intensity(t: number) {
  if (t < B_START) return 0.12 * ease(Math.min(1, t / B_START));
  if (t < C_START) return 0.12 + 0.18 * ease((t - B_START) / (C_START - B_START));
  if (t < C_START + 700) return 0.3 + 0.7 * ease((t - C_START) / 700);
  return 1;
}

/**
 * El mensaje que está en pantalla en el instante t: se escribe, se lee y se
 * borra con backspace. Ocupa siempre el mismo espacio, centrado.
 */
function Message({ t, tick }: { t: number; tick: number }) {
  const m1 = t < B_START;
  const text = m1 ? M1 : M2;
  const tp = m1 ? T1 : T2;
  const er = m1 ? E1 : E2;
  const n = Math.max(0, count(tp.at, t) - count(er.at, t));
  const typingNow = t >= tp.at[0] && t < tp.end + 60;
  const erasingNow = t >= er.at[0] - 40 && t < er.end + 60;
  const visible = t >= tp.at[0] - 500 && t < er.end + 200;
  if (!visible) return null;
  const k = m1 ? 0 : 0.03; // en el segundo intento algunas letras tiemblan
  const chars: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    let ch = text[i];
    const w = tp.wrong[i];
    if (w && t < tp.at[i] + w.ms) ch = w.g; // la letra sale mal y se corrige
    if (i === 0) {
      chars.push(
        <span key={i} className="gl__prompt">
          {ch}
        </span>,
      );
    } else if (k && ch !== ' ' && rnd(i, tick) < k) {
      chars.push(
        <span key={i} className={rnd(i + 31, tick) < 0.5 ? 'gl__ch gl__ch--shift' : 'gl__ch gl__ch--dup'} data-ch={ch}>
          {ch}
        </span>,
      );
    } else chars.push(ch);
  }
  return (
    <p className="gl__msg" style={{ ['--len' as string]: text.length } as CSSProperties}>
      {chars}
      <span className={`gl__caret ${typingNow || erasingNow ? 'is-busy' : ''}`} aria-hidden="true" />
    </p>
  );
}

/** La imagen a pantalla completa. La frase va aparte, para que las franjas no se repinten a cada letra. */
function Scene() {
  return (
    <div className="gl__scene">
      <Plate id="img_07" note="imagen del espacio entre los cuerpos" motif="sheet" src={images.glitch} alt="Superficie entre dos cuerpos" tone="dusk" aspect={4 / 3} cols={90} seed={21} className="gl__plate" />
    </div>
  );
}

function scramble(text: string, k: number, tick: number) {
  return [...text].map((ch, i) => (ch !== ' ' && rnd(i, tick) < k ? GLYPHS[Math.floor(rnd(i + 99, tick) * GLYPHS.length)] : ch)).join('');
}

export function Glitch() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const { ui, setUi, glitchDone, setGlitchDone } = useUi();
  const [t, setT] = useState(glitchDone ? END : 0);
  const [tick, setTick] = useState(0);
  const tRef = useRef(glitchDone ? END : 0);
  const hackedOnce = useRef(false);
  const unlock = useRef<(() => void) | null>(null);
  const state = useRef({ ui, glitchDone });
  state.current = { ui, glitchDone };

  /* reloj: arranca al llegar a la sección y, desde ahí, el scroll queda bloqueado */
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastPush = 0;
    const loop = (now: number) => {
      const el = ref.current;
      const dt = Math.min(250, now - last); // tiempo real aunque baje la tasa de fotogramas
      last = now;
      if (el) {
        const r = el.getBoundingClientRect();
        const vh = window.innerHeight;
        const { ui: u, glitchDone: done } = state.current;

        // tras TRY AGAIN (interfaz restaurada), la sección se rearma cuando queda por debajo de la pantalla
        if (done && u === 'normal' && r.top > vh * 0.6) {
          setGlitchDone(false);
          hackedOnce.current = false;
          tRef.current = 0;
          setT(0);
        }

        if (reduced) {
          if (!done && r.top < vh * 0.25) {
            tRef.current = END;
            setT(END);
            if (!hackedOnce.current) {
              hackedOnce.current = true;
              setUi('corrupted');
            }
            setGlitchDone(true);
          }
        } else if (!done) {
          let tt = tRef.current;
          // llega (o se pasa, p. ej. con la tecla Fin): la sección se ajusta a la pantalla y se bloquea
          if (!unlock.current && r.top <= 0) {
            window.scrollTo({ top: window.scrollY + r.top, behavior: 'instant' });
            unlock.current = lockScroll();
          }
          if (unlock.current) tt = Math.min(JUMP, tt + dt);
          tRef.current = tt;
          // estados globales: glitching mientras dura la secuencia; corrupted desde el fundido
          if (tt >= E_START && !hackedOnce.current) {
            hackedOnce.current = true;
            setUi('corrupted');
          } else if (tt > 0 && tt < E_START && u === 'normal') {
            setUi('glitching');
          }
          if (tt >= JUMP) {
            // magenta sobre magenta: el salto al cierre no se ve; allí aparece TRY AGAIN
            unlock.current?.();
            unlock.current = null;
            window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().bottom, behavior: 'instant' });
            setGlitchDone(true);
          }
          if (now - lastPush > 30 || tt >= JUMP) {
            lastPush = now;
            setT(tt);
          }
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      // si se cambia de vista a mitad de la secuencia: se libera el scroll y no queda a medias
      if (unlock.current) {
        unlock.current();
        unlock.current = null;
        if (tRef.current >= E_START) setGlitchDone(true);
        else if (state.current.ui === 'glitching') setUi('normal');
      }
    };
  }, [reduced, setUi, setGlitchDone]);

  const phase: Phase = reduced ? 'done' : phaseAt(t);
  const I = reduced ? 0 : phase === 'done' || phase === 'D' || phase === 'E' ? 0 : intensity(t);
  const lost = phase === 'D' || phase === 'E';
  const animating = !reduced && phase !== 'done' && t > 0;

  /* pulso de interferencia: más rápido cuanto más fuerte es el fallo */
  useEffect(() => {
    if (!animating) return;
    const id = window.setInterval(() => setTick((x) => x + 1), lost ? 140 : Math.round(170 - I * 110));
    return () => window.clearInterval(id);
  }, [animating, lost, I]);

  /* señales globales: el menú tiembla en la fase C; el indicador rec falla en D y E */
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('is-glitching', phase === 'C');
    root.classList.toggle('signal-unstable', phase === 'D' || phase === 'E');
    return () => {
      root.classList.remove('is-glitching');
      root.classList.remove('signal-unstable');
    };
  }, [phase]);

  const title = I > 0.05 ? scramble(PHRASE, I * 0.55, tick) : PHRASE;
  const invert = phase === 'C' && INVERT.some(([a, b]) => t >= a && t < b);

  const noise = useMemo(() => {
    if (!(phase === 'C' || phase === 'D')) return '';
    const cols = 260,
      rows = 90;
    let out = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) out += rnd(x + y * cols, tick) < (lost ? 0.5 : I * 0.2) ? GLYPHS[Math.floor(rnd(y, x + tick) * GLYPHS.length)] : ' ';
      out += '\n';
    }
    return out;
  }, [phase, lost, I, tick]);

  const slices = Array.from({ length: SLICES }, (_, i) => {
    const a = (i / SLICES) * 100,
      b = ((i + 1) / SLICES) * 100;
    const j = rnd(i, tick);
    const big = phase === 'C' ? 380 : 260;
    const dx = (j - 0.5) * 2 * I * (j > 0.78 ? big : 70);
    const hide = rnd(i + 80, tick) < I * (phase === 'C' ? 0.26 : 0.16);
    const dy = rnd(i + 7, tick) < I * 0.25 ? (rnd(i, tick + 3) - 0.5) * 40 * I : 0;
    return { a, b, dx, dy, hide };
  });

  // cortes de línea durante la ruptura fuerte
  const tears =
    phase === 'C'
      ? Array.from({ length: 6 }, (_, i) => ({
          top: rnd(i, tick + 11) * 100,
          h: 1 + Math.floor(rnd(i + 3, tick) * 7),
          left: rnd(i + 5, tick) * 60,
          w: 20 + rnd(i + 9, tick) * 60,
          kind: Math.floor(rnd(i + 13, tick) * 3),
        }))
      : [];

  const nF = reduced || phase === 'done' ? FINAL.length : count(TF.at, t);
  const final = FINAL.slice(0, nF);
  const showFinal = reduced || phase === 'D' || phase === 'E' || phase === 'done';

  const style = { ['--I' as string]: I.toFixed(3) } as CSSProperties;

  return (
    <section
      ref={ref}
      className={`gl gl--seq phase-${phase} ${!reduced && !glitchDone && t >= LEAVE ? 'is-leaving' : ''} ${reduced ? 'gl--static' : ''} ${lost ? 'is-lost' : ''} ${I > 0.02 ? 'is-breaking' : ''} ${invert ? 'is-invert' : ''}`}
      style={style}
      aria-labelledby="gl-h"
    >
      <h2 id="gl-h" className="sr-only">
        {PHRASE}. La imagen se rompe y el sistema intenta restaurar la conexión: {M1} {M2} {FINAL}
      </h2>
      <div className="gl__stage">
        <div className="gl__base" aria-hidden="true">
          <Scene />
        </div>
        {I > 0.02 && (
          <div className="gl__slices" aria-hidden="true">
            {slices.map((s, i) => (
              <div
                key={i}
                className="gl__slice"
                style={{
                  clipPath: `inset(${s.a}% 0 ${100 - s.b}% 0)`,
                  transform: `translate(${s.dx.toFixed(1)}px, ${s.dy.toFixed(1)}px)`,
                  opacity: s.hide ? 0 : 1,
                }}
              >
                <Scene />
              </div>
            ))}
          </div>
        )}
        {phase !== 'D' && phase !== 'E' && phase !== 'done' && (
          <p className="gl__phrase" aria-hidden="true">
            {title}
          </p>
        )}
        {noise && (
          <pre className="gl__noise" aria-hidden="true">
            {noise}
          </pre>
        )}
        {tears.length > 0 && (
          <div className="gl__tears" aria-hidden="true">
            {tears.map((x, i) => (
              <i key={i} className={`gl__tear gl__tear--${x.kind}`} style={{ top: `${x.top}%`, height: x.h, left: `${x.left}%`, width: `${x.w}%` }} />
            ))}
          </div>
        )}

        {(phase === 'A' || phase === 'B') && <i className="gl__shade" aria-hidden="true" />}
        <div className="gl__msgs" aria-hidden="true">
          {(phase === 'A' || phase === 'B') && <Message t={t} tick={tick} />}
        </div>

        <Status className={`gl__status ${showFinal ? 'is-on' : ''}`}>
          <span aria-hidden="true">
            {final.slice(0, 18)}
            {nF > 18 && <span className="px">{final.slice(18, 25)}</span>}
            {final.slice(25)}
            {(phase === 'D' || phase === 'E') && <span className="gl__caret" />}
          </span>
        </Status>
      </div>
    </section>
  );
}
