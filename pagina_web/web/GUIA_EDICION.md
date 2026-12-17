# Guía para editar textos, imágenes y descargas

Esta guía explica cómo cambiar **los textos de las páginas «Concepto» y «Una caricia expandida»**, **las imágenes** y **los enlaces de descarga** (PDF del TFM y aplicación) sin tocar el diseño ni la estructura de la web.

Solo hacen falta dos archivos:

| Archivo | Qué contiene |
|---|---|
| `src/content/site.ts` | Datos sueltos: créditos, enlaces, cita, fichas técnicas y rutas de las imágenes. **Es el más fácil y el más seguro.** |
| `src/components/Archive.tsx` | Los textos largos de las páginas Concepto y Una caricia expandida. |

Las dos rutas parten de la carpeta `pagina_web/web/`.

---

## 1. Antes de empezar: tres formas de trabajar

**A · Desde la web de GitHub (no hay que instalar nada)**
1. Entra en el repositorio `TFMMAMEN` en GitHub y navega hasta el archivo: `pagina_web` → `web` → `src` → …
2. Pulsa el icono del lápiz (✏️ *Edit this file*), arriba a la derecha.
3. Haz el cambio. Para encontrar un párrafo, usa **Ctrl+F** (Cmd+F en Mac) y busca sus primeras palabras.
4. Pulsa **Commit changes…**, escribe una frase corta que diga qué has cambiado (p. ej. «Cambio texto del concepto») y confirma.
5. La web se vuelve a publicar sola en unos minutos.

Para **subir imágenes o el PDF**: entra en la carpeta (`pagina_web/web/public/img/` o `pagina_web/web/public/docs/`) → **Add file** → **Upload files** → arrastra el archivo → **Commit changes**.

**B · En tu ordenador con VS Code**: edita los mismos archivos. Si Alfredo te ha dejado la web funcionando con `npm run dev`, verás los cambios al guardar en http://localhost:5173. Después Alfredo los publica.

**C · Mandando los cambios a Alfredo**: indica la página, la sección y el texto nuevo. Para las imágenes, cada hueco vacío de la web muestra una etiqueta como `img_08.placeholder`: dile qué foto va en cada `img_XX`.

> **Si algo se rompe** (la web no se actualiza, o una página sale en blanco), casi siempre es una comilla, un paréntesis o una etiqueta que se ha borrado sin querer. Avisa a Alfredo: deshacer el último cambio es inmediato. Consejo: haz los cambios de uno en uno o en grupos pequeños, cada uno con su *commit*.

---

## 2. Qué hay en cada página

| Página | Sección que ves | Dónde se edita |
|---|---|---|
| **Concepto** | «fin de la transmisión / se abre el archivo», foto y botón de descarga de la app | `Archive.tsx` → bloque `Opening` |
| | Dos párrafos sobre las aplicaciones de bienestar | `Archive.tsx` → bloque `Concept` |
| | Créditos de programación y columnas «Captura y registro» / «Visualización y presencia» | `Archive.tsx` → lista `HOW` y bloque `App` |
| | Párrafo «En la exposición…» e imagen de sala | `Archive.tsx` → bloque `Expo` |
| **Una caricia expandida** | Título, párrafos del TFM, botón «descargar pdf» y cita | `Archive.tsx` → bloque `Tfm` (la cita, en `site.ts`) |
| | Las tres obras en columnas (piel / software / señal) | `Archive.tsx` → lista `THREE` |
| | Noli me tangere y Electrocardiogramas, con sus fichas | `Archive.tsx` → bloque `Works` (las fichas, en `site.ts`) |
| **Pie de todas las páginas** | Créditos, redes y portfolio | `site.ts` → `credits` y `links` |

Cada bloque empieza con una línea de comentario que lo identifica, por ejemplo `/* 08 · concepto */` o `/* 11 · TFM */`. Puedes buscarla con Ctrl+F.

---

## 3. Reglas de oro

En los archivos hay dos tipos de texto, y cada uno tiene sus reglas.

### 3.1 Texto entre etiquetas (la mayoría de párrafos de `Archive.tsx`)

Se reconoce porque está entre `<p className="body">` y `</p>`:

```tsx
<p className="body">
  Las aplicaciones de bienestar prometen conocer el cuerpo a través de sus cifras: pasos, horas de sueño, latidos. <i>wishuwerehere.exe</i> surge
  de una relación a distancia y desplaza esa promesa hacia un lugar donde no puede cumplirse.
</p>
```

