import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion, useUi } from '../lib/ui';
import { affect } from '../content/site';
import { fmtDuration, fmtNum } from '../lib/heartrate';
import { useInView } from '../lib/hooks';
import { useTrackerStats } from '../lib/stats';
import { useScrollVar } from '../lib/motion';
import { useArmed, useTween, useTyped } from '../lib/anim';
import { GlitchCopy } from './GlitchCopy';
import { ClockGraph, HeartGraph, KmGraph, OrbGraph, RaysGraph, TimelineGraph, TIMING, heartCells, raysLit } from './StatGraphs';

type Cat = 'A' | 'B' | 'C';
const CAT: Record<Cat, string> = { A: 'medido', B: 'derivado', C: 'simbólico' };

interface T {
  phrase: string;
  label: string;
  cat: Cat;
  /** gráfica de la tarjeta (StatGraphs); `play` = la tarjeta ya está en pantalla */
  graph: (play: boolean) => ReactNode;
  /** valor grande; cuenta o se escribe a la vez que la gráfica */
  value: (play: boolean) => ReactNode;
  /** cambia cuando la tarjeta pasa de datos a glitch (o al revés): la animación vuelve a empezar */
  variant: string;
  rule: string;
}

const df = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
const tf = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });

function Tracker({ t, on, seed }: { t: T; on: boolean; seed: number }) {
  // cada gráfica arranca cuando su tarjeta entra en pantalla (una vez)
  const [shapeRef, seen] = useInView<HTMLDivElement>(0.35);
  const graph = t.graph(seen);
  const value = t.value(seen);
  // desfase del glitch: distinto en cada tarjeta y en cada pieza de la tarjeta
  const n = seed * 3;
  return (
    <article className={`tk tk--${t.cat}`}>
      <RevealPhrase text={t.phrase} on={on} delay={(seed - 1) * 280} n={n + 3} />
      <div ref={shapeRef} className="tk__shape tk__shape--graph">
        <Fragment key={t.variant}>
          <div className="gx">
            {graph}
            <GlitchCopy kind="figura" n={n}>
              {graph}
            </GlitchCopy>
          </div>
          <p className="tk__value gx">
            {value}
            <GlitchCopy n={n + 1}>{value}</GlitchCopy>
          </p>
        </Fragment>
      </div>
      <GlitchTitle text={t.label} seed={seed} />
      <p className="tk__meta">
        <span className={`tk__cat tk__cat--${t.cat}`}>
          {t.cat}/{CAT[t.cat]}
        </span>
      </p>
      <p className="tk__rule">{t.rule}</p>
    </article>
  );
}

/** Número que cuenta de `from` a `to` durante `ms`, desde `delay`, mientras `run`. */
function CountUp({ run, from = 0, to, ms, delay, linear = false, fmt = (n) => fmtNum(n) }: { run: boolean; from?: number; to: number; ms: number; delay: number; linear?: boolean; fmt?: (n: number) => string }) {
  // mismo arranque que la gráfica (useArmed), para que cuenten a la par
  const k = useTween(useArmed(run), ms, delay, linear);
  return <>{fmt(from + (to - from) * k)}</>;
}

/** Texto que se escribe letra a letra; ocupa su línea desde el principio. */
function Typed({ text, run, delay, dt }: { text: string; run: boolean; delay: number; dt: number }) {
  const shown = useTyped(text, useArmed(run), delay, dt);
  return <>{shown || '\u00a0'}</>;
}

/** Hora actual, renovada cada minuto (para el reloj de "Since the last time"). */
function useNow(everyMs = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), everyMs);
    return () => window.clearInterval(id);
  }, [everyMs]);
  return now;
}

/* ---------- títulos intervenidos por un fallo ---------------------------
   Plan determinista por título (siempre el mismo): alguna letra en Pixelify
   Sans, una letra desplazada y un fragmento duplicado muy discreto. Al pasar
   el cursor, interferencia breve (caracteres sustituidos por símbolos); al
   entrar en el estado hackeado, la interferencia es más fuerte un momento.
   Solo afecta a los títulos: los valores y las unidades no se tocan.        */

