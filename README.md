# QUINTA — Harmonic studio

## Componer melodías y bajos

En **Componer** podés generar una progresión, crear una melodía o un bajo, o armonizar un canal melódico. **Ir a una herramienta** lleva directamente al piano roll, la mezcla y los laboratorios. **Herramientas de edición** reúne el portapapeles de notas y el zoom.

Elegí los acordes de origen y una parte nueva o existente. Probá las tres tomas con el mismo sonido. Con Loop activo, las alternativas entran en la próxima vuelta. **Conservar primera mitad**, **Región de loop** y **Acorde seleccionado** limitan los cambios. En **Control de notas** podés fijar el ritmo, registro y nota final. **Usar esta toma** guarda notas MIDI editables y admite Deshacer.

**Armonizar melodía** usa la tónica y escala del proyecto. Admite canales dibujados e importación MIDI estándar tipo 0/1 por pista y canal, en tiempo musical. La batería del canal MIDI 10 se omite. Al aplicar, guarda la progresión principal y agrega la melodía si la importaste. Los acordes cambian cada cuatro tiempos. El dispositivo para Live ofrece el mismo motor en **Abrir editor → Arreglar melodía y bajo**, con lectura del loop del clip MIDI seleccionado.

## QUINTA MIDI en Windows y macOS

El instalador incluye QUINTA MIDI, sus tres scripts y una guía local. En la aplicación, **Cargar dispositivo Max for Live** solicita abrir el AMXD instalado; **Ayuda M4L** muestra su ubicación, instrucciones, reparación y selección de una User Library personalizada. La apertura no confirma la inserción en una pista: si Live no lo carga, usar **Mostrar carpeta** y arrastrar el dispositivo a una pista MIDI antes del sintetizador.

En macOS, abrí **Ayuda M4L → Instalar / reparar** para copiar el dispositivo. La carpeta predeterminada de la biblioteca es `~/Music/Ableton/User Library` en macOS y `Documentos/Ableton/User Library` en Windows. En ambos sistemas el destino dentro de esa biblioteca es `Presets/MIDI Effects/Max MIDI Effect/QUINTA MIDI`. La ruta real se registra en `Documentos/Ableton/QUINTA-midi-install.json`; las reparaciones reutilizan esa ruta y guardan respaldos. Cerrá Live antes de actualizar. QUINTA MIDI funciona sin el Remote Script del importador anterior.

Guía de [QUINTA MIDI](ableton/QUINTA%20MIDI/README.md). Las pruebas se ejecutan con `npm test`, `npm run test:midi`, `npm run test:install` (Windows) y `npm run test:ableton`. Para compilar localmente, usá `npm run dist` en Windows o `npm run dist:mac` en un Mac. En macOS se generan DMG para Apple Silicon e Intel en `release/`. Verificá el contenido con `node verify-package.cjs` o, para macOS, pasando la ruta a `QUINTA.app/Contents/Resources` como argumento.

Abrir `index.html` en un navegador moderno. No requiere instalación. El sonido se activa con Reproducir o al seleccionar un acorde. Los archivos y el audio se procesan localmente. Las fuentes web son opcionales: sin conexión se usan fuentes del sistema.

## Uso

- Elegir tónica y escala; pulsar grados para agregar acordes.
- Explorar el laboratorio Techno · bajo pedal: seis sensaciones, cuatro presets por sensación, variantes aleatorias y guía melódica. En la app se puede tomar como referencia un canal MIDI propio o una nota manual; para leer clips de Live se usa QUINTA MIDI dentro de Ableton.
- Seleccionar una tarjeta para editar color, inversión y duración. Arrastrar tarjetas para ordenar.
- Arrastrar notas para cambiar altura y posición; arrastrar su extremo derecho para duración. Doble clic en el fondo agrega una nota; sobre una nota la elimina.
- Insertar dominantes, sensibles, sustitutos o cadenas antes del acorde seleccionado.
- Reproducir con patrones y humanización; exportar MIDI estándar con tempo y patrón seleccionado.
- Guardar y abrir proyectos JSON. Hay autoguardado local, deshacer y rehacer. Guardar versión A y Recuperar A/B permite comparar dos estados.

## Alcance y limitaciones

Esta implementación es una primera versión funcional, no la totalidad del producto propuesto. Incluye cuatro escalas, dieciocho tipos de acorde, préstamos del modo paralelo, seis movimientos de voces y cuatro ideas iniciales. La conducción es heurística y no un solucionador de contrapunto. Las sugerencias son cuatro opciones diatónicas orientativas, no recomendaciones contextuales. La variación agrega extensiones, no analiza una melodía.

Pendientes de la primera versión (ver actualizaciones arriba y abajo): exportación por voces o acordes, arrastre MIDI nativo al DAW, historial ramificado persistente, biblioteca de presets propios, fijación de voces internas, control continuo de complejidad, selección contextual de escalas menores y resoluciones engañosas asistidas. El sonido usa síntesis básica, no muestras de piano. La notación usa equivalentes enarmónicos simplificados. El piano roll visible cubre MIDI 48–89; proyectos importados con notas fuera de ese rango se reproducen pero no se ven correctamente.

