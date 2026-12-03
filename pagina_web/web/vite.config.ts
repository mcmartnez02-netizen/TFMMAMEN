import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run dev`             → servidor local para editar (http://localhost:5173)
// `npm run build:archivos`  → web-lista/: index.html + css + js + fuentes como archivos
//                              separados y sin minificar; se abre con doble clic
// `npm run build:single`    → dist/index.html autocontenido (todo en un archivo)
// `npm run build:embed`     → dist-embed/embed.html autocontenido (gráfica + trackers)
//
// Las carpetas de salida que no son dist/ (web-lista/, dist-embed/) se indican en
// los scripts de package.json, no aquí: Railway (Railpack) toma la primera carpeta
// de salida que encuentre en este archivo para saber qué servir, y debe ser dist/.

/** Script clásico en lugar de módulo: así index.html funciona abierto desde el disco (file://). */
function scriptClasico(): Plugin {
  return {
    name: 'script-clasico',
    enforce: 'post',
    transformIndexHtml(html) {
      return html
        .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/g, '<script defer src="$1"></script>')
        .replace(/<link rel="stylesheet" crossorigin href=/g, '<link rel="stylesheet" href=');
    },
  };
}

export default defineConfig(({ mode }) => {
  const single = mode === 'single' || mode === 'embed';
  if (mode === 'archivos') {
    return {
      base: './',
      plugins: [react(), scriptClasico()],
      build: {
        minify: false,
        cssCodeSplit: false,
        assetsInlineLimit: 0,
        modulePreload: false,
        rollupOptions: {
          output: {
            format: 'iife',
            inlineDynamicImports: true,
            entryFileNames: 'assets/wishuwerehere.js',
            assetFileNames: (a) =>
              /\.(woff2?|ttf|otf)$/.test(a.name ?? '') ? 'assets/fuentes/[name][extname]' : 'assets/[name][extname]',
          },
        },
      },
    };
  }
  return {
    plugins: [react(), ...(single ? [viteSingleFile()] : [])],
    build: {
      ...(single ? { assetsInlineLimit: 100_000_000 } : {}),
      ...(mode === 'embed' ? { rollupOptions: { input: 'embed.html' } } : {}),
    },
  };
});