const SYM = '#%@*+=/<>[]{}01';
const rand = (a: number, b: number) => {
  const x = Math.sin(a * 91.7 + b * 47.3) * 43758.5453;
  return x - Math.floor(x);
};

function GlitchTitle({ text, seed }: { text: string; seed: number }) {
  const { ui } = useUi();
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);
  const [k, setK] = useState(0);
  const timer = useRef(0);

  const plan = useMemo(() => {
    const pixel = new Set<number>();
    const words: [number, number][] = [];
    text.replace(/\S+/g, (w, i: number) => {
      words.push([i, i + w.length]);
      return w;
    });
    words.forEach(([a, b], wi) => {
      if (b - a >= 4 && rand(seed, wi) > 0.35) pixel.add(a + 1 + Math.floor(rand(seed + wi, 3) * (b - a - 2)));
    });
    const long = words.filter(([a, b]) => b - a >= 5);
    const sw = long.length ? long[Math.floor(rand(seed, 9) * long.length)] : words[0];
    const shift = sw[0] + 1 + Math.floor(rand(seed, 11) * Math.max(1, sw[1] - sw[0] - 2));
    const dw = long.length ? long[long.length - 1] : words[words.length - 1];
    const dupA = dw[0] + Math.floor((dw[1] - dw[0]) / 2) - 1;
    return { pixel, shift, dup: [dupA, dupA + 2] as [number, number] };
  }, [text, seed]);

  const burst = (ms: number, strength: number) => {
    if (reduced) return;
    window.clearInterval(timer.current);
    const until = performance.now() + ms;
    setK(strength);
    timer.current = window.setInterval(() => {
      if (performance.now() > until) {
        window.clearInterval(timer.current);
        setK(0);
      } else setTick((x) => x + 1);
    }, 66);
  };

  useEffect(() => {
    if (ui === 'corrupted') burst(1250, 0.38);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ui]);
  useEffect(() => () => window.clearInterval(timer.current), []);

  const out: ReactNode[] = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (i === plan.dup[0]) {
      const frag = text.slice(plan.dup[0], plan.dup[1]);
      out.push(
        <span key={i} className="gt__dup" data-t={frag}>
          {frag}
        </span>,
      );
      i = plan.dup[1] - 1;
      continue;
    }
    const noisy = k > 0 && ch !== ' ' && rand(i, tick) < k;
    const c = noisy ? SYM[Math.floor(rand(i + 7, tick) * SYM.length)] : ch;
    const cls = [plan.pixel.has(i) ? 'gt__px' : '', i === plan.shift ? 'gt__shift' : '', noisy ? 'gt__noise' : ''].filter(Boolean).join(' ');
    out.push(
      cls ? (
        <span key={i} className={cls}>
          {c}
        </span>
      ) : (
        c
      ),
    );
  }
  return (
    <h3 className={`tk__label gt gx gx--fit ${k > 0 ? 'is-noisy' : ''}`} aria-label={text} onMouseEnter={() => burst(420, 0.22)}>
      <span aria-hidden="true">{out}</span>
      <GlitchCopy flip n={seed * 3 + 2}>
        {out}
      </GlitchCopy>
    </h3>
  );
}

/* ---------- frase de cada tracker: aparece despacio y queda estable ------
   Las letras se revelan una a una (unos 70 ms por letra, con una entrada
   suave). Ocupan su sitio desde el principio, así que la frase nunca se
   corta ni empuja nada. Mientras se forma, una anomalía mínima: la última
   letra se desplaza 1–2 px y, en un momento, una letra se duplica. Al
   terminar queda quieta y completa. Con movimiento reducido, aparece entera. */