## Actualización del editor

### Región de loop y navegación vertical

La barra sobre el piano roll permite arrastrar un tramo o sus extremos, ingresar inicio/final en tiempos (numerados desde 1), ajustar al canal activo y extender un compás. El final es exclusivo. La región se guarda en el proyecto y se puede deshacer. La reproducción recorta las notas al tramo elegido; la exportación MIDI sigue exportando el proyecto completo. Sin región manual, el canal activo determina el final: duración de los acordes o siguiente semicorchea después de la última nota del canal, sin redondear a otro compás. Las colas de los instrumentos pueden continuar como release, pero no agregan tiempo al ciclo.

El piano roll contiene siempre MIDI 0–127 y permite scroll vertical sin crear notas nuevas. Ajustar todo enfoca el contenido, pero no elimina registros del teclado. `node test-transport.cjs` verifica límites personalizados, ausencia de relleno a compás, repetición con reloj de audio y las 128 filas. Pendiente prueba auditiva y visual real.

### Bajos e instrumentos por canal

Cada canal incluye un selector independiente de instrumento (Sonido global conserva el comportamiento anterior). “＋ Canal de bajo” crea una pista vacía con Punch y muestra un registro grave. Presets: Reese, Reese deep, Punch, Rubber, Sub, Finger, Púa y Palm mute. Los tres últimos son aproximaciones sintetizadas de bajo eléctrico, no samples. Reese usa capas desafinadas sobre un fundamental limpio; los bajos cortos tienen envolventes rápidas. El instrumento se guarda con el proyecto y se usa tanto al editar como al reproducir. MIDI exporta notas, no estos timbres: hay que asignar un instrumento en Ableton. `node test-instruments.cjs` comprueba programación de voces y asignación de instrumentos; no certifica calidad auditiva.

Corrección del piano roll: Nueva sesión selecciona el valor exacto `0.25` de la rejilla. Arrastre, redimensionado y dibujo usan una rejilla validada para impedir posiciones `NaN`. Elegir una tarjeta o agregar un grado activa el canal de acordes; dibujar selecciona el acorde situado bajo el cursor. `node test-editing.cjs` reproduce la edición del segundo acorde, doble clic con scroll, reconocimiento de séptimas, rejilla vacía y deshacer. El selector simulado ahora rechaza opciones inexistentes, igual que HTML. Si se detecta timing inválido de la versión anterior, se respalda el estado en una clave local `quinta-timing-recovery-<fecha>` antes de restituir el inicio a cero y una duración válida; no es posible recuperar del JSON el timing original que ya se convirtió en `null`.

### Sesiones, reconocimiento y sonidos

El Cuaderno del productor y Género plugg comienzan cerrados; sus flechas permiten abrirlos. **Nueva sesión** ofrece Cancelar, Empezar sin guardar y Guardar y empezar. Con el selector de archivos compatible, sólo se reinicia después de completar la escritura; cancelar o fallar conserva el proyecto. En navegadores sin ese selector se solicita una descarga y se mantiene la sesión hasta que el usuario elige continuar. Nueva sesión restablece la tonalidad inicial, tempo, notas, canales, sonido, historial y A/B.

Se pueden dibujar notas directamente en el canal de acordes vacío: se crean compases vacíos automáticamente y sus tarjetas reconocen conjuntos exactos del catálogo. Para los canales adicionales aparecen tarjetas de reconocimiento con un selector de color que edita ese grupo de notas. Se agrupan ataques separados por hasta 60 ms, no se transcriben melodías/arpegios ni se infieren fundamentales ausentes. Se muestran alternativas cuando existen. Los cambios de color regeneran las notas del grupo; Deshacer permite recuperar el voicing y timing originales.

Sonidos añadidos: Velvet, Glass, Brass, Hollow y Shimmer; síntesis Web Audio con osciladores, filtro y envolventes. No son instrumentos VST ni muestras externas. Se conserva el sonido elegido en el proyecto.

**MIDI:** clic descarga el archivo; arrastrar ofrece un archivo en el portapapeles de arrastre web. La aceptación por aplicaciones externas depende del navegador/destino y no se verificó con Ableton. El arrastre nativo de un archivo del sistema sigue pendiente para la futura edición de escritorio. De momento, para Ableton, descargar y arrastrar el `.mid` desde el explorador. No se compiló ni empaquetó la aplicación, por indicación del usuario.

`node test-session.cjs` comprueba reconocimiento exacto, inversiones, conjuntos incompletos, agrupación, edición de extensiones, cancelación y fallos de guardado, reinicio y programación del synth mediante un grafo simulado. No reemplaza la comprobación auditiva ni visual en navegador real.

### Gestión de canales

