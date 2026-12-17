import type { ReactNode } from 'react';
import { credits, images, links, quote, works } from '../content/site';
import { useInView } from '../lib/hooks';
import { useEffect, useState } from 'react';
import { useScrollVar } from '../lib/motion';
import { GlitchCopy } from './GlitchCopy';
import { Cursor, Glow, Plate, Status } from './visuals';
import { useUi } from '../lib/ui';

/* ---------- botón píldora: sin URL queda pendiente, nunca falso ------- */
export function Pill({ href, children, tone = 'dark', pending, download, onClick }: { href?: string | null; children: ReactNode; tone?: 'dark' | 'light'; pending?: string; download?: boolean; onClick?: () => void }) {
  if (onClick)
    return (
      <button className={`pill pill--${tone}`} onClick={onClick}>
        {children}
      </button>
    );
  if (!href)
    return (
      <span className={`pill pill--${tone} is-pending`} aria-disabled="true">
        {children}
        {pending && <small>[{pending}]</small>}
      </span>
    );
  return (
    <a className={`pill pill--${tone}`} href={href} {...(download ? { download: '' } : {})}>
      {children}
    </a>
  );
}

/* 07 · fin de la transmisión / se abre el archivo */
export function Opening() {
  const [ref, on] = useInView<HTMLDivElement>(0.4);
  return (
    <section id="concepto" className="open" aria-labelledby="open-h">
      <div ref={ref} className={`open__bar ${on ? 'is-on' : ''}`}>
        <Status glitch>fin de la transmisión</Status>
        <span className="open__blocks" aria-hidden="true">
          {Array.from({ length: 9 }, (_, i) => (
            <i key={i} style={{ transitionDelay: `${i * 180}ms` }} />
          ))}
        </span>
        <p className="open__next gx">
          se abre el archivo
          <GlitchCopy n={4}>se abre el archivo</GlitchCopy>
        </p>
      </div>
      <div className="open__grid">
        <Plate id="img_02" note="la aplicación, el sensor y la instalación" motif="phone" src={images.archivo} alt="La aplicación funcionando junto al sensor" tone="blush" render="dots" aspect={1 / 0.92} seed={5} className="open__plate" />
        <div className="open__text">
          <h2 id="open-h" className="sr-only">
            Sobre el proyecto
          </h2>
          <p className="body">
            <i>wishuwerehere.exe</i> es a la vez una aplicación, un sensor y una instalación. Esta segunda parte documenta cómo se construyó y qué preguntas
            la sostienen.
          </p>
          <Pill href={links.appDownload} download pending="archivo pendiente">
            Descargar la aplicación
          </Pill>
        </div>
      </div>
    </section>
  );
}

/* 08 · concepto */
export function Concept() {
  return (
    <section className="concept" aria-label="Concepto">
      <div className="concept__text">
        <p className="body">
          Las aplicaciones de bienestar prometen conocer el cuerpo a través de sus cifras: pasos, horas de sueño, latidos. <i>wishuwerehere.exe</i> surge
          de una relación a distancia y desplaza esa promesa hacia un lugar donde no puede cumplirse. Si una aplicación registra cómo late un cuerpo,
          ¿puede registrar también la falta de otro?
        </p>
        <p className="body">
          La obra no responde a esa pregunta; la sostiene. Adopta la precisión del registro fisiológico para mostrar su límite: los datos describen un
          cuerpo con exactitud y dejan fuera, al mismo tiempo, lo que más importa de él.
        </p>
      </div>
      <div ref={useScrollVar<HTMLDivElement>('through', undefined, 0.5)} className="concept__side">
        <Plate id="img_03" note="sábana o superficie textil" motif="sheet" src={images.concepto} alt="Superficie textil de una cama" tone="lilac" aspect={0.82} cols={70} seed={9} />
        <p className="credit">
          {credits.authorRole}: {credits.author}
        </p>
      </div>
    </section>
  );
}

