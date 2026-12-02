/* =========================================================================
   CAMPOS ASCII
   Generan los placeholders de imagen: no son fotografías, sino esquemas
   tipográficos del motivo previsto (almohada, sábana, pantallas…), para que
   la composición funcione mientras llegan las imágenes reales.
   ========================================================================= */

export type Motif = 'pillow' | 'sheet' | 'room' | 'screens' | 'latex' | 'phone' | 'installation' | 'cable';

const RAMP = ' .:-=+*#%@';
/** Ancho de avance de Cascadia Code en em. */
export const CHAR_W = 0.586;
export const LINE_H = 1.2;

function hash(x: number, y: number, s: number) {
  let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const sstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const inRect = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
const ecg = (x: number) => {
  const p = ((x * 4) % 1 + 1) % 1;
  if (p > 0.42 && p < 0.46) return -0.09;
  if (p >= 0.46 && p < 0.5) return 0.04;
  if (p > 0.6 && p < 0.7) return -0.02 * Math.sin(((p - 0.6) / 0.1) * Math.PI);
  return 0;
};

/** Devuelve la densidad (0 claro … 1 oscuro) en coordenadas físicas centradas. */
function field(m: Motif, x: number, y: number, aspect: number): number {
  switch (m) {
    case 'pillow': {
      // almohada con la huella de una cabeza que ya no está
      const w = Math.min(0.62, aspect * 0.44);
      const h = w * 0.56;
      const px = x / w,
        py = (y + 0.02) / h;
      const d = Math.pow(Math.pow(Math.abs(px), 4) + Math.pow(Math.abs(py), 4), 0.25);
      const sheet = 0.07 + 0.06 * Math.sin(x * 9 + y * 4 + Math.sin(y * 7) * 1.4);
      if (d >= 1) {
        const shadow = y > 0 && d < 1.14 ? 0.3 * (1 - (d - 1) / 0.14) : 0;
        return sheet + shadow;
      }
      const ix = -0.06 * w,
        iy = -0.02,
        s = 0.2 * w;
      const dx = x - ix,
        dy = y - iy;
      const g = Math.exp(-(dx * dx + dy * dy) / (2 * s * s));
      const shade = (-(dx) * -0.7 + -(dy) * -0.7) * g / (s * s) * 0.012;
      const edge = 0.3 * sstep(0.72, 1, d);
      const ang = Math.atan2(dy, dx);
      const wrinkle = 0.05 * Math.sin(ang * 7 + 1) * sstep(0.2, 0.6, Math.sqrt(dx * dx + dy * dy) / w) * (1 - sstep(0.7, 1, d));
      return 0.12 + edge + 0.16 * g + shade + wrinkle;
    }
    case 'sheet':
      return 0.1 + 0.34 * Math.pow(0.5 + 0.5 * Math.sin(x * 7 + 2.2 * Math.sin(y * 3 + x * 1.5)), 3) + 0.05 * Math.sin(y * 22 + x * 3);
    case 'room': {
      const horizon = 0.16;
      if (y < horizon) {
        if (inRect(x, y, -0.2, -0.42, 0.08, -0.06)) {
          if (Math.abs(x + 0.06) < 0.006 || Math.abs(y + 0.24) < 0.008) return 0.55;
          return 0.0;
        }
        return 0.1;
      }
      const k = (y - horizon) * 0.9;
      if (x > -0.16 + k && x < 0.14 + k * 1.3 && y < 0.5) return 0.03;
      if (x > aspect * 0.18 && y > 0.22) return 0.32 + 0.06 * Math.sin(x * 20 + y * 6);
      return 0.2;
    }
    case 'screens': {
      for (const cx of [-0.28 * aspect, 0.28 * aspect]) {
        const hw = Math.min(0.22 * aspect, 0.34);
        if (inRect(x, y, cx - hw, -0.2, cx + hw, 0.2)) {
          const lx = (x - cx) / hw;
          if (Math.abs(y - ecg(lx + (cx > 0 ? 0.13 : 0))) < 0.012) return 0.02;
          return 0.72;
        }
      }
      return 0.06 + (y > 0.28 ? 0.1 : 0);
    }
    case 'latex': {
      const balls: [number, number, number][] = [
        [-0.34 * aspect, 0.06, 0.17],
        [0.0, 0.08, 0.22],
        [0.32 * aspect, 0.04, 0.16],
      ];
      let f = 0;
      for (const [bx, by, r] of balls) f += (r * r) / ((x - bx) ** 2 + ((y - by) * 1.35) ** 2 + 1e-4);
      if (f > 1) return 0.14 + 0.18 * sstep(1, 3, f) * (y < 0.05 ? 0.4 : 1) + 0.25 * sstep(0, 0.3, y);
      return 0.05 + (y > 0.2 ? 0.12 * (1 - Math.min(1, Math.abs(f - 0.8) * 2)) : 0);
    }
    case 'phone': {
      const hw = 0.2,
        hh = 0.42;
      const cx = Math.abs(x) - (hw - 0.05),
        cy = Math.abs(y) - (hh - 0.05);
      const outside = cx > 0 && cy > 0 ? Math.hypot(cx, cy) > 0.05 : Math.abs(x) > hw || Math.abs(y) > hh;
      if (outside) return 0.05;
      if (Math.abs(x) > hw - 0.022 || Math.abs(y) > hh - 0.03) return 0.78;
      if (y > -0.05 && y < 0.15) {
        const ly = 0.06 + ecg(x / hw + 0.1) * 0.9;
        if (Math.abs(y - ly) < 0.01) return 0.7;
        if (Math.abs(y - 0.14) < 0.004) return 0.3;
      }
      if (y < -0.24 && y > -0.3 && x < 0.04) return 0.55;
      if (Math.abs(y + 0.19) < 0.01 && x < -0.02) return 0.3;
      if (y > 0.22 && y < 0.34) return Math.abs(x) < 0.15 ? 0.18 : 0.03;
      return 0.03;
    }
    case 'installation': {
      const horizon = 0.22;
      if (inRect(x, y, -0.32, -0.36, 0.1, -0.06)) {
        const lx = (x + 0.11) / 0.21;
        if (Math.abs(y + 0.2 - ecg(lx) * 0.8) < 0.01) return 0.03;
        return 0.78;
      }
      if (inRect(x, y, -0.13, 0.0, -0.07, 0.03)) return 0.9;
      const fx = 0.3;
      if (Math.hypot(x - fx, y + 0.06) < 0.05) return 0.62;
      if (Math.abs(x - fx) < 0.055 && y > 0.0 && y < 0.4) return 0.55;
      if (y > horizon) return 0.16;
      return 0.07;
    }
    case 'cable': {
      // dos cables que se cruzan y un sensor sobre la mesa
      const c1 = 0.1 + 0.16 * Math.sin(x * 4 + 0.6);
      const c2 = 0.18 - 0.12 * Math.sin(x * 5 - 0.8);
      if (inRect(x, y, -0.09, 0.02, 0.09, 0.16)) return Math.abs(y - 0.09) < 0.012 ? 0.2 : 0.85;
      if (Math.abs(y - c1) < 0.026 || Math.abs(y - c2) < 0.02) return 0.66;
      if (y > 0.3) return 0.16 + 0.04 * Math.sin(x * 40);
      return 0.07;
    }
  }
}

/** `cw`/`lh`: proporción de cada celda (por defecto, un carácter de Cascadia Code; 1/1 para matrices de puntos). */
export function asciiField(motif: Motif, cols: number, rows: number, seed = 1, cw = CHAR_W, lh = LINE_H): string {
  const aspect = (cols * cw) / (rows * lh);
  const out: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      const x = ((c + 0.5) / cols - 0.5) * aspect;
      const y = (r + 0.5) / rows - 0.5;
      let v = field(motif, x, y, aspect) + (hash(c, r, seed) - 0.5) * 0.11;
      v = Math.max(0, Math.min(0.999, v));
      line += RAMP[Math.floor(v * RAMP.length)];
    }
    out.push(line);
  }
  return out.join('\n');
}