- **Cambia solo el texto.** Deja tal cual la línea `<p …>` de arriba y la `</p>` de abajo.
- **Los saltos de línea dentro del archivo no se ven en la web**: el texto se recoloca solo. Puedes escribir el párrafo en una sola línea o en varias, da igual.
- Si quieres **un salto de línea visible**, escribe `<br />`. Para un párrafo nuevo, es mejor pedírselo a Alfredo.
- **No uses** los caracteres `{ } < >` como texto normal: el programa los interpreta como código.
- Si ves `{' '}` al final de una línea, es un espacio obligatorio. **Déjalo.**

### 3.2 Texto entre comillas simples (`site.ts` y las listas `HOW` y `THREE`)

Se reconoce porque va entre `'` y termina con una coma:

```ts
k: 'Captura y registro',
t: 'Un sensor mide la frecuencia cardíaca y la envía a la aplicación. …',
```

- Cambia solo lo que hay **dentro** de las comillas. Conserva la comilla de apertura, la de cierre y la coma.
- **Aquí no funcionan las etiquetas** (`<i>`, `<br />`…): saldrían escritas tal cual en la web.
- **No escribas un apóstrofo recto `'` dentro del texto**, porque cierra la frase antes de tiempo. Usa la tipográfica ’ o comillas “ ” « ».
- `null` (sin comillas) significa «todavía no hay dato». Para rellenarlo, cambia `null` por el texto **entre comillas**: `null` → `'2026'`.

### 3.3 Lo que no hay que tocar nunca

- Nada que esté entre llaves `{ … }`, como `{credits.author}` o `{works.noli.title}`: rellenan datos que vienen de `site.ts`.
- Los atributos `className="…"`, `id="…"`, `href="#…"`, `ref=…`, `motif=…`, `tone=…`, `aspect=…`, `seed=…`.
- Las líneas que empiezan por `<section`, `<div`, `export function`, `import`, `const`, `return`.
- Las palabras clave antes de los dos puntos en las listas (`k:`, `t:`, `pending:`, `m:`, `d:`, `href:`).

### 3.4 Títulos duplicados (`<GlitchCopy>`)

Muchos títulos aparecen **dos veces** seguidas. La segunda copia, dentro de `<GlitchCopy>`, es la que se ve en el efecto glitch:

```tsx
<h2 id="tfm-h" className="tfm__title gx gx--fit">
  Una caricia <span className="px">expandida</span>
  <GlitchCopy flip>
    Una caricia <span className="px">expandida</span>
  </GlitchCopy>
</h2>
```

Si cambias el texto, **cámbialo en los dos sitios, idéntico**. `<span className="px">…</span>` pone esa palabra en la tipografía pixelada. Puedes moverla a otra palabra, pero hazlo igual en las dos copias.

---

## 4. Etiquetas de formato que puedes usar

Solo en el texto entre etiquetas (apartado 3.1). Toda etiqueta que se abre se cierra.

| Quieres… | Escribe | Se ve |
|---|---|---|
| Cursiva (títulos de obras) | `<i>Noli me tangere</i>` | *Noli me tangere* |
| Negrita | `<b>importante</b>` | **importante** |
| Énfasis (cursiva con valor de énfasis) | `<em>no</em>` | *no* |
| Salto de línea | `primera línea<br />segunda línea` | dos líneas |
| Enlace a otra web | `<a href="https://ejemplo.com" target="_blank" rel="noopener">texto del enlace</a>` | texto del enlace |

`<br />` lleva la barra antes de `>`, y se escribe así siempre. No añadas `class="…"` ni `style="…"`: si quieres otro aspecto, pídeselo a Alfredo.

---

## 5. Mapa de textos en `src/components/Archive.tsx`

Busca con Ctrl+F las palabras de la columna izquierda.

### Página Concepto

| Busca | Qué es | Notas |
|---|---|---|
| `fin de la transmisión` | Rótulo de arriba | |
| `se abre el archivo` | Frase bajo el rótulo | **Duplicada** (cámbiala en las dos líneas) |
| `es a la vez una aplicación` | Párrafo de presentación | |
| `Descargar la aplicación` | Texto del botón | El enlace se pone en `site.ts` (apartado 8) |
| `Las aplicaciones de bienestar` | Primer párrafo del concepto | |
| `La obra no responde` | Segundo párrafo del concepto | |
| `Captura y registro` | Primera columna de la app (lista `HOW`) | Texto entre comillas (3.2) |
| `Visualización y presencia` | Segunda columna de la app (lista `HOW`) | Texto entre comillas (3.2) |
| `pendiente de documentar` | Notas grises «[… pendiente …]» de esas columnas | Cambia el texto, o déjalo vacío (`pending: '',`) para que la nota desaparezca |
| `En la exposición` | Párrafo de la exposición | |
| `pantalla</span>` / `sensor</span>` / `espectador</span>` | Etiquetas sobre la imagen de sala | Desaparecen solas cuando pones la foto |

