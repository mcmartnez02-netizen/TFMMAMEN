import { useCallback, useEffect, useMemo, useState } from 'react';
import { Hero, Intro, Nav } from './components/Top';
import { HeartRateSection } from './components/HeartRate';
import { Trackers } from './components/Trackers';
import { Glitch } from './components/Glitch';
import { Veil } from './components/Veil';
import { Loader } from './components/Loader';
import { Restore } from './components/Restore';
import { App as AppSec, Concept, End, Expo, Opening, Tfm, Three, Works } from './components/Archive';
import { loadBundledDataset, type HRDataset } from './lib/heartrate';
import { isRouteHash, routeFromHash, UiContext, type Route, type UiState } from './lib/ui';

const bundled = loadBundledDataset();

/* Página 01 · principal: hero, explicación, gráfica, trackers, glitch */
function Principal({ ds, setDs }: { ds: HRDataset | null; setDs: (d: HRDataset | null) => void }) {
  return (
    <>
      <Hero />
      <Intro />
      <HeartRateSection ds={ds} setDs={setDs} />
      <Trackers />
      <Glitch />
      <Veil />
    </>
  );
}

/* Página 02 · concepto: documentación, funcionamiento de la app y exposición */
function Concepto() {
  return (
    <>
      <h1 className="sr-only">Concepto</h1>
      <Opening />
      <Concept />
      <AppSec />
      <Expo />
    </>
  );
}

/* Página 03 · Una caricia expandida: el proyecto general y las otras dos obras */
function Caricia() {
  return (
    <>
      <h1 className="sr-only">Una caricia expandida</h1>
      <Tfm />
      <Three />
      <Works />
    </>
  );
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => routeFromHash(location.hash));
  const [ui, setUi] = useState<UiState>('normal');
  const [glitchDone, setGlitchDone] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [introLeaving, setIntroLeaving] = useState(false);
  // cada reproducción de la introducción tiene su propia clave: así el logo
  // animado se monta una sola vez por entrada y nunca se duplica
  const [introRun, setIntroRun] = useState(0);

  // gráfica principal: un archivo cargado a mano > el registro empaquetado
  // (la conexión en vivo con la API llegará con la gráfica principal; los
  // trackers ya leen sus stats de la API: src/lib/stats.ts)
  const [fileDs, setFileDs] = useState<HRDataset | null>(null);
  const ds = fileDs ?? bundled;

  // estado visual global
  useEffect(() => {
    document.documentElement.dataset.ui = ui;
  }, [ui]);

  // introducción: bloquea el scroll solo mientras se ve la pantalla magenta
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('is-intro', !introLeaving);
    return () => root.classList.remove('is-intro');
  }, [introLeaving]);

  // navegación entre vistas por hash; las anclas internas ("#noli") solo desplazan
  useEffect(() => {
    const onHash = () => {
      const h = location.hash;
      if (isRouteHash(h)) {
        const next = routeFromHash(h);
        if (next !== route) {
          window.scrollTo({ top: 0, behavior: 'auto' });
          // al volver a la página principal desde Concepto o Una caricia expandida,
          // se reproduce de nuevo la introducción del logotipo (sin tocar datos ni estado)
          if (next === 'principal') {
            setIntroLeaving(false);
            setIntroDone(false);
            setIntroRun((n) => n + 1);
          }
          setRoute(next);
        }
        return;
      }
      const el = document.getElementById(decodeURIComponent(h.slice(1)));
      if (el) el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      // el hash vuelve a ser el de la vista, para que atrás/adelante sigan funcionando entre páginas
      const back = route === 'principal' ? '#/' : route === 'concepto' ? '#/concepto' : '#/una-caricia-expandida';
      history.replaceState(null, '', back);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [route]);

  // las anclas internas desplazan sin crear entradas en el historial
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const h = a.getAttribute('href') ?? '';
      if (isRouteHash(h)) return;
      const el = document.getElementById(decodeURIComponent(h.slice(1)));
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      if (el.tabIndex < 0 && !/^(A|BUTTON|INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const leave = useCallback(() => setIntroLeaving(true), []);
  const finish = useCallback(() => setIntroDone(true), []);
  const value = useMemo(() => ({ ui, setUi, route, introDone: introLeaving, glitchDone, setGlitchDone }), [ui, route, introLeaving, glitchDone]);

  return (
    <UiContext.Provider value={value}>
      {!introDone && <Loader key={introRun} onLeave={leave} onDone={finish} />}
      <a className="skip" href="#contenido">
        Saltar al contenido
      </a>
      <Nav />
      <main id="contenido" key={route} className={`view view--${route}`}>
        {route === 'principal' && <Principal ds={ds} setDs={setFileDs} />}
        {route === 'concepto' && <Concepto />}
        {route === 'caricia' && <Caricia />}
      </main>
      <End />
      <Restore />
    </UiContext.Provider>
  );
}
