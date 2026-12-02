import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useReducedMotion, useUi } from '../lib/ui';
import { affect } from '../content/site';
import { fmtDuration, fmtNum, metrics, type HRDataset } from '../lib/heartrate';
import { useInView } from '../lib/hooks';
import { DotShape } from './visuals';
import { useScrollVar } from '../lib/motion';

type Cat = 'A' | 'B' | 'C';
const CAT: Record<Cat, string> = { A: 'medido', B: 'derivado', C: 'simbólico' };

interface T {
  phrase: string;
  shape: 'triangle' | 'circle';
  label: string;
  cat: Cat;
  fill: number | null;
  value: ReactNode;
  rule: string;
}

const df = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
const tf = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' });

function Tracker({ t, on, demo, seed }: { t: T; on: boolean; demo: boolean; seed: number }) {
  return (
    <article className={`tk tk--${t.cat}`}>
      <RevealPhrase text={t.phrase} on={on} delay={(seed - 1) * 280} />
      <div className="tk__shape">
        <DotShape shape={t.shape} fill={t.fill} on={on} label={`${t.label}: ${t.fill == null ? 'sin dato' : 'con dato'}`} />
        <p className="tk__value">{t.value}</p>
      </div>
      <GlitchTitle text={t.label} seed={seed} />
      <p className="tk__meta">
        <span className={`tk__cat tk__cat--${t.cat}`}>
          {t.cat}/{CAT[t.cat]}
        </span>
        {demo && t.cat !== 'C' && <span className="tk__demo">ficticio</span>}
      </p>
      <p className="tk__rule">{t.rule}</p>
    </article>
  );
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
    <h3 className={`tk__label gt ${k > 0 ? 'is-noisy' : ''}`} aria-label={text} onMouseEnter={() => burst(420, 0.22)}>
      <span aria-hidden="true">{out}</span>
    </h3>
  );
}

/* ---------- frase de cada tracker: aparece despacio y queda estable ------
   Las letras se revelan una a una (unos 70 ms por letra, con una entrada
   suave). Ocupan su sitio desde el principio, así que la frase nunca se
   corta ni empuja nada. Mientras se forma, una anomalía mínima: la última
   letra se desplaza 1–2 px y, en un momento, una letra se duplica. Al
   terminar queda quieta y completa. Con movimiento reducido, aparece entera. */

function RevealPhrase({ text, on, delay }: { text: string; on: boolean; delay: number }) {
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
  return (
    <p className={`tk__phrase rp ${done ? 'is-done' : ''}`} aria-label={text}>
      <span aria-hidden="true">
        {words.map((w, wi) => {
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
        })}
      </span>
    </p>
  );
}

const none = <span className="tk__none">sin dato</span>;

export function Trackers({ ds }: { ds: HRDataset | null }) {
  const m = useMemo(() => metrics(ds), [ds]);
  const [ref, on] = useInView<HTMLDivElement>(0.2);
  const demo = ds?.source === 'demo';

  const enc = useMemo(() => {
    const d = affect.encounters
      .map((e) => new Date(e.end).getTime() - new Date(e.start).getTime())
      .filter((x) => isFinite(x) && x > 0);
    return d.length ? { n: d.length, mean: d.reduce((a, b) => a + b, 0) / d.length } : null;
  }, []);

  const items: T[] = [
    {
      phrase: 'I can almost feel you',
      shape: 'triangle',
      label: 'Pulso medio sesión',
      cat: 'B',
      fill: m ? (m.mean - 40) / 120 : null,
      value: m ? (
        <>
          <span className="tnum">{fmtNum(m.mean)}</span>
          <small>bpm</small>
        </>
      ) : (
        none
      ),
      rule: 'Media de todas las lecturas de la sesión. El triángulo se llena sobre una escala de 40 a 160 bpm.',
    },
    {
      phrase: 'For a moment, I can rest…',
      shape: 'circle',
      label: 'Tiempo acumulado en máxima proximidad',
      cat: 'B',
      fill: m && m.proxMs != null && m.spanMs ? m.proxMs / m.spanMs : null,
      value: m && m.proxMs != null ? <span className="tnum">{fmtDuration(m.proxMs)}</span> : none,
      rule:
        m && m.proxMs == null
          ? 'Los datos cargados no incluyen una columna de proximidad, así que no se calcula.'
          : 'Suma del tiempo en que la aplicación registró máxima proximidad. El círculo se llena en proporción a la sesión.',
    },
    {
      phrase: 'Attempt to name what I feel',
      shape: 'triangle',
      label: 'Estado predominante',
      cat: 'B',
      fill: m?.predominant ? m.predominant.share : null,
      value: m?.predominant ? <span className="tk__word">{m.predominant.state === 'reposo' ? 'reposo' : 'alteración'}</span> : none,
      rule: 'La etiqueta de la aplicación más frecuente. Es un estado fisiológico, no una emoción: lo que se siente no tiene nombre en los datos.',
    },
    {
      phrase: 'Awaiting physical contact',
      shape: 'circle',
      label: 'Duración de cada encuentro',
      cat: 'C',
      fill: null,
      value: enc ? <span className="tnum">{fmtDuration(enc.mean)}</span> : none,
      rule: enc ? `Media de ${enc.n} encuentros introducidos a mano.` : 'Necesita las fechas de cada encuentro, introducidas a mano. Ningún sensor las registra.',
    },
    {
      phrase: 'Since the last time',
      shape: 'triangle',
      label: 'Fecha recogida de datos',
      cat: 'A',
      fill: m ? m.coverage : null,
      value: m ? (
        <span className="tk__date tnum">
          {df.format(m.first.t)}
          <small>
            {tf.format(m.first.t)} → {tf.format(m.last.t)}
          </small>
        </span>
      ) : (
        none
      ),
      rule: 'Marcas temporales de la primera y la última lectura. El triángulo se llena con el tiempo en que hubo señal.',
    },
    {
      phrase: 'All the space between our bodies',
      shape: 'circle',
      label: 'KM distancia',
      cat: 'C',
      fill: null,
      value:
        affect.distanceKm != null ? (
          <>
            <span className="tnum">{fmtNum(affect.distanceKm)}</span>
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
      <p className="trackers__cross" aria-hidden="true">
        I can almost feel you
      </p>
      {demo && <p className="trackers__demo">Vista previa con datos ficticios: ninguna de estas cifras es una medición.</p>}
      <div ref={ref} className="trackers__grid">
        {items.map((t, i) => (
          <Tracker key={t.label} t={t} on={on} demo={demo} seed={i + 1} />
        ))}
      </div>
    </section>
  );
}
