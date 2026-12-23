# Grabación y sesiones

La entrada del sistema usa el dispositivo de audio de Chromium y permite monitorización opcional. La latencia mostrada es una estimación de los valores informados por el sistema, no una medición física. La compensación en milisegundos es editable y admite valores negativos.

En Windows, el modo ASIO enumera los controladores de 64 bits registrados e intenta consultar las entradas mediante un proceso aislado. El host captura una entrada mono seleccionada a WAV. La reproducción y monitorización del acompañamiento siguen usando el dispositivo de salida del sistema. Si el controlador falla al inicializarse, la interfaz informa el error y permite usar el modo del sistema.

En este equipo ASIO Fireface USB respondió a la consulta nativa a 44.100 Hz con 12 entradas, Analog 1–4 y ADAT 1–8. La consulta requiere acceso al controlador fuera del aislamiento de pruebas. Se verificó la enumeración, sin capturar el micrófono físico.

El controlador informó 2071 muestras de latencia de entrada y 2088 de salida. Quinta usa su suma como compensación inicial editable. El host se compila con el compilador C# de .NET Framework de 64 bits desde `desktop/asio-host.cs`.

Las tomas se almacenan en IndexedDB durante la edición y se incluyen al guardar proyectos desde la aplicación de escritorio. La biblioteca consulta las carpetas registradas y permite categorías virtuales. Los archivos de proyecto son JSON con el audio incorporado.
