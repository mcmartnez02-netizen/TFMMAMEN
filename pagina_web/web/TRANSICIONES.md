# Transiciones para Readymag · wishuwerehere.exe v2 (paleta gris y rosa eléctrico)

Todas usan solo los cuatro tipos de acción de Readymag (Move, Opacity, Rotate, Scale)
y sus disparadores (On Scroll, On Hover, On Click, On Load), con varios pasos por animación.

| # | Dónde | Disparador | Widgets | Pasos |
|---|---|---|---|---|
| T1 | Hero | On Load + On Scroll | Imagen SVG del haz de líneas rosa (#FF2E74) | Load: Opacity 0→100, Rotate −18°→0, Scale 82→100 %, 2,8 s. Scroll: Rotate −25°→+25° a lo largo del hero |
| T2 | Intro | On Scroll | Cuadrado rojo ■ y cuadrado vacío □ | ■ Move desde −40 % del ancho hasta el centro; □ igual desde la derecha. Se detienen a 28 px: nunca se tocan |
| T3 | Panel de datos | On Scroll | Imagen del resplandor (detrás de la gráfica) | Escala en pulsos: 90 → 110 → 96 → 116 → 92 → 108 → 96 → 112 → 92 % (dos latidos dobles) |
| T4 | Trackers | On Scroll | Texto grande en Poppins Light, rosa eléctrico, "I can almost feel you" | Move horizontal de +38 % a −32 % del ancho mientras se recorre la sección |
| T5 | Glitch | On Scroll (página fija) | 9 franjas de la misma imagen + capa de ruido + texto | Cada franja: 6–8 pasos de Move horizontal alternando direcciones (±70 px, alguna ±260 px) y Opacity 100/0 intermitente. Ruido: Opacity 0→90. Al final, fondo rojo y "Unable to restore contact." Opacity 0→100 |
| T6 | Velo | On Scroll (página fija, 2 pantallas) | Círculo con degradado rosa eléctrico-rosa polvo-lavanda-gris + haz de líneas blanco | Círculo: Scale 12→350 % hasta el 60 %, luego Opacity 100→0. Haz: Rotate 0→−120°, Scale 60→140 %, Opacity 100→0 |
| T7 | Concepto | On Scroll | Imagen y crédito | Move vertical +80 px → −80 px (parallax: la imagen va más lenta que el texto) |
| T8 | Exposición | On Scroll | Imagen de sala | Scale 114 → 86 % (acercamiento lento) |
| T9a | TFM | On Scroll | Cita | Move desde +22 % del ancho a 0, Opacity 15→100 |
| T9b | Tres obras | On Hover | Título de cada obra | Move +10 px a la derecha, 0,6 s |
| T9c | Fichas | On Hover | Imagen + pie | Imagen Scale 100→106 %, 1,2 s; pie Move +12 px |
| T9d | Cierre | On Click en "try again" | ■, □ y botón | ■ Move +124 px hacia □ (se para antes de tocarlo), 1,3 s; luego el botón enlaza al ancla de inicio |

Notas
- Las franjas del glitch se exportan como 9 imágenes recortadas de la misma foto.
- El resplandor y el círculo del velo son imágenes (PNG con desenfoque) para conservar el degradado.
- El haz de líneas es un SVG estático; se anima girándolo y escalándolo, no dibujando el trazo.
