# Registros de la aplicación

Coloca aquí el archivo exportado por la aplicación (`.csv` o `.json`).
Se incluye automáticamente al compilar y sustituye al estado vacío de la gráfica.
Si hay varios, se usa el primero por orden alfabético.

## Formato que se reconoce

Una fila por lectura, con al menos:

| columna (cualquiera de estos nombres) | contenido |
|---|---|
| `timestamp`, `datetime`, `time`, `date`, `fecha`… | ISO 8601 (`2026-03-14T23:41:07`), `dd/mm/aaaa hh:mm:ss`, o epoch en segundos/milisegundos |
| `bpm`, `heart_rate`, `hr`, `pulsaciones`, `value`… | pulsaciones por minuto |
| `state`, `estado` *(opcional)* | `reposo` / `alteración` (o `rest` / `active`). Solo si la aplicación lo registra |

También vale `fecha` y `hora` en columnas separadas. Separador `,` `;` o tabulador.
JSON: una lista de objetos, o un objeto con la lista en `samples` o `data`.

No se interpola nada: los intervalos sin lecturas (más de 5 veces el intervalo
habitual) se dibujan como huecos "sin señal".
