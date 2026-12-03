/// <reference types="vite/client" />

/** Variables de entorno de la web (ver web/.env.example). */
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  readonly VITE_API_USER?: string;
  readonly VITE_API_PASSWORD?: string;
  readonly VITE_API_RUN_ID?: string;
  readonly VITE_API_STATS_POLL_MS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
