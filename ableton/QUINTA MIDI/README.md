# QUINTA MIDI

Dispositivo Max MIDI Effect para componer progresiones dentro de una pista de Ableton Live. Probado para carga, generación, creación de clips y recuperación del estado en Live 12.4.3 Suite / Max 9.1.4 en Windows. La guía visual está en **LEEME.html**.

## Instalar y encontrarlo

En Windows el instalador copia esta carpeta completa. En macOS, abrí **Ayuda M4L → Instalar / reparar** para copiarla. La ruta predeterminada es:

- Windows: `Documentos/Ableton/User Library/Presets/MIDI Effects/Max MIDI Effect/QUINTA MIDI/`
- macOS: `~/Music/Ableton/User Library/Presets/MIDI Effects/Max MIDI Effect/QUINTA MIDI/`

La ruta Documentos se resuelve para cada usuario. Si tu User Library está en otro lugar, abrí **Ayuda M4L → Elegir User Library…** en QUINTA y seleccioná su carpeta raíz. La app registra la ubicación; las actualizaciones siguientes la reutilizan. **Mostrar carpeta** abre el destino real. **Instalar / reparar** repone los archivos del paquete y guarda un respaldo de los anteriores en `Documentos/Ableton/QUINTA-MIDI-backup-*`. Cerrá Live antes de reparar o actualizar. El instalador no modifica las preferencias de Live ni tus Sets.

Para instalar manualmente, copiá juntos `QUINTA MIDI.amxd`, `quinta-engine.js`, `quinta-device.js` y `quinta-ui.js`. No muevas el AMXD solo: sus scripts son externos. Conservá también esta guía y LEEME.html. En Live, buscá QUINTA MIDI en User Library y asignale un color de Colecciones para acceder rápidamente. Podés guardar un Instrument Rack con QUINTA antes de tu sintetizador favorito.

## Usar

1. Seleccioná una pista MIDI en Live. Pulsá **Cargar dispositivo Max for Live** en QUINTA. Si Live no carga el dispositivo, pulsá **Mostrar carpeta** y arrastrá el `.amxd` a la pista elegida.
2. Colocá un sintetizador después: **QUINTA MIDI → instrumento → efectos de audio**. El dispositivo genera MIDI; no produce audio por sí solo.
3. Abrí el editor. Elegí tónica y escala, agregá grados I–VII o generá una progresión. El reloj y el tempo vienen de Live. El loop se alinea con el inicio de la canción.
4. El piano roll muestra la progresión completa y los límites de cada acorde. Clic en una nota la escucha mediante el sintetizador de la pista; **Escucha: sí/no** activa o desactiva esa preescucha. Doble clic en vacío agrega una nota al acorde correspondiente; arrastrar la mueve y el borde derecho cambia su duración. Shift + clic y el rectángulo de selección permiten trabajar con varias notas, incluso de distintos acordes. La franja VEL modifica velocidades.
5. **Ctrl + rueda** sobre el piano roll acerca o aleja el tiempo, manteniendo el beat bajo el puntero. Arrastrar horizontalmente sobre el teclado vertical cambia la altura visual de las notas: derecha agranda, izquierda achica. H/V y las flechas siguen disponibles; **Ajustar** muestra toda la progresión. Los botones de beats junto a un acorde cambian solo la duración de ese acorde y desplazan los siguientes en el eje temporal.
6. Bloquear protege un acorde de la generación y de la conducción automática. Las notas manuales también se protegen; **Restablecer** reconstruye ese acorde y permite generarlo de nuevo. **Vaciar todo** borra la progresión y conserva tónica y escala; **Deshacer** la recupera. Los cambios de tónica transponen las notas; las inversiones y octavas actúan sobre el acorde seleccionado.
7. **Crear clip MIDI** crea un clip en el primer slot vacío de Session en la misma pista, sin sobrescribir clips existentes. Cambia QUINTA a **CLIP / ENTRADA** para dejar pasar el MIDI del clip sin duplicar la progresión. Lanzá el clip desde Live. Si no hay slots vacíos, agregá una escena.
8. Guardá el Set de Live para conservar notas y ajustes. El historial de deshacer propio dura durante la sesión y no se restaura al reabrir. **Panic** corta las notas actuales; si el generador sigue activo y Live reproduce, las notas se vuelven a emitir en el siguiente pulso. Para silenciarlo, detené Live o cambiá a modo entrada.

## Arreglar melodías y bajos

En **Abrir editor → Arreglar melodía y bajo**, elegí la parte y pulsá Play en Live. Probá tres tomas, conservá el comienzo o limitá la variación al acorde seleccionado o a un tramo en beats. Podés mantener el ritmo de una parte existente y elegir registro y nota final. **Original** recupera lo guardado y **Usar toma** incorpora la versión elegida al Set. El editor dibuja la melodía en ámbar y el bajo en azul. **Crear clip de la parte guardada** exporta esa melodía o bajo por separado. El botón principal **Crear clip MIDI** exporta el arreglo completo.

