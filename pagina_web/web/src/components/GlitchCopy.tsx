import { Children, cloneElement, isValidElement, useEffect, useRef, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import { useReducedMotion, useUi } from '../lib/ui';

/* =========================================================================
   GLITCH DE RECORTES (Jhey, CodePen)
   Pasado de references/graph_mockups/glitch-variantes.html, variante 2.

   Una copia teñida del elemento (turquesa con sombra naranja) lo tapa con el
   fondo magenta y se recorta en 7 polígonos que se desplazan de lado, en un
   ciclo de 2 s sin pausas. Los estilos están en styles/v12.css.

   Uso: la copia va dentro del elemento, que lleva la clase .gx:

     <h2 className="titulo gx">
       Texto
       <GlitchCopy flip>Texto</GlitchCopy>
     </h2>

   Solo existe con la interfaz corrompida (y hasta que TRY AGAIN la
   restaura). En modo normal, o con movimiento reducido, no se dibuja nada.
   ========================================================================= */

/**
 * - `texto`:  letras teñidas (títulos, frases, enlaces).
 * - `figura`: silueta de un solo color, con el filtro #gx-tinte (gráficas, cuerpos).
 * - `boton`:  píldora turquesa con el texto en negro.
 */
type Kind = 'texto' | 'figura' | 'boton';

interface Props {
  children: ReactNode;
  kind?: Kind;
  /** desfase dentro del ciclo, para que las piezas vecinas no vayan a la vez */
  n?: number;
  /** voltea algunas letras de la copia (solo títulos) */
  flip?: boolean;
}

export function GlitchCopy(props: Props) {
  const { ui } = useUi();
  const reduced = useReducedMotion();
  return (ui === 'corrupted' || ui === 'restoring') && !reduced ? <Copy {...props} /> : null;
}

function Copy({ children, kind = 'texto', n = 0, flip = false }: Props) {
  const ref = useRef<HTMLElement>(null);

  // fuera de la pantalla, la copia se para: hay decenas en la página
  useEffect(() => {
    const el = ref.current;
    const host = el?.parentElement;
    if (!el || !host) return;
    const io = new IntersectionObserver(([e]) => el.classList.toggle('is-live', e.isIntersecting), { rootMargin: '80px' });
    io.observe(host);
    return () => io.disconnect();
  }, []);

  const Tag = (kind === 'figura' ? 'div' : 'span') as 'span';
  return (
    <Tag ref={ref} className={`gx__copy gx__copy--${kind}`} style={{ '--gx-n': n } as CSSProperties} aria-hidden="true">
      {flip ? flipLetters(children, { i: 0 }) : children}
    </Tag>
  );
}

/** Como en la referencia: la 2.ª y la 5.ª letra, en vertical; la 3.ª, la 6.ª y la 7.ª, en ambos ejes. */
const FLIP: Record<number, string> = { 1: 'gx__l gx__l--v', 2: 'gx__l gx__l--vh', 4: 'gx__l gx__l--v', 5: 'gx__l gx__l--vh', 6: 'gx__l gx__l--vh' };

/** Recorre el contenido sin perder sus etiquetas; `c` lleva la cuenta de letras, sin espacios. */
function flipLetters(node: ReactNode, c: { i: number }): ReactNode {
  return Children.map(node, (child) => {
    if (typeof child === 'string' || typeof child === 'number')
      return [...String(child)].map((ch, k) => {
        const cls = /\s/.test(ch) ? undefined : FLIP[c.i++];
        return cls ? (
          <span key={k} className={cls}>
            {ch}
          </span>
        ) : (
          ch
        );
      });
    if (isValidElement(child)) {
      const el = child as ReactElement<{ children?: ReactNode }>;
      return el.props.children == null ? el : cloneElement(el, undefined, flipLetters(el.props.children, c));
    }
    return child;
  });
}

/** Filtro de las figuras: deja su silueta en un solo color. Va una vez en la página (App.tsx). */
export function GlitchDefs() {
  return (
    <svg className="gx-defs" aria-hidden="true" focusable="false">
      <filter id="gx-tinte" colorInterpolationFilters="sRGB">
        <feFlood className="gx-defs__tinte" />
        <feComposite in2="SourceAlpha" operator="in" />
      </filter>
    </svg>
  );
}
