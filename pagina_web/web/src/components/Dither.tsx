import { useEffect, useRef } from 'react';

/* =========================================================================
   TRAMA DITHER
   Una superficie de celdas de píxel que aparece y desaparece siguiendo una
   matriz de Bayer 8 × 8 (el tramado ordenado de las primeras imágenes de
   internet), con un poco de grano para que el frente no sea una línea.
   Monocroma: un solo color de tinta sobre lo que haya debajo.
   ========================================================================= */

const BAYER = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];
const grain = (c: number, r: number) => {
  const x = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * Densidad de la trama para un progreso p (0–1):
 * 0 → 0,5 la tinta se acumula de abajo arriba (la imagen se descompone),
 * 0,5 → 1 se retira de arriba abajo (la nueva superficie se reconstruye).
 */
export function ditherDensity(p: number, yn: number) {
  const c = (v: number) => Math.max(0, Math.min(1, v));
  if (p < 0.5) return c((p / 0.5) * 1.5 - (1 - yn) * 0.5);
  return c(1 - (((p - 0.5) / 0.5) * 1.5 - yn * 0.5));
}

export function DitherCanvas({ p, cell = 6, className = '' }: { p: number; cell?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pRef = useRef(p);
  pRef.current = p;

  const draw = () => {
    const cv = ref.current;
    if (!cv) return;
    const w = cv.clientWidth,
      h = cv.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const pp = pRef.current;
    if (pp <= 0 || pp >= 1) return;
    ctx.fillStyle = getComputedStyle(cv).color || '#1f1e23';
    const cols = Math.ceil(w / cell),
      rows = Math.ceil(h / cell);
    ctx.beginPath();
    for (let r = 0; r < rows; r++) {
      const d = ditherDensity(pp, r / rows);
      if (d <= 0) continue;
      // densidad completa: la fila entera (con el grano, algún umbral pasa de 1 y dejaría huecos en el negro)
      if (d >= 1) {
        ctx.rect(0, r * cell, cols * cell, cell);
        continue;
      }
      for (let c = 0; c < cols; c++) {
        const th = (BAYER[r & 7][c & 7] + 0.5) / 64 + (grain(c, r) - 0.5) * 0.14;
        if (th < d) ctx.rect(c * cell, r * cell, cell, cell);
      }
    }
    ctx.fill();
  };

  useEffect(() => {
    draw();
  });
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ro = new ResizeObserver(() => draw());
    ro.observe(cv);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={ref} className={`dither ${className}`} aria-hidden="true" />;
}
