# wishuwerehere.exe FINAL

Web construida sobre el wireframe de Mamen Carrillo. React + TypeScript + Vite.
Este código es la versión publicada como «wishuwerehere.exe FINAL».

```bash
npm install
npm run dev              # servidor local para editar: http://localhost:5173
npm run build:archivos   # web-lista/: index.html + style.css + wishuwerehere.js + fuentes, sin minificar
npm run build:single     # dist/index.html: todo en un único archivo
```

Requiere Node.js 18 o superior.

| Qué | Dónde |
|---|---|
| Guía para editar textos, imágenes y descargas (para Mamen, sin conocimientos técnicos) | `GUIA_EDICION.md` |
| Autoría, enlaces (app, PDF del TFM, redes, portfolio de Alfredo), cita de autoridad, imágenes, fichas técnicas, encuentros y distancia | `src/content/site.ts` |
| Gráfica principal en vivo: escala de tiempo, retardo y frecuencia de sondeo | `src/lib/live.ts` (constantes del principio) |
| Conexión con la API | `.env.local` (plantilla en `.env.example`) |
| Estilos | `src/styles/site.css` (paleta y secciones), `data.css` (gráfica) |

Las imágenes `img_01`…`img_11` son placeholders (ASCII o matriz de puntos sobre campo desenfocado). Se sustituyen poniendo la ruta en `images`.

## Correcciones (v2 con transiciones · correcciones)

- Tres vistas por hash: `#/` principal, `#/concepto`, `#/una-caricia-expandida` (`src/App.tsx`, `src/lib/ui.ts`).
- Estados de la interfaz en `<html data-ui>`: `normal`, `glitching`, `corrupted`, `restoring` (`src/lib/ui.ts`, estilos en `src/styles/v6.css` y `v7.css`).
- Logo de dos círculos y logo animado con dither (`src/components/visuals.tsx`), introducción magenta (`src/components/Loader.tsx`).
- Gráfica sin datos con "waiting for signal" (`src/components/HeartRate.tsx`).
- API preparada sin conectar: rellena `api.url` en `src/content/site.ts` y adapta `adaptApiPayload` en `src/lib/api.ts` cuando haya documentación.
- Glitch con los dos mensajes de reparación (`src/components/Glitch.tsx`).
- Títulos de trackers intervenidos (`GlitchTitle` en `src/components/Trackers.tsx`).
- Todos los estilos nuevos están en `src/styles/v6.css`, cargado después de los demás.

## Segunda ronda de correcciones

- Estados globales: `normal`, `glitching`, `corrupted`, `restoring` (`src/lib/ui.ts`). TRY AGAIN restaura todo, trackers incluidos.
- Intro y cierre: los dos cuerpos son círculos rosa y negro, como el logotipo.
- Glitch: imagen a pantalla completa; los dos mensajes se escriben y se borran (backspace) en el centro; después solo "Unable to restore contact." (`src/components/Glitch.tsx`).
- Transición hacia TRY AGAIN y restauración con trama dither (`src/components/Dither.tsx`, `Veil.tsx`, `Restore.tsx`).
- Enlaces secundarios Concepto / Una caricia expandida bajo TRY AGAIN: navegan sin restaurar.
- Estado corrompido más marcado y legible (Poppins 400/600 sobre magenta): estilos en `src/styles/v7.css`.

## Correcciones 3 · animación y timing

1. **La intro del logo vuelve.** Se ve al entrar por primera vez y cada vez que se vuelve a Principal desde Concepto o Una caricia expandida, ya sea por el menú o por el logo (`introRun` en `App.tsx`). No se repite al hacer scroll. No reinicia ni los datos ni el estado: si la web estaba CORRUPTED, sigue así al terminar la intro. Con movimiento reducido dura 0,7 s. Es independiente del dither de TRY AGAIN.
2. **Frases de los trackers** (incluida "For a moment, I can rest…").
   - Ahora aparecen letra a letra con `RevealPhrase` en `Trackers.tsx`, a 70 ms por letra con pausas en los signos de puntuación.
   - Al terminar quedan completas y estables.
   - Cortan solo entre palabras.
   - El glitch es una vibración de 1–1,5 px en la letra recién escrita y una duplicación momentánea de una letra.
   - En estado corrupto, los títulos de los trackers tienen ráfagas de glitch algo más largas.
3. **Ritmo ≈ +12 %** (`src/styles/v8.css` y constantes en Loader, visuals, Glitch, Restore y Archive).
   - Cambian la intro, el fundido del hero, el bundle, la respiración, el cambio de fondo, la secuencia del glitch (escritura, pausas y fundido final), el dither (recorrido más largo), la restauración, las entradas de Concepto y el cierre.
   - No cambian el hover, la navegación, la gráfica ni la carga de datos.

