/* =========================================================================
   CONTENIDO EDITABLE
   `null` = recurso pendiente. La web muestra un placeholder identificado o un
   botón desactivado hasta que se rellene aquí. No se inventa ningún enlace.
   ========================================================================= */

export const credits = {
  author: 'Mamen Carrillo',
  authorRole: 'Diseño, concepto, investigación',
  developer: 'Alfredo Marquina',
  developerRole: 'Programador y desarrollador app',
  year: '2026',
};

export const links = {
  /** Archivo de descarga de la aplicación. */
  appDownload: null as string | null,
  /** PDF del trabajo fin de máster. */
  tfmPdf: null as string | null,
  alfredoPortfolio: null as string | null,
  social: [
    { label: 'Instagram', url: null as string | null },
    { label: 'Portfolio', url: null as string | null },
  ],
};

/** Cita de autoridad de la sección TFM. Se muestra como pendiente mientras sea null. */
export const quote = {
  text: null as string | null,
  author: null as string | null,
};

/** Imágenes: rutas en /public (p. ej. '/img/hero.jpg'). */
export const images = {
  hero: null as string | null,
  archivo: null as string | null,
  concepto: null as string | null,
  app: null as string | null,
  exposicion: null as string | null,
  glitch: null as string | null,
  noli01: null as string | null,
  noli02: null as string | null,
  ecg01: null as string | null,
  ecg02: null as string | null,
};

/** Fichas técnicas. Lo que no se ha documentado queda en null. */
export const works = {
  noli: { title: 'Noli me tangere', material: 'Látex y mecanismo de respiración', year: '2026', dimensions: null as string | null },
  ecg: { title: 'Electrocardiogramas', material: 'Instalación audiovisual, dos pantallas', year: null as string | null, dimensions: null as string | null },
};

/**
 * Datos introducidos a mano (categoría C). Nunca se calculan solos.
 * encuentros: lista de encuentros físicos con inicio y fin, 'AAAA-MM-DDTHH:MM'.
 */
export const affect = {
  encounters: [] as { start: string; end: string }[],
  /** KM distancia: simbólico, siempre 477 km en modo normal (vacío en modo glitch). */
  distanceKm: 477 as number | null,
  cities: [null, null] as [string | null, string | null],
};

/*
 * Conexión con la API: ya no se configura aquí. Dirección, usuario,
 * contraseña y run van en variables de entorno (web/.env.local; plantilla
 * en web/.env.example). Ver src/lib/api.ts.
 */