function RevealPhrase({ text, on, delay, n: shift }: { text: string; on: boolean; delay: number; /** desfase del glitch */ n: number }) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  const [tick, setTick] = useState(0);
  const done = reduced || n >= text.length;

  useEffect(() => {
    if (!on || reduced) return;
    let i = 0;
    let timer = 0;
    const step = () => {
      i++;
      setN(i);
      setTick((x) => x + 1);
      if (i < text.length) timer = window.setTimeout(step, 70 + (/[ ,.…]/.test(text[i - 1]) ? 90 : 0));
    };
    const start = window.setTimeout(step, delay);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(timer);
    };
  }, [on, reduced, text, delay]);

  // una sola letra duplicada, a mitad de la frase, y solo mientras se forma
  const dupAt = Math.floor(text.length * 0.55);
  const words = text.split(' ');
  let idx = 0;
  const letters = words.map((w, wi) => {
    const chars = [...w].map((ch) => {
      const i = idx++;
      const shown = reduced || i < n;
      const last = !done && i === n - 1;
      const cls = ['rp__c', shown ? 'is-in' : '', last ? 'rp__c--jit' : '', !done && i === dupAt && n > dupAt && n < dupAt + 4 ? 'rp__c--dup' : ''].filter(Boolean).join(' ');
      return (
        <span key={i} className={cls} data-c={ch} style={last ? { transform: `translateX(${tick % 2 ? 1.5 : -1}px)` } : undefined}>
          {ch}
        </span>
      );
    });
    if (wi < words.length - 1) idx++; // el espacio
    return (
      <Fragment key={wi}>
        <span className="rp__w">{chars}</span>
        {wi < words.length - 1 ? ' ' : ''}
      </Fragment>
    );
  });
  return (
    <p className={`tk__phrase rp gx gx--fit ${done ? 'is-done' : ''}`} aria-label={text}>
      <span aria-hidden="true">{letters}</span>
      <GlitchCopy n={shift}>{letters}</GlitchCopy>
    </p>
  );
}

const none = <span className="tk__none">sin dato</span>;