### Ajuste · intro al abrir la web
La intro también se ve al abrir la página por primera vez, sea cual sea la página de entrada. Antes podía consumirse en segundo plano: con la pestaña oculta, la web incrustada fuera de pantalla o las tipografías aún cargando. Ahora `Loader.tsx` espera, quieta en el primer fotograma (`.loader.is-waiting`), hasta que se cumplen tres condiciones:
- la pestaña está visible;
- la web está dentro de la pantalla (IntersectionObserver);
- las tipografías están cargadas (máximo 1,5 s).

Además, el clic o la tecla para saltarla solo cuentan a partir de 1,2 s, para que el primer clic que da foco a la página no la salte por accidente.

### Ajuste · glitch y TRY AGAIN
Estilos en `src/styles/v10.css`.
1. **El glitch no se puede saltar.** Al llegar a la sección, la página se ajusta a ella y el scroll queda bloqueado (rueda, táctil, teclado y barra) hasta que termina la secuencia. La sección ocupa una sola pantalla: el scroll ya no empuja la secuencia, solo avanza el reloj (`src/components/Glitch.tsx`).
2. **TRY AGAIN aparece al terminar.** El mensaje final se apaga y la página pasa, sin que se note, al cierre. Allí aparecen uno tras otro los dos cuerpos, «Unable to restore contact», el botón *try again*, los enlaces y el pie. La trama de cuadrados negros entre el glitch y el cierre (Veil) se ha quitado: ahora solo se ve al pulsar TRY AGAIN.
3. **Vuelta arriba bajo el negro.** La trama de TRY AGAIN tiene tres partes (`src/components/Restore.tsx`):
   - entrada;
   - negro sostenido (750 ms): mientras dura, la página vuelve arriba y la interfaz se restaura;
   - salida: quien visita ya está arriba.
4. **Las gráficas se reinician.** Tras TRY AGAIN, las frases y las gráficas de los trackers vuelven a su estado inicial y se animan de nuevo al bajar. El glitch también se rearma.

## Gráfica principal en vivo
Estilos en `src/styles/v11.css`; diseño de partida en `references/graph_mockups/46-pulso-en-vivo.html`.
1. **Latidos en tiempo real.** La gráfica lee de la API los últimos 5 minutos y después pregunta cada 1,5 s. La línea avanza sin parar, con 5 s de retardo para que no dé saltos (`src/lib/live.ts`).
2. **Escala fija de 40 a 190 bpm** y línea discontinua con la media de las lecturas en pantalla. Los huecos sin señal se quedan en blanco y no cuentan para la media.
3. **Sin señal** aparece «waiting for signal». En el estado corrompido también, y se deja de preguntar a la API hasta TRY AGAIN.
4. **Se quita la carga de archivos** CSV/JSON, la tabla de lecturas y la carpeta `src/data/registros/`.
5. **Horas de los trackers.** La API da las horas en UTC y se leían como locales; ahora coinciden con el reloj de quien visita.

## Glitch de recortes en el estado corrompido
Estilos en `src/styles/v12.css`; diseño de partida: variante 2 (Jhey, CodePen) de `references/graph_mockups/glitch-variantes.html`, con sus colores originales.
1. **Cómo funciona.** `GlitchCopy` (`src/components/GlitchCopy.tsx`) pone encima de cada pieza una copia turquesa con sombra naranja, que se recorta en franjas y se desplaza de lado. El ciclo dura 2 s, es continuo y va desfasado entre piezas. En los títulos, la copia lleva algunas letras volteadas.
2. **Cuándo.** Solo con la interfaz corrompida, en las tres páginas, hasta que TRY AGAIN la restaura. Las piezas que no están en pantalla se paran.
3. **Dónde.** Títulos, frases de los trackers, la frase gigante «I can almost feel you», la cita de autoridad, gráfica principal, gráficas de los trackers con su valor y todo el cierre, pie incluido. Los párrafos, las reglas y los metadatos se quedan quietos.
4. **Movimiento reducido.** No hay copias.

Para cambiar los colores: `--gx-acento` y `--gx-sombra`, al principio de `v12.css`. Para el recorrido lateral: `--gx-x`.

## Ajuste · intro y cierre entre páginas
1. **La intro se ve una sola vez**, al abrir la web, sea cual sea la página de entrada. Volver a Principal desde Concepto o Una caricia expandida ya no la repite (sustituye al punto 1 de «Correcciones 3»). Al recargar la página sí se vuelve a ver.
2. **TRY AGAIN solo en modo glitch.** Los dos cuerpos, «Unable to restore contact» y el botón solo aparecen con la interfaz corrompida, en cualquiera de las tres páginas. En modo normal, el cierre de Concepto y Una caricia expandida queda en los enlaces y el pie, sin ocupar una pantalla entera.
3. **TRY AGAIN lleva a Principal.** Pulsado desde otra página, el cambio se hace bajo el negro de la trama (`onBlack` en `src/App.tsx`). El botón «atrás» del navegador vuelve a la página anterior.