### Página Una caricia expandida

| Busca | Qué es | Notas |
|---|---|---|
| `trabajo fin de máster` | Rótulo sobre el título | |
| `Una caricia <span` | Título grande | **Duplicado** (3.4) |
| `investiga las formas de presencia` | Párrafo principal del TFM | |
| `El punto de partida es el dormitorio` | Párrafo secundario | |
| `descargar pdf` | Texto del botón del PDF | El enlace se pone en `site.ts` (apartado 8) |
| `const THREE` | Las tres obras en columnas | `t` = título, `m` = palabra pequeña (piel, software, señal), `d` = descripción. Texto entre comillas (3.2). **No toques `href`** |
| `Instalación escultórica realizada con superficies de látex` | Descripción de Noli me tangere | |
| `Instalación audiovisual que presenta` | Descripción de Electrocardiogramas | Conserva el `{' '}` del final de línea |
| `Ficha técnica` | Rótulos de la ficha (`'Material'`, `'Año'`, `'Dimensiones'`) | Los datos de la ficha van en `site.ts` |

La cita grande se edita en `site.ts` (apartado 6.3), no aquí.

### Pie y cierre (bloque `End`)

| Busca | Qué es |
|---|---|
| `pieza de <i>Una caricia expandida</i>` | Línea de autoría del pie (el nombre y el año salen de `site.ts`) |
| `Aplicación desarrollada con` | Línea de crédito de la app. Va entre comillas inclinadas `` ` ``: cambia las palabras, pero conserva esas comillas y `${credits.developer}` |

El mensaje «Unable to restore contact» y el botón *try again* forman parte de la obra. Si quieres cambiarlos, coméntalo con Alfredo.

---

## 6. `src/content/site.ts` paso a paso

### 6.1 Créditos

```ts
export const credits = {
  author: 'Mamen Carrillo',
  authorRole: 'Diseño, concepto, investigación',
  developer: 'Alfredo Marquina',
  developerRole: 'Programador y desarrollador app',
  year: '2026',
};
```

Cambia el texto entre comillas. Aparece en la página Concepto y en el pie.

### 6.2 Enlaces

```ts
export const links = {
  appDownload: null as string | null,
  tfmPdf: null as string | null,
  alfredoPortfolio: null as string | null,
  social: [
    { label: 'Instagram', url: null as string | null },
    { label: 'Portfolio', url: null as string | null },
  ],
};
```

Cambia **solo** la palabra `null` por la dirección entre comillas. El resto (`as string | null`) se queda igual:

```ts
    { label: 'Instagram', url: 'https://www.instagram.com/tu_usuario/' as string | null },
```

`label` es el texto que se ve en el pie. Mientras un enlace sea `null`, la web muestra «[pendiente]» en gris y el botón no hace nada.

### 6.3 Cita de autoridad (página Una caricia expandida)

```ts
export const quote = {
  text: 'Aquí va la cita, sin comillas' as string | null,
  author: 'Nombre del autor o autora' as string | null,
};
```

No pongas comillas dentro del texto: la web añade “ ” y la raya — sola. Recuerda que no puede haber apóstrofos rectos `'` (3.2).

### 6.4 Fichas técnicas

```ts
noli: { title: 'Noli me tangere', material: 'Látex y mecanismo de respiración', year: '2026', dimensions: '120 × 80 × 40 cm' as string | null },
```

`null` → `'texto'`. Lo que siga en `null` aparece como «[pendiente]».

### 6.5 Imágenes

Ver el apartado 7.

> **No toques** nada a partir de `export const affect` (los datos de distancia y encuentros) ni los comentarios del final.

---

## 7. Imágenes

1. **Prepara la foto**: JPG o WEBP, idealmente de unos 2000–2500 px de ancho y menos de 1 MB.
2. **Ponle un nombre sencillo**: minúsculas, sin espacios, sin tildes ni ñ. Por ejemplo `noli-01.jpg`, `sala-montaje.jpg`.
3. **Súbela** a la carpeta `pagina_web/web/public/img/`. Dentro verás un archivo `.gitkeep`: sirve para que la carpeta exista, **no lo borres**.
4. **Escribe la ruta en `site.ts`**, en `images`, **sin barra al principio**:

