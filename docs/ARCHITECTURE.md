# Arquitectura técnica propuesta

- TypeScript estricto, Vite, Three.js WebGLRenderer (WebGL 2) inicialmente; revisar compatibilidad en el navegador objetivo.
- Evitar framework de interfaz salvo necesidad clara. HTML/CSS para menús/HUD al incorporar interfaz.
- Simulación planar XZ independiente de la vista, timestep fijo 60 Hz y render interpolado; límites al acumulador al reanudar, etc.
- Inputs normalizados (teclado/ratón, touch twin-stick, Gamepad API). No acoplar la simulación al DOM.
- Colisiones separadas de malla visual, inicialmente primitivas; mapa declarativo orientado a sectores y rutas, navegación basada en grid/flow field cuando se añada la horda. Sin física completa si no aporta.
- AssetManager, GLTFLoader, caché y tratamiento de errores; texturas y modelos empaquetados localmente. No importar Three.js ni texturas de CDN en producción. Visor SimReady generado es una herramienta de inspección, no el runtime de Deadfall.
- Cámara desacoplada, materiales PBR estilizados, luces y sombras perfiladas, LOD/instancing cuando se midan beneficios. Audio WebAudio, guardado local y adaptación a Capacitor en etapas futuras.
- Pruebas unitarias de lógica con Vitest; prueba de navegador con Playwright si disponible; GitHub Actions de build/test en fase de implementación. Sin servidor, base de datos, cuentas ni telemetría.
- Preservar datos de reglas de VectorFall en adaptaciones TypeScript y testear equivalencia; registrar decisiones e incompatibilidades en docs.

## Contratos de colaboración
Vanguard decide interfaces y rutas antes de paralelizar. La simulación emite estado/transformaciones; el render las consume. Lumen no define reglas de combate. Reactor no altera dirección de arte. Aegis no reescribe funcionalidades salvo tarea separada.

Objetivo futuro: 60 FPS en Galaxy S25; el prototipo se mide también en navegador de escritorio y resoluciones 16:9/20:9. Criterio de estrés futuro de 64 enemigos; no reclamarlo como superado hasta verificarlo en hardware. Android/APK tras validación web.
