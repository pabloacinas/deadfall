# DEADFALL 0.1 | Patio de trasiego
Revisión visual local · 27 de diciembre de 2026 · base main eb19cf1 · rama fase/0.1-prototipo-visual.

## Probar
Con Node.js 24, abre una terminal en la carpeta que contiene package.json. Ejecuta `npm ci` si es tu primera instalación y luego `npm run dev`. Abre la URL local que imprime Vite con WebGL 2. Para revisar la versión compilada ejecuta `npm run build` y luego `npm run preview`.

WASD o flechas para correr, ratón para orientar al personaje, C para alternar cámaras. Desde el inicio, sigue hacia el oeste, rodea el contenedor ocre y entra por el sur de la nave S-04. Sal por el este y busca el paso central para volver al inicio. No incluye combate.

## Resultado
Patio de 34 × 26 m, dos circuitos y un operador articulado de 1,80 m. La simulación a 60 Hz conserva aceleración y apuntado independiente de VectorFall. Siete modelos de SimReady optimizados con Meshoptimizer. Véanse docs/ASSET_LICENSES.md, public/ATTRIBUTIONS.md y docs/OPERATOR.md. La referencia privada no se incluye en la compilación.

Compilación y TypeScript correctos. 19 pruebas de 4 archivos con npm test, incluidos ambos circuitos a 60 Hz. AEGIS comprobó el desplazamiento a 5,4 m/s, contactos a 0,35 m, cambios de cámara y visibilidad bajo la nave. Sin errores de consola ni recursos fallidos en la prueba.

## Mediciones de AEGIS
Vista previa local, WebGL 2, GTX 1650 Ti, ANGLE D3D11, escala 1. Muestras de 3 segundos por encuadre en el inicio. La carga mide desde navegación hasta primer envío de render, sin garantía de caché fría. Incluye sombras. El entorno añadió 16 px al ancho solicitado. Las capturas conservan el borde derecho original.

| Lienzo | Cámara | FPS medios | Primer render | Fotograma p95 | Llamadas | Triángulos |
|---|---:|---:|---:|---:|---:|---:|
|1296 × 720|65°|59,4|532 ms|17,0 ms|131|284 591|
|1296 × 720|73°|59,0|578 ms|16,9 ms|146|301 074|
|1616 × 720|65°|60,0|808 ms|16,9 ms|133|284 595|
|1616 × 720|73°|59,4|543 ms|16,9 ms|152|305 508|

En recorrido a 73° cerca de (-0,31, -2,10) se observaron 350 024 triángulos y 140 llamadas. Pendiente reducir geometría de barreras y cajas y revisar sombras secundarias. Vite advierte del tamaño del JavaScript (631,25 kB, 167,32 kB gzip). Sin prueba sostenida, móvil físico ni enemigos.

## Lectura visual
Las capturas 01 y 02 comparan la misma posición. Recomiendo 65° para apreciar la animación y 73° para estudiar rutas. La imagen aún es más oscura y marrón que la referencia, con menor separación entre la hierba y el suelo. En 03 revisar la valla contra la roca y el azul del depósito. En 04 se aprecia el recorte de cubierta. En 05 revisar los trazos de piedra. También quedan rodadas angulosas y una baliza demasiado próxima al contenedor oeste. La dirección artística queda pendiente de Pablo.

## Ajuste de fluidez y visibilidad en S-04

La cubierta, cerchas y partes altas de los pilares se desvanecen antes de cruzar el umbral. Conservan su sombra y vuelven al salir con un margen para evitar parpadeos. Para futuras estructuras, verificar desde ambos ángulos que el operador permanezca visible al entrar, cruzar y salir a velocidad de carrera.

Se conserva la iluminación simplificada, el polvo animado en GPU y la resolución adaptativa. Volvemos a los objetos y vegetación de e5cf610 porque agruparlos y sustituir sus sombras reducía las llamadas pero aumentaba los tirones en conjunto. No se aisló cuál de los dos módulos tuvo más impacto.

AEGIS comparó recorridos de 22 segundos con una pestaña, cámara a 65°, WebGL 2 y GTX 1650 Ti. Secuencia de teclas en segundos: A 2,8 → W 2,8 → D 5,2 → S 2,8 → A 2,8 → W 1,8 → S 1,8 → D 2. La tabla resume las dos pasadas por versión. El área del navegador fue 1936 × 1080 y la versión final terminó a escala 0,88 (1703 × 950).

| Versión | FPS | Fotogramas >25 ms | p95 (ms) | Llamadas medias | Triángulos medios | Primer render (ms) |
|---|---:|---:|---:|---:|---:|---:|
| e5cf610 | 58,8 | 2,16 % | 17,0 | 116 | 241 317 | 532 |
| Final P | 58,5 | 2,56 % | 17,0 | 100 | 222 128 | 591 |
| Final P repetición | 57,4 | 4,34 % | 17,1 | 100 | 221 953 | 644 |
| e5cf610 repetición | 58,8 | 2,00 % | 17,0 | 116 | 241 345 | 575 |

El archivo index-DdofJY7a.js compilado coincide byte a byte con la variante P de la auditoría. La alternativa con la cubierta sobre el renderizado inicial alcanzó 58,8 FPS en una pasada, pero registró un pico de 249,4 ms. Se priorizó mantener un límite de resolución en pantallas densas. La carga gráfica baja, pero no se ha demostrado una mejora de fluidez respecto al original. Pendiente medir sesiones largas, tiempos de GPU y el navegador afectado antes de ajustar más la calidad. El modo opcional ?quality=fast elimina el suavizado de bordes y no garantiza más FPS.
