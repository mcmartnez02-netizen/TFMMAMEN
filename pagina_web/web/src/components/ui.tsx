import type { ReactNode } from 'react';
import { useInView } from '../lib/hooks';

/** Aparición discreta al entrar en pantalla (desactivada con movimiento reducido). */
export function Reveal({ children, className = '', as: Tag = 'div', delay = 0 }: { children: ReactNode; className?: string; as?: 'div' | 'section' | 'article' | 'header'; delay?: number }) {
  const [ref, seen] = useInView<HTMLDivElement>(0.15);
  return (
    <Tag ref={ref as never} className={`reveal ${seen ? 'is-in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </Tag>
  );
}

/** Botón / enlace con esquinas pixeladas. Sin `href`, se muestra como pendiente. */
export function PxButton({ href, children, variant = 'solid', pending, download, external }: { href?: string | null; children: ReactNode; variant?: 'solid' | 'line'; pending?: string; download?: boolean; external?: boolean }) {
  if (!href) {
    return (
      <span className={`pxbtn pxbtn--${variant} is-pending`} aria-disabled="true">
        <span className="pxbtn__in">
          {children}
          {pending && <small className="pxbtn__pending">{pending}</small>}
        </span>
      </span>
    );
  }
  return (
    <a className={`pxbtn pxbtn--${variant}`} href={href} {...(download ? { download: '' } : {})} {...(external ? { target: '_blank', rel: 'noopener' } : {})}>
      <span className="pxbtn__in">{children}</span>
    </a>
  );
}

export type Category = 'A' | 'B' | 'C';
export const CATEGORY: Record<Category, { name: string; glyph: string; rule: string }> = {
  A: { name: 'medido', glyph: '■', rule: 'lo registra un sensor' },
  B: { name: 'derivado', glyph: '◩', rule: 'se calcula a partir de A con una regla explícita' },
  C: { name: 'simbólico', glyph: '□', rule: 'no se puede medir: necesita un dato introducido a mano o permanece vacío' },
};