```ts
  noli01: 'img/noli-01.jpg' as string | null,
```

✅ `'img/noli-01.jpg'` ❌ `'/img/noli-01.jpg'` (con la barra no funcionaría la versión que se abre con doble clic desde el ordenador).

El nombre debe coincidir **exactamente**, incluidas mayúsculas y extensión: `Foto.JPG` y `foto.jpg` son archivos distintos.

### Dónde aparece cada imagen

La foto se **recorta para llenar el marco** sin deformarse, así que conviene que lo importante esté hacia el centro.

| Nombre en `site.ts` | Etiqueta en la web | Dónde | Forma del marco |
|---|---|---|---|
| `hero` | img_01 | Portada (página principal) | Pantalla completa |
| `archivo` | img_02 | Concepto, junto a «Descargar la aplicación» | Casi cuadrada |
| `concepto` | img_03 | Concepto, junto a los párrafos | Vertical |
| `app` | img_04 | Concepto, sobre las columnas de la app | Muy apaisada (≈ 2,5 : 1) |
| `exposicion` | img_05 | Concepto, montaje en sala | Muy apaisada (≈ 2,3 : 1) |
| `glitch` | img_07 | Página principal, secuencia glitch | 4 : 3 |
| `noli01` | img_08 | Noli me tangere, vista general | Horizontal (≈ 1,6 : 1) |
| `noli02` | img_09 | Noli me tangere, detalle | Franja estrecha (≈ 3,2 : 1) |
| `ecg01` | img_10 | Electrocardiogramas, vista general | Horizontal (≈ 1,6 : 1) |
| `ecg02` | img_11 | Electrocardiogramas, detalle | Franja estrecha (≈ 3,2 : 1) |

### Opcional: descripción y pie de foto

En `Archive.tsx`, cada imagen es una línea que empieza por `<Plate id="img_XX" …`. Puedes cambiar dos cosas, siempre dentro de sus comillas:
- `alt="…"`: describe la foto para personas ciegas y buscadores. Conviene ajustarla a la foto real.
- `note="…"`: el texto del hueco provisional. Deja de verse cuando hay foto, así que no hace falta cambiarlo.

---

## 8. PDF del TFM y descarga de la aplicación

Los botones «descargar pdf» y «Descargar la aplicación» ya están preparados: se activan solos en cuanto tienen un enlace.

**Opción recomendada: el archivo dentro de la web**
1. Ponle un nombre sencillo, como a las imágenes: `una-caricia-expandida.pdf`.
2. Súbelo a la carpeta `pagina_web/web/public/docs/` (ya existe).
3. En `site.ts`:

```ts
  tfmPdf: 'docs/una-caricia-expandida.pdf' as string | null,
```

Al pulsar el botón, el PDF se descarga con ese nombre.

**Opción alternativa: un enlace externo** (Google Drive, Dropbox…). Pega la dirección completa: `tfmPdf: 'https://…' as string | null,`. En este caso el navegador **abre** el archivo en otra página en vez de descargarlo directamente. Si el archivo pesa mucho (más de unos 50 MB), es mejor esta opción.

Para la aplicación funciona igual, con `appDownload`.

**Cambiar el texto del botón** (en `Archive.tsx`): cambia el texto entre `<Pill …>` y `</Pill>`.

```tsx
<Pill href={links.tfmPdf} tone="light" download pending="pdf pendiente">
  descargar pdf
</Pill>
```

`pending="…"` es la nota que se ve **mientras no hay archivo**. Cuando pones el enlace, desaparece.

---

## 9. Lista de comprobación antes de guardar

- [ ] Cada texto entre comillas tiene su comilla de cierre y su coma.
- [ ] No hay apóstrofos rectos `'` dentro de esos textos.
- [ ] Cada `<i>`, `<b>`, `<em>` o `<a>` tiene su cierre `</i>`, `</b>`, `</em>` o `</a>`. `<br />` lleva barra.
- [ ] Los títulos duplicados (`<GlitchCopy>`) son idénticos en las dos copias.
- [ ] Las rutas de imágenes y PDF no empiezan por `/` y coinciden con el nombre exacto del archivo subido.
- [ ] No has borrado ninguna línea con `<section`, `<div`, `{`, `}` o `className`.

Si después de guardar la web no se actualiza en unos minutos, o una página sale en blanco, avisa a Alfredo con el texto que has cambiado.
