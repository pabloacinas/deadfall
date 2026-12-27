# DEADFALL

Videojuego original de supervivencia zombi por oleadas, con cámara cenital elevada, gráficos 3D estilizados y desarrollo web-first. Proyecto independiente de VectorFall, cuyas mecánicas y código se estudian y portan selectivamente.

## Inicio para el equipo OpenBot

- [AGENTS.md](AGENTS.md): reglas compartidas y límites.
- [Contexto y diseño del producto](docs/GAME_DESIGN.md).
- [Dirección artística y referencia visual](docs/ART_DIRECTION.md).
- [Arquitectura propuesta](docs/ARCHITECTURE.md).
- [Roadmap y primera misión](docs/ROADMAP.md).
- [Configuración OpenBot, prompts y flujo](docs/OPENBOT.md).
- [Registro de recursos](docs/ASSET_LICENSES.md).

Referencias de código (solo lectura):
- [VectorFall](https://github.com/pabloacinas/vectorfall/tree/f2b5a4966b717fb1ea2a29e0d1258d8904ada984): diseño y mecánicas probadas en la base original.
- [SimReady 3D Assets](https://github.com/pabloacinas/simready-3d-assets/tree/aa087e0025e18dbbbec24329d0355a719680ecd5): pipeline de búsqueda, descarga, conversión y ensamblado de recursos 3D.

## 0.2 · Defensa de S-04

Probado con Node.js 24. Desde la raíz, ejecuta `npm ci` y luego `npm run dev`. Abre la dirección local indicada por Vite en un navegador con WebGL 2.

Pulsa **Intro** para defender S-04 durante tres oleadas de 4, 7 y 10 zombis. Si te hieren, evita el contacto durante seis segundos para empezar a recuperar salud.

| Acción | Control |
|---|---|
| Movimiento | WASD o flechas |
| Apuntar y disparar | Ratón y botón izquierdo |
| Pistola semiautomática | 1 y un clic por disparo |
| Fusil automático | 2 y mantener el botón pulsado |
| Recarga manual con reserva ilimitada | R |
| Alternar entre 65° y 73° | C |
| Pausar o reanudar | Esc. También se pausa al perder el foco |
| Reintentar tras victoria o derrota | Intro |

[Reglas de combate](docs/COMBATE.md) · [Animaciones y efectos](docs/ARTE_COMBATE.md)

Desde el inicio, ve hacia la izquierda hasta la carretilla, rodea el contenedor ocre y entra en la nave por el sur. Sal por el paso este y cruza al otro lado del patio entre los contenedores. El pasillo central devuelve al inicio.

Ejecuta `npm test` y `npm run build`. Para revisar la compilación, usa `npm run preview`. Añade `?qa` a la URL para registrar en `window.deadfall.samples` hasta 36 000 fotogramas (tiempo desde navegación y duración en ms, llamadas, triángulos, X, Z, velocidad, escala adaptativa, ms de CPU hasta enviar el fotograma, programas gráficos, zombis activos, bajas y oleada). En ese modo, window.deadfall ofrece state(), mode() y project(x,z) para consultar el estado, el modo y la posición en pantalla del torso. Incluye sombras. Usa `?quality=fast` para desactivar el suavizado de bordes o `?qa&fixed` para medir sin adaptación. La resolución interna se limita a unos 2,07 millones de píxeles (margen del 2 % por eje para evitar reescalados mínimos) y se reduce por etapas si el promedio baja de 52 FPS durante dos segundos consecutivos. También baja un nivel si más del 5 % de los fotogramas superan 25 ms en dos ventanas consecutivas de un segundo. Se recupera gradualmente a partir de 58 FPS sostenidos. El techo del hangar S-04 se desvanece al aproximarte y reaparece al salir. La marca `deadfall-first-render` indica el primer envío al renderizador.

[Resultados y rendimiento 0.2](docs/REVISION_02.md) · [Operador y simulación](docs/OPERATOR.md) · [Atribuciones](public/ATTRIBUTIONS.md)

![Referencia de acabado visual aportada por Pablo; no es una captura de Deadfall](docs/references/target-style.webp)
