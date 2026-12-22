# Plan pendiente del editor QUINTA MIDI

Estado: los cambios de los scripts fuente se aplicaron el 13 de noviembre de 2026. Falta compilar `QUINTA MIDI.amxd` con `npm run build:midi`, instalarlo y probar los gestos y el audio en Live real. El usuario pidió encargarse de la compilación.

## Orden al implementar

Primero resolver lo observado en el dispositivo Max for Live; después incorporar los gestos de zoom descritos abajo. No publicar por este plan.

1. **Escucha al seleccionar notas.** En `quinta-ui.js`, `onclick` selecciona índices en `selectedNotes` sin emitir MIDI. En `quinta-device.js`, el MIDI sale del `Scheduler` durante el transporte de Live. Agregar una ruta de preescucha independiente del transporte, con opción visible para activarla/desactivarla, note-off seguro y funcionamiento al seleccionar una o varias notas. La app principal sirve como referencia de comportamiento (`studio.js`, `previewNotes` y `listen`).
2. **Piano roll de toda la progresión.** Actualmente `paintEditor` pasa solo `state.chords[selected]` a `paintRoll`, y este calcula el rango temporal con `c.duration`. Dibujar todos los acordes sobre un eje temporal continuo, con sus límites y nombres. Conservar la pertenencia de cada nota a su acorde para selección, edición, validación y deshacer. Zoom y desplazamiento deben abarcar el tiempo total; “Ajustar” debe encuadrar toda la progresión.
3. **Vaciar todo.** Agregar arriba del editor un botón con ese texto. Borrar toda la progresión y las notas del dispositivo, detener las notas activas, conservar tónica y escala elegidas, reiniciar selección y vista, y permitir deshacer. El dispositivo tiene una sola progresión y no tiene canales propios. Referencia: `clearProject` en `studio.js`; no usar `resetSession` porque cambia la tonalidad.
4. **Beats y reproducción.** El control `duration` de `quinta-device.js` modifica solo `s.chords[selected]` y escala las notas del acorde. Aclarar en la interfaz si se trata de duración del acorde o de agregar tiempo a toda la progresión, y ofrecer el comportamiento global que el usuario espera. Reproducir en Live el síntoma de que se oye repetido el primer acorde: el código actual de `Quinta.flatten` concatena los cuatro acordes con offsets distintos, por lo que esa causa todavía no está demostrada. Verificar generador y clip MIDI con acordes distintos y duraciones diferentes.
5. **Gestos de zoom.** Con el puntero sobre el piano roll, Ctrl + rueda hacia arriba acerca el eje horizontal: muestra menos beats con más ancho por beat. Ctrl + rueda hacia abajo aleja: muestra más beats. Mantener anclado el beat bajo el puntero y limitar el zoom a valores útiles. Esto no cambia la altura de las filas. Sobre la franja vertical del teclado/piano, mantener clic y arrastrar a la derecha aumenta la altura de las filas/notas; a la izquierda la reduce. Mantener anclada la nota bajo el puntero y limitar la altura. Estos gestos manipulan solo la vista, nunca la duración ni el pitch de las notas. Conservar botones H/V como alternativa.

## Evidencia técnica y límites

- `quinta-ui.js`: `paintEditor` (línea 108), `paintRoll` (112–155), zoom H/V (115–116 y 168–170), selección/arrastre (178–205). Hoy no hay `onwheel` ni gesto de zoom sobre el teclado.
- `quinta-engine.js`: `length` y `flatten` (24–28) recorren toda la progresión. El estado inicial tiene cuatro acordes de cuatro beats; sus notas empiezan en beats 0, 4, 8 y 12. `Scheduler` (79–87) usa esa secuencia.
- `quinta-device.js`: `ticks` (29–32), `duration` (61), exportación de clip (82–108). La exportación resuelve la pista contenedora, busca un slot vacío, crea y confirma el clip; no crea pistas.
- Los archivos instalados en la User Library predeterminada coincidían por SHA-256 con los del proyecto al hacer este análisis. `npm run test:midi` pasó 10 pruebas. Estas pruebas no prueban el comportamiento audible en Live ni los gestos reales de Max.
- La documentación oficial de Max JS confirma que `jsui` admite `onwheel(x, y, scrollx, scrolly, mod1, shift, caps, opt, mod2)` y `ondrag`; en Windows `mod1` indica Ctrl: https://docs.cycling74.com/apiref/js/jsthis/ . Confirmar dirección y magnitud de la rueda en Max real.
- QUINTA MIDI funciona sin UDP ni Remote Script. Si el trabajo futuro modifica además “Enviar a Ableton”, cumplir la revisión conjunta del protocolo que exige `AGENTS.md`.

## Verificación al implementar

Probar en el modelo y en el dispositivo real de Live: selección con preescucha activada/desactivada, notas simultáneas y apagado; edición de cada uno de cuatro acordes en el roll completo; zoom temporal con Ctrl + rueda en ambos sentidos y ancla bajo el puntero; altura con arrastre sobre el teclado; vaciado con tónica/escala conservadas y deshacer; beats y reproducción/clip con cuatro acordes diferentes. Actualizar las guías del dispositivo para reflejar los controles reales.
