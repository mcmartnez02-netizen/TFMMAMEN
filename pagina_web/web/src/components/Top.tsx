import { useEffect, useState } from 'react';
import { credits, images } from '../content/site';
import { useScrollVar } from '../lib/motion';
import { GlitchCopy } from './GlitchCopy';
import { Cursor, LineBundle, Logo, Plate, Status, Ticks } from './visuals';
import { ROUTES, useUi } from '../lib/ui';

/** wish·u·were·here.exe: "u" (tú) y "here" (aquí) en píxel. */
export function ExeTitle({ as: Tag = 'h1', cursor = false, className = '' }: { as?: 'h1' | 'h2' | 'p'; cursor?: boolean; className?: string }) {
  const text = (
    <>
      wish<span className="exe__p">u</span>were<span className="exe__p">here</span>.exe
      {cursor && <Cursor />}
    </>
  );
  return (
    <Tag className={`exe gx gx--fit ${className}`} aria-label="wishuwerehere.exe">
      <span aria-hidden="true">{text}</span>
      <GlitchCopy flip>{text}</GlitchCopy>
    </Tag>
  );
}

export function Nav() {
  const { route } = useUi();
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  return (
    <header className={`nav ${scrolled ? 'is-scrolled' : ''}`}>
      <a className="nav__logo glass" href="#/" aria-label="wishuwerehere.exe · página principal">
        <Logo h={18} title="" />
      </a>
      <nav className="nav__links" aria-label="Páginas">
        {ROUTES.map((r) => (
          <a key={r.id} href={r.hash} aria-current={route === r.id ? 'page' : undefined}>
            {r.label}
          </a>
        ))}
      </nav>
      <p className="nav__rec" aria-hidden="true">
        <span className="nav__recdot" /> rec
      </p>
    </header>
  );
}

export function Hero() {
  // T1 · al cargar: el haz gira y crece; al hacer scroll sigue girando despacio
  const ref = useScrollVar<HTMLElement>('through', undefined, 0.5);
  // fase 5 de la introducción: el hero se queda fijo y se disuelve en el fondo de la sección siguiente
  const wrap = useScrollVar<HTMLDivElement>('pinned', (p, el) => el.style.setProperty('--hp', p.toFixed(4)), 0);
  return (
    <div ref={wrap} className="hero-wrap">
      <section ref={ref} id="inicio" className="hero" aria-label="Portada">
        <Plate id="img_01" note="fotografía de portada" motif="pillow" src={images.hero} alt="Almohada con la huella de una cabeza ausente" tone="fog" cols={170} seed={3} className="hero__plate" />
        <div className="hero__bundle-wrap" aria-hidden="true">
          <LineBundle className="hero__bundle" />
        </div>
        <div className="hero__top">
          <p className="hero__author">{credits.author}</p>
        </div>
        <div className="hero__bottom">
          <ExeTitle cursor className="hero__title" />
          <div className="hero__row">
            <p className="hero__sub">Un registro imposible.</p>
            <p className="hero__year">{credits.year}</p>
          </div>
        </div>
        <Ticks n={7} className="hero__tk hero__tk--l" />
        <Ticks n={7} className="hero__tk hero__tk--r" />
        <i className="hero__dissolve" aria-hidden="true" />
      </section>
    </div>
  );
}

export function Intro() {
  // T2 · acercarse sin tocarse: los dos cuerpos del logo avanzan con el scroll y se detienen antes de encontrarse
  const ref = useScrollVar<HTMLElement>('through', undefined, 0.6);
  return (
    <section ref={ref} className="intro" aria-labelledby="intro-h">
      <div className="intro__bodies" aria-hidden="true">
        <i className="intro__a" />
        <i className="intro__b" />
      </div>
      <div className="intro__body">
        <ExeTitle as="h2" className="intro__title" />
        <p id="intro-h" className="intro__text">
          Web interactiva que intenta registrar la ausencia de un cuerpo amado mediante los mismos procedimientos que empleamos para monitorizar nuestro
          propio cuerpo.
        </p>
      </div>
      <Status className="intro__status">
        Monitoring absence<span className="dots-anim" aria-hidden="true" />
      </Status>
    </section>
  );
}