Cada canal adicional tiene **Eliminar**, **Silenciar/Activar** y **Renombrar**. El campo de nombre se muestra sólo al renombrar para evitar nombres duplicados visualmente. El canal fijo de acordes tiene **Vaciar acordes**, que conserva las melodías. **Vaciar todo**, arriba y debajo de los canales, elimina acordes y todos los canales adicionales, detiene el audio y conserva tonalidad y tempo. Las eliminaciones se pueden recuperar con Deshacer durante la sesión. El autoguardado conserva el proyecto vacío al recargar; ya no se insertan acordes de ejemplo en proyectos guardados vacíos.

Pruebas de regresión añadidas a `node test-studio.cjs`: botón de eliminación individual, índices del canal activo, limpieza de selección, vaciado parcial/total, parada de reproducción, deshacer/rehacer, recarga vacía y creación posterior. Son pruebas de lógica con DOM simulado; no se realizó una nueva verificación visual en navegador.

- Escucha de notas con interruptor y guía de escala celeste (no bloquea cromatismos).
- Selección rectangular en el fondo, Shift + clic para agregar/quitar notas, movimiento y duración conjuntos. Flechas: semitono; Shift + flechas: octava. También hay botones de octava. Suprimir elimina la selección.
- Tarjetas de progresión plegables, zoom vertical/horizontal, Ajustar todo y vista ampliada (Escape para salir).
- Canales melódicos independientes con nombre, mute, notas fantasma de otros canales, autoguardado y deshacer. Doble clic dibuja en el canal activo.
- Exportación MIDI tipo 1: pistas independientes para acordes y canales. Los canales silenciados se exportan vacíos. El audio sigue usando el sonido global del instrumento.
- Biblioteca de 18 técnicas con filtros, búsqueda, fuentes y acciones prácticas: arpegios, guías melódicas, repetición, desplazamiento rítmico, duplicación de canal y comparaciones A/B.

El piano roll ahora ajusta su rango a las notas y permite transposición dentro de MIDI 0–127. Esto reemplaza la limitación visual de la versión inicial indicada arriba. Cambiar la estructura o duración de los acordes no desplaza automáticamente los canales melódicos: sus posiciones son absolutas en tiempos. La exportación por pistas ya está disponible; la importación de una melodía MIDI está disponible desde Componer → Armonizar melodía.

Verificación: `node --check app.js`, `node --check studio.js`, `node test-studio.cjs`. Las pruebas de lógica comprueban inicialización, transposición conjunta y límites MIDI, generación de arpegios, mute, repetición, deshacer y cabecera MIDI. Usan un DOM simulado; no sustituyen pruebas de interacción real. La prueba visual quedó bloqueada por la política del navegador de automatización para URLs `file://`. Falta validación visual y auditiva en navegador real.

## Distribución desde el launcher central

El contrato de integración está en [launcher-manifest.json](launcher-manifest.json). Describe QUINTA para Windows x64 con instalador NSIS por usuario. La detección busca el nombre de desinstalación exacto QUINTA en el registro y lee DisplayVersion e InstallLocation. El ejecutable esperado es QUINTA.exe dentro de esa ubicación.

El launcher puede consultar el endpoint `releases/latest` de GitHub indicado en el manifiesto, comparar versiones estables y descargar el EXE junto con `SHA256SUMS`. Debe verificar SHA-256 antes de ejecutar el instalador. El argumento silencioso es `/S`. La instalación también configura Ableton en la biblioteca de documentos del usuario. Cerrá QUINTA y Live antes de instalar o actualizar.

CI ejecuta pruebas y compila el instalador en Windows al subir a main o abrir un pull request. Un tag estable con formato `vX.Y.Z`, coincidente con package.json, activa el workflow de publicación. El release incluye el instalador, su blockmap, latest.yml, SHA256SUMS y notas generadas por GitHub. Los tags de prueba y las versiones preliminares se rechazan. El manifiesto describe el contrato propuesto para el launcher y requiere que el launcher implemente estos campos.

Para validar localmente ejecutá `npm run launcher:verify` y `npm run test:ci` en Windows con Python disponible. Para compilar y verificar el paquete ejecutá `npm run dist`, `node verify-package.cjs` y `node scripts/verify-launcher.cjs --artifacts`. Estos comandos no publican versiones. No se debe crear un tag hasta solicitar expresamente una publicación.

## Instaladores de prueba

En GitHub Actions, abrí la ejecución de CI de QUINTA correspondiente al commit y descargá el artefacto QUINTA-Windows-x64 desde Artifacts. Requiere iniciar sesión en GitHub. El ZIP incluye el instalador y SHA256SUMS para verificarlo. Los artefactos de prueba duran 14 días y no crean un GitHub Release.

### Detección de versión en LUNA Launcher

LUNA lee `ProductVersion` de `QUINTA.exe`. La compilación Windows conserva los recursos de versión de QUINTA y omite la firma cuando no hay certificado configurado. `node verify-package.cjs` comprueba que el nombre y la versión del ejecutable coinciden con `package.json`.

LUNA consulta las versiones estables de GitHub Releases. Subir código a `main` y generar un artefacto de CI permite probar el instalador, pero la versión disponible en LUNA cambia al publicar un release con el instalador y `SHA256SUMS`.
