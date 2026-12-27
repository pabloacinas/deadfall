# Roadmap y primera misión

## 0.1 — Visual Prototype
Objetivo: una pequeña sección transitable cuya calidad gráfica sea convincente por sí sola. Priorizar resultado visual, ergonomía de la cámara y escalas antes de funcionalidad extensa.

1. Vanguard: inspeccionar VectorFall, revisar SimReady, definir contratos, bootstrap TypeScript/Vite/Three.js y tareas con criterios claros.
2. Lumen: localizar pocos assets pertinentes y probar conversión real, validar materiales/texturas/licencias, crear un escenario original transitable parcialmente exterior, ajustar luz, sombras, niebla localizada, suelo y vegetación. Entregar dos encuadres comparables.
3. Reactor: añadir movimiento, apuntado básico sin necesidad de disparo, colisiones simples y operador animado si hay material accesible. Mostrar recorrido real y evitar atravesar obstáculos.
4. Vanguard integra, Aegis ejecuta build/test y revisa visuales, medidas y entrada. Registrar resultados y limitaciones.
5. Presentar a Pablo imágenes y versión local reproducible. Detenerse para aprobación visual antes de desarrollar mapa completo o combate.

Criterios: npm install/build/test reproducibles según comandos documentados, escena original con materiales y texturas visibles, recursos locales licenciados, movimiento y colisión básicos, proporciones/encuadre evaluables, sin errores de consola bloqueantes, 3 capturas reales del navegador, medidas básicas (FPS/tiempo/carga con entorno indicado). No afirmar APK ni publicación ni hardware real. No descargar más assets que los necesarios. No crear un mapa enorme ni usar figuras primitivas como arte final.

## Después de aprobación
0.2 — Slice de combate: oleadas cortas, primeras armas y zombis con animación, HUD y feedback.
0.3 — Mapa completo original, rutas, puertas y economía. 0.4 — Paridad funcional priorizada con VectorFall (inventario, ventajas, jefes, tutorial, guardado).
0.5 — Pruebas intensivas de balance, rendimiento móvil, gamepad y tacto; después propuesta de empaquetado Android.
1.0 — Pulido, licencias, accesibilidad, optimización, distribución según aprobación del propietario.

Cualquier cambio de alcance mayor requiere decisión de Pablo.