/* 09 · app */
const HOW = [
  {
    k: 'Captura y registro',
    t: 'Un sensor mide la frecuencia cardíaca y la envía a la aplicación. Cada lectura se guarda con su marca temporal; el archivo resultante, en CSV o JSON, es la materia de la obra.',
    pending: 'modelo de sensor pendiente de documentar',
  },
  {
    k: 'Visualización y presencia',
    t: 'La aplicación dibuja las pulsaciones en el tiempo, como lo haría una herramienta de salud. Cuando alguien se acerca a la pieza, el sistema detecta su presencia y responde a ella.',
    pending: 'respuesta del sistema pendiente de documentar',
  },
];

export function App() {
  return (
    <section id="app" className="appsec" aria-labelledby="app-h">
      <Plate id="img_04" note="pruebas de la aplicación y el sensor" motif="cable" src={images.app} alt="Pruebas de desarrollo de la aplicación" tone="fog" aspect={2.45} cols={120} seed={14} className="appsec__plate" />
      <h2 id="app-h" className="credit credit--lg appsec__credit gx gx--fit">
        {credits.developerRole}: {credits.developer}
        <GlitchCopy flip>
          {credits.developerRole}: {credits.developer}
        </GlitchCopy>
      </h2>
      <div className="appsec__body">
        <div className="appsec__cols">
          {HOW.map((h, i) => (
            <div key={h.k}>
              <h3 className="appsec__k gx gx--fit">
                {h.k}
                <GlitchCopy flip n={3 + i * 4}>
                  {h.k}
                </GlitchCopy>
              </h3>
              <p className="body body--s">{h.t}</p>
              {h.pending && <p className="pending">[{h.pending}]</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* 10 · exposición */
export function Expo() {
  return (
    <section className="expo" aria-label="En la exposición">
      <p className="expo__text body">
        En la exposición, <i>wishuwerehere.exe</i> ocupa un espacio físico: una pantalla, un sensor y el cuerpo de quien se acerca. La interfaz necesita a
        alguien delante para activarse. Quien mira ocupa así, por un momento, el lugar del cuerpo ausente. La obra registra una presencia, pero no la que
        espera.
      </p>
      <div ref={useScrollVar<HTMLDivElement>('through', undefined, 0.5)} className="expo__zoom">
      <Plate id="img_05" note="montaje en sala" motif="installation" src={images.exposicion} alt="Montaje de wishuwerehere.exe en la sala" tone="lilac" aspect={2.35} cols={190} seed={6} className="expo__plate">
        {!images.exposicion && (
          <div className="pins" aria-hidden="true">
            <span style={{ left: '37%', top: '22%' }}>pantalla</span>
            <span style={{ left: '42%', top: '50%' }}>sensor</span>
            <span style={{ left: '67%', top: '36%' }}>espectador</span>
          </div>
        )}
      </Plate>
      </div>
    </section>
  );
}

/* 11 · TFM */
export function Tfm() {
  return (
    <section id="tfm" className="tfm" aria-labelledby="tfm-h">
      <p className="tfm__k">trabajo fin de máster</p>
      <h2 id="tfm-h" className="tfm__title gx gx--fit">
        Una caricia <span className="px">expandida</span>
        <GlitchCopy flip>
          Una caricia <span className="px">expandida</span>
        </GlitchCopy>
      </h2>
      <div className="tfm__grid">
        <p className="body tfm__a">
          <i>Una caricia expandida</i> investiga las formas de presencia y ausencia del cuerpo amado en las relaciones a distancia, y el papel de los
          dispositivos tecnológicos en la construcción de proximidad afectiva.
        </p>
        <div className="tfm__b">
          <p className="body body--s">
            El punto de partida es el dormitorio: el espacio más íntimo de una relación, atravesado aquí por la separación física y por las comunicaciones
            digitales. Las tres obras del proyecto ensayan, cada una con un material distinto, maneras de hacer presente a quien no está.
          </p>
          <Pill href={links.tfmPdf} tone="light" download pending="pdf pendiente">
            descargar pdf
          </Pill>
        </div>
      </div>
      <blockquote ref={useScrollVar<HTMLQuoteElement>('through', undefined, 0.6)} className={`quote ${quote.text ? '' : 'is-pending'}`}>
        {quote.text ? (
          <>
            <p className="gx">
              “{quote.text}”
              <GlitchCopy flip>“{quote.text}”</GlitchCopy>
            </p>
            {quote.author && (
              <footer className="gx">
                — {quote.author}
                <GlitchCopy n={3}>— {quote.author}</GlitchCopy>
              </footer>
            )}
          </>
        ) : (
          <>
            <footer>[cita de autoridad y autor pendientes]</footer>
            <p className="gx">
              “Cita de autoridad” —
              <GlitchCopy flip>“Cita de autoridad” —</GlitchCopy>
            </p>
          </>
        )}
      </blockquote>
    </section>
  );
}

/* 12 · las tres obras */
const THREE = [
  { t: 'Noli me tangere', m: 'piel', d: 'Tres cuerpos blandos de látex ocupan el espacio. Uno de ellos se expande y se contrae con un mecanismo que reproduce la respiración y responde a la proximidad de quien mira.', href: '#noli' },
  { t: 'wishuwerehere.exe', m: 'software', d: 'Una aplicación de seguimiento corporal que intenta medir la ausencia física de una persona amada con los mismos procedimientos que miden el propio cuerpo.', href: '#/' },
  { t: 'Electrocardiogramas', m: 'señal', d: 'Dos pantallas muestran registros de ritmo cardíaco de dos cuerpos separados físicamente, en diálogo con “Untitled” (Perfect Lovers) de Félix González-Torres.', href: '#ecg' },
];

export function Three() {
  return (
    <section className="three" aria-labelledby="three-h">
      <h2 id="three-h" className="sr-only">
        Las tres obras de Una caricia expandida
      </h2>
      {THREE.map((w, i) => (
        <article key={w.t} className="three__col">
          <p className="three__m">{w.m}</p>
          <h3 className="three__t gx gx--fit">
            <a href={w.href}>{w.t}</a>
            <GlitchCopy flip n={i * 4}>
              {w.t}
            </GlitchCopy>
          </h3>
          <p className="body body--s">{w.d}</p>
        </article>
      ))}
    </section>
  );
}

/* 13 · fichas */
function Ficha({ w }: { w: { material: string; year: string | null; dimensions: string | null } }) {
  const row = (k: string, v: string | null) => (
    <div>
      <dt>{k}</dt>
      <dd className={v ? '' : 'pending'}>{v ?? '[pendiente]'}</dd>
    </div>
  );
  return (
    <dl className="ficha">
      <p className="ficha__k">Ficha técnica</p>
      {row('Material', w.material)}
      {row('Año', w.year)}
      {row('Dimensiones', w.dimensions)}
    </dl>
  );
}

export function Works() {
  return (
    <>
      <section id="noli" className="work" aria-labelledby="noli-h">
        <div className="work__text">
          <h2 id="noli-h" className="work__t gx gx--fit">
            {works.noli.title}
            <GlitchCopy flip>{works.noli.title}</GlitchCopy>
          </h2>
          <p className="body body--s">
            Instalación escultórica realizada con superficies de látex que evocan la piel humana. Tres cuerpos blandos ocupan el espacio y uno de ellos se
            expande y contrae mediante un mecanismo que reproduce la respiración. La pieza investiga la ausencia del contacto físico y la posibilidad de
            construir una sensación de presencia mediante una superficie artificial que responde a la proximidad del espectador.
          </p>
          <Ficha w={works.noli} />
        </div>
        <div className="work__media">
          <Plate id="img_08" note="vista general de la instalación" motif="latex" src={images.noli01} alt="Noli me tangere, vista general" tone="blush" aspect={1.62} cols={110} seed={11} caption={`${works.noli.title}, ${works.noli.year}`} />
          <Plate id="img_09" note="detalle de la superficie de látex" motif="sheet" src={images.noli02} alt="Noli me tangere, detalle" tone="fog" render="dots" aspect={3.2} seed={13} />
        </div>
      </section>

      <section id="ecg" className="work work--r" aria-labelledby="ecg-h">
        <div className="work__text">
          <h2 id="ecg-h" className="work__t gx gx--fit">
            {works.ecg.title}
            <GlitchCopy flip n={5}>
              {works.ecg.title}
            </GlitchCopy>
          </h2>
          <p className="body body--s">
            Instalación audiovisual que presenta registros de ritmo cardíaco en dos pantallas, estableciendo una relación entre dos cuerpos separados
            físicamente. La pieza aborda la posibilidad de hacer presente al otro mediante sus señales fisiológicas y ritmos corporales, en diálogo con{' '}
            <i>“Untitled” (Perfect Lovers)</i> de Félix González-Torres.
          </p>
          <Ficha w={works.ecg} />
        </div>
        <div className="work__media">
          <Plate id="img_10" note="las dos pantallas en sala" motif="screens" src={images.ecg01} alt="Electrocardiogramas, vista general" tone="lilac" aspect={1.62} cols={110} seed={12} caption={works.ecg.year ? `${works.ecg.title}, ${works.ecg.year}` : works.ecg.title} />
          <Plate id="img_11" note="detalle de un registro" motif="screens" src={images.ecg02} alt="Electrocardiogramas, detalle" tone="dusk" render="dots" aspect={3.2} seed={17} />
        </div>
      </section>
    </>
  );
}

/* 14 · cierre */
export function End() {
  // T9 · al hacer clic: el cuerpo lleno avanza hacia el vacío y la trama dither de <Restore /> cubre la
  // pantalla; bajo el negro se pasa a la página principal, arriba del todo, con la interfaz restaurada.
  // En la página principal, el cierre espera oculto a que termine el glitch y entonces aparece.
  // Los cuerpos, el mensaje y TRY AGAIN solo existen con la interfaz corrompida, en cualquier página;
  // en modo normal quedan los enlaces y el pie.
  const { ui, route, glitchDone, resetKey, tryAgain } = useUi();
  const [reach, setReach] = useState(false);
  useEffect(() => setReach(false), [resetKey]);
  const waiting = route === 'principal' && !glitchDone;
  const lost = ui === 'corrupted' || ui === 'restoring';
  const onTry = () => {
    if (reach) return;
    setReach(true);
    tryAgain();
  };
  const piece = (
    <>
      <i>wishuwerehere.exe</i>, pieza de <i>Una caricia expandida</i>. {credits.author}, {credits.year}.
    </>
  );
  const dev = `Aplicación desarrollada con ${credits.developer}.`;
  return (
    <footer className={`end ${waiting ? 'is-waiting' : lost ? '' : 'is-quiet'}`} aria-hidden={waiting || undefined}>
      <Glow className="end__glow" />
      <div className="end__center">
        {lost && (
          <>
            <div className={`end__bodies gx ${reach ? 'is-reaching' : ''}`} aria-hidden="true">
              <i className="end__a" />
              <i className="end__b" />
              <GlitchCopy kind="figura">
                <i className="end__a" />
                <i className="end__b" />
              </GlitchCopy>
            </div>
            <Status glitch>
              Unable to restore <span className="px">contact</span>
              <Cursor />
            </Status>
            <div className="gx">
              <Pill tone="light" onClick={onTry}>
                try <span className="px">again</span>
              </Pill>
              <GlitchCopy kind="boton" n={2}>
                <span className="pill pill--light">
                  try <span className="px">again</span>
                </span>
              </GlitchCopy>
            </div>
          </>
        )}
        {/* enlaces secundarios: navegan sin restaurar la interfaz */}
        <nav className="end__links" aria-label="Otras páginas">
          <a href="#/concepto" className="gx">
            Concepto
            <GlitchCopy n={4}>Concepto</GlitchCopy>
          </a>
          <span aria-hidden="true">/</span>
          <a href="#/una-caricia-expandida" className="gx">
            Una caricia expandida
            <GlitchCopy n={7}>Una caricia expandida</GlitchCopy>
          </a>
        </nav>
      </div>
      <div className="end__foot">
        <p className="gx">
          {piece}
          <GlitchCopy n={5}>{piece}</GlitchCopy>
        </p>
        <p className="gx">
          {dev}
          <GlitchCopy n={8}>{dev}</GlitchCopy>
        </p>
        <ul>
          {[...links.social, { label: 'Portfolio de Alfredo', url: links.alfredoPortfolio }].map((s, i) => (
            <li key={s.label}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noopener" className="gx gx--in">
                  {s.label}
                  <GlitchCopy n={3 + i * 4}>{s.label}</GlitchCopy>
                </a>
              ) : (
                <span className="pending gx gx--in">
                  {s.label} [pendiente]
                  <GlitchCopy n={3 + i * 4}>{s.label} [pendiente]</GlitchCopy>
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