/* =========================================================================
   FORMAS PIXELADAS
   Rasteriza arcos y esquinas redondeadas en celdas cuadradas: la curva suave
   de la referencia editorial, traducida a píxel.
   ========================================================================= */

/**
 * @param aspect ancho / alto del marco
 * @param rTop radio superior en fracciones del ancho (0.5 = arco completo)
 * @param rBottom radio inferior en fracciones del ancho
 * @param cols número de celdas en horizontal
 */
export function pixelShape(aspect: number, rTop: number, rBottom: number, cols = 28): string {
  const c = 1 / cols;
  const toH = (wFrac: number) => wFrac * aspect * 100; // fracción del ancho → % del alto
  const inset = (xc: number, r: number) => {
    if (r <= 0) return 0;
    const dx = Math.min(xc, 1 - xc);
    if (dx >= r) return 0;
    const k = r - dx;
    const raw = r - Math.sqrt(Math.max(0, r * r - k * k));
    return Math.ceil(raw / c - 0.15) * c;
  };
  const top: string[] = [];
  const bottom: string[] = [];
  for (let j = 0; j < cols; j++) {
    const x0 = j * c,
      x1 = (j + 1) * c,
      xc = (x0 + x1) / 2;
    const ti = toH(inset(xc, rTop));
    const bi = 100 - toH(inset(xc, rBottom));
    top.push(`${(x0 * 100).toFixed(3)}% ${ti.toFixed(3)}%`, `${(x1 * 100).toFixed(3)}% ${ti.toFixed(3)}%`);
    bottom.unshift(`${(x1 * 100).toFixed(3)}% ${bi.toFixed(3)}%`, `${(x0 * 100).toFixed(3)}% ${bi.toFixed(3)}%`);
  }
  return `polygon(${[...top, ...bottom].join(', ')})`;
}