En **Armonizar melodía**, usá la melodía guardada o seleccioná un clip MIDI en la vista de detalle de Live. La lectura usa el tramo de loop, hasta 16 compases de cuatro tiempos. La tónica y la escala las elegís en el editor. Al aceptar se reconstruyen los acordes, se conserva la melodía y se puede deshacer el cambio.

## Techno · bajo pedal

Colocá QUINTA MIDI en **otra pista MIDI** distinta de la pista del bajo. Abrí el editor y pulsá **Techno · bajo pedal**. En **Recibir bajo de**, elegí la pista MIDI. El clip predeterminado es **El que suena**; también podés recorrer los clips de Session y Arrangement. Ajustá **Desde** y **Duración** en bloques de cuatro beats para analizar un tramo, y pulsá **Leer bajo de Live**. El lector ignora notas apagadas y notas con probabilidad cero. Muestra la nota predominante y advierte cuando el bajo contiene varias notas estructurales. En ese caso, acotá el tramo o indicá la nota pedal manualmente.

Elegí una de seis sensaciones o **Cualquiera**. Hay cuatro presets por sensación y **Generar variante** crea secuencias de dos a cuatro colores sobre el bajo fijo. **Crear guía melódica** agrega una frase breve con notas de apoyo y silencios; las notas ámbar se incluyen en la reproducción y en el clip MIDI exportado. Las sensaciones son puntos de partida, no garantías musicales. La escala de color puede ser menor natural, dórica, frigia o mayor; la nota del bajo por sí sola no determina la escala.

Si editás el clip de bajo, pulsá **Actualizar desde Live** y confirmá. Cuando cambia la nota predominante, QUINTA rehace la armonía para la nueva nota y permite deshacer. Si el bajo pasa a ser móvil, conserva la armonía y pide revisar el tramo. Al reabrir el Set, la armonía guardada vuelve, pero hay que volver a seleccionar y leer la fuente de Live antes de actualizarla. Se leen las notas escritas en el clip, no el MIDI transformado por efectos posteriores ni el tono de una pista de audio. No se modifica el clip fuente.

No requiere la aplicación QUINTA abierta, red, UDP, Remote Script ni seleccionar QUINTA en Control Surface. Esos componentes pertenecen a la función anterior **Enviar a Ableton**, que importa proyectos de la aplicación.

## Desarrollo y verificación

Desde la raíz: `npm run build:midi` reconstruye el AMXD y `npm run test:midi` prueba el modelo, los mensajes del dispositivo con dobles de Live API y la estructura del paquete. El archivo AMXD conserva el encabezado MIDI del dispositivo existente y su patch es JSON sin comprimir. El estado completo se guarda mediante un parámetro Blob de pattr enlazado al controlador.

La prueba real del Set detectó un parámetro guardado inicialmente como Float; se corrigió `saved_object_attributes.parameter_enable` y se comprobó que el Blob contiene la composición y que Live la recupera. La creación real de clips confirmó las notas y el cambio a modo entrada. Se observó actividad MIDI del generador en Live. No se ha realizado una evaluación de precisión temporal bajo carga, una matriz de plugins ni una prueba de audio exhaustiva. El planificador JavaScript usa la cola de baja prioridad de Max: no se promete precisión de muestra. El formato del dispositivo no está congelado; para distribuirlo deben viajar sus tres scripts junto al AMXD.

## Contrato con Live y compatibilidad

El nuevo dispositivo no cambia el protocolo del receptor. El protocolo anterior fue revisado en `desktop/live-transport.cjs`, `ableton/Remote Scripts/QUINTA/control_surface.py`, `ableton/quinta_receiver.js` y `ableton/AUDITORIA.md`: loopback 9010/9009, strings OSC NUL con padding a 4 bytes, tipos `ss`/`s`/`siis`/`sss`, preset exacto `Quinta MIDI Reciever.adg`. La creación de pistas anterior consulta la colección tras `create_midi_track` y no utiliza su retorno como Track.

QUINTA MIDI resuelve `this_device → canonical_parent` hasta Track, busca un clip_slot vacío, llama create_clip, resuelve su clip, añade notas, verifica IDs y configura nombre/loop. No crea pistas ni carga presets. Ante fallo intenta borrar únicamente el clip que acaba de crear. La reproducción consulta `transport` (480 ticks/beat), procesa note-offs antes de note-ons y limpia notas en parada, saltos, cambios de estado y desactivación.

Referencias: [Max transport](https://docs.cycling74.com/reference/transport/), [ClipSlot](https://docs.cycling74.com/apiref/lom/clipslot/), [pattr](https://docs.cycling74.com/reference/pattr/), [JavaScript en Max](https://docs.cycling74.com/userguide/javascript/).
