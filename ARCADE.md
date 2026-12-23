# QUINTA Arcade CRT

Capa visual en `arcade.css`, cargada después de `studio-shell.css`. Reutiliza los PNG estáticos y la fuente suministrados en Quinta-Arcade.zip. No requiere Blender para ejecutar ni compilar. Los originales y el generador se conservan en `.arcade-source/`, ignorado y fuera del instalador.

Las teclas usan nueve regiones (108 píxeles de origen). Carcasa, marco y reflejo usan los cortes específicos de los originales indicados en el README del paquete. Solo se incluye una capa de reflejos, sin captura de eventos. Las etiquetas siguen siendo texto y los controles mantienen sus IDs y handlers.

MixRefes Arcade se usa para títulos y acciones breves. Los acordes usan Segoe UI con fallback Cambria Math; no se transforman las mayúsculas ni la sintaxis. Las cinco muestras solicitadas se generan únicamente en la captura de comprobación tipográfica.

La selección se marca con borde azul. El acorde en reproducción tiene una barra naranja y SONANDO; ambos estados pueden coexistir. El indicador consulta el playhead existente, sin modificar el motor ni la temporización de audio. No cambia proyectos, atajos ni protocolo Ableton.

## Verificación

- `npm run test:ci`: motor, proyectos, MIDI, integración offline y renderizado de audio.
- `npm run test:arcade`: Electron oculto, perfil temporal aislado, fuente offline, 1440/900/768/390 px, inspector lateral, reproducción real, coexistencia de estados y foco de teclado emulado sin mostrar ventanas. Capturas en `.build-cache/arcade-*.png`.
- `electron test-studio-shell.cjs`: controles originales, generación, mezclador y navegación.
- `npm run dist`, `node verify-package.cjs`, `node scripts/verify-launcher.cjs --artifacts`: instalador local y recursos incluidos. La comprobación de paquete valida cada recurso referenciado por el CSS y excluye Blender/referencias.

En 900 × 650 se conserva el tamaño legible de los acordes y se usa desplazamiento vertical para piano roll y controles inferiores. Debajo de 851 px el inspector pasa debajo del editor. No se ha realizado una sesión interactiva con Ableton abierto: la integración se verifica con las pruebas offline existentes.

## Pantalla digital integrada

El transporte y los selectores globales ahora viven dentro del marco CRT. `.digital-roll` reúne herramientas, regla de loop y piano roll; los nodos existentes se trasladan sin reemplazar sus manejadores. La cuadrícula, el teclado de alturas, notas y controles del inspector comparten colores luminosos y controles monoespaciados. Se mantienen los selects nativos para conservar teclado, búsqueda y accesibilidad, con apariencia visual personalizada. Las acciones de la carcasa mantienen las teclas físicas.