/*
  Datos: /stats del run activo de la API (src/lib/stats.ts).
  Modo glitch de las gráficas: con la interfaz corrompida, o si la API no
  ha dado datos (sin conexión, sin URL, run vacío). KM distancia es
  simbólico (no viene de la API): 477 km en modo normal, vacío en glitch.
*/
export function Trackers() {
  const { ui, resetKey } = useUi();
  const { data: s } = useTrackerStats();
  // TRY AGAIN (resetKey) devuelve frases y gráficas a su estado inicial: vuelven a animarse al bajar
  const [ref, on] = useInView<HTMLDivElement>(0.2, resetKey);
  const now = useNow();
  const glitch = ui === 'corrupted' || ui === 'restoring' || !s;
  /** el dato de la tarjeta, o null si toca el modo glitch */
  const g = <V,>(v: V | null | undefined): V | null => (glitch || v == null ? null : v);

  const avg = g(s?.avgBpm);
  const rel = g(s?.relajado);
  const pred = g(s?.predominant);
  const last = g(s?.lastSession);
  const km = g(affect.distanceKm);

  const H = TIMING.heart;
  const RY = TIMING.rays;
  const TL = TIMING.timeline;
  const CL = TIMING.clock;
  const KM = TIMING.km;
  const v = (x: unknown) => (x == null ? 'glitch' : 'data');

  const items: T[] = [
    {
      phrase: 'I can almost feel you',
      label: 'Pulso medio sesión',
      cat: 'B',
      variant: v(avg),
      graph: (play) => <HeartGraph fill={avg == null ? null : (avg - 40) / 120} play={play} />,
      value: (play) =>
        avg != null ? (
          <>
            <span className="tnum">
              <CountUp run={play} from={40} to={avg} ms={heartCells((avg - 40) / 120) * H.dt} delay={H.t0} linear />
            </span>
            <small>bpm</small>
          </>
        ) : (
          none
        ),
      rule: 'Media de todas las lecturas de la sesión. El triángulo se llena sobre una escala de 40 a 160 bpm.',
    },
    {
      phrase: 'For a moment, I can rest…',
      label: 'Tiempo acumulado en máxima proximidad',
      cat: 'B',
      variant: v(rel),
      graph: (play) => <RaysGraph share={rel?.share ?? null} play={play} />,
      value: (play) =>
        rel ? (
          <span className="tnum">
            <CountUp run={play} to={rel.ms} ms={raysLit(rel.share) * RY.dt} delay={RY.t0} linear fmt={fmtDuration} />
          </span>
        ) : (
          none
        ),
      rule: 'Suma del tiempo en que la aplicación registró máxima proximidad. El círculo se llena en proporción a la sesión.',
    },
    {
      phrase: 'Attempt to name what I feel',
      label: 'Estado predominante',
      cat: 'B',
      variant: `${v(pred)}-${s?.predominant ?? ''}`,
      graph: (play) => <OrbGraph state={pred ?? s?.predominant ?? null} glitch={pred == null} play={play} />,
      value: () => (pred ? <span className="tk__word">{pred}</span> : none),
      rule: 'La etiqueta de la aplicación más frecuente. Es un estado fisiológico, no una emoción: lo que se siente no tiene nombre en los datos.',
    },
    {
      phrase: 'Awaiting physical contact',
      label: 'Duración de cada encuentro',
      cat: 'B',
      variant: v(last),
      graph: (play) => <TimelineGraph data={last && s?.span ? { span: s.span, sessions: s.sessions, last } : null} play={play} />,
      value: (play) =>
        last ? (
          <span className="tnum">
            <CountUp run={play} to={last.durationMs} ms={TL.bandMs} delay={TL.band} fmt={fmtDuration} />
          </span>
        ) : (
          none
        ),
      rule: 'Necesita las fechas de cada encuentro, introducidas a mano. Ningún sensor las registra.',
    },
    {
      phrase: 'Since the last time',
      label: 'Fecha recogida de datos',
      cat: 'A',
      variant: v(last),
      graph: (play) => <ClockGraph data={last ? { end: last.end, now } : null} play={play} />,
      value: (play) => {
        if (!last) return none;
        const date = df.format(last.end);
        const range = `${tf.format(last.end)} → ${tf.format(now)}`;
        return (
          <span className="tk__date tnum">
            <Typed text={date} run={play} delay={CL.type} dt={55} />
            <small>
              <Typed text={range} run={play} delay={CL.type + date.length * 55} dt={30} />
            </small>
          </span>
        );
      },
      rule: 'Marcas temporales de la primera y la última lectura. El triángulo se llena con el tiempo en que hubo señal.',
    },
    {
      phrase: 'All the space between our bodies',
      label: 'KM distancia',
      cat: 'C',
      variant: v(km),
      graph: (play) => <KmGraph km={km} play={play} />,
      value: (play) =>
        km != null ? (
          <>
            <span className="tnum">
              <CountUp run={play} to={km} ms={KM.lineMs} delay={KM.line} fmt={(n) => fmtNum(Math.round(n))} />
            </span>
            <small>km</small>
          </>
        ) : (
          none
        ),
      rule: affect.distanceKm != null ? 'Distancia introducida a mano. La aplicación registra un solo cuerpo.' : 'Necesita las dos ubicaciones. La aplicación registra un solo cuerpo.',
    },
  ];

  // T4 · una frase enorme cruza la sección en horizontal con el scroll
  const sec = useScrollVar<HTMLElement>('through', undefined, 0.5);
  return (
    <section ref={sec} id="trackers" className="trackers" aria-label="Indicadores">
      <p className="trackers__cross gx" aria-hidden="true">
        I can almost feel you
        <GlitchCopy flip>I can almost feel you</GlitchCopy>
      </p>
      <div ref={ref} className="trackers__grid">
        {items.map((t, i) => (
          <Tracker key={`${t.label}·${resetKey}`} t={t} on={on} seed={i + 1} />
        ))}
      </div>
    </section>
  );
}
