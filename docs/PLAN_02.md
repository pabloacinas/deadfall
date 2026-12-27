# 0.2 · Defensa de S-04

Pablo aprobó pasar de fase tras probar la cubierta y el rendimiento de 0.1. Base bc6a0b7, rama fase/0.2-combate. Conservamos el patio y las dos cámaras. No fusionar en main.

Objetivo jugable: sobrevivir a tres oleadas cortas en una sesión reiniciable. Propuesta de balance inicial: 4, 7 y 10 zombis, máximo 8 simultáneos. Pistola precisa y fusil automático, cargadores y recarga con reserva ilimitada para que sea posible terminar sin economía. Sin tiendas, ventajas, jefes ni expansión del mapa.

- Reactor entrega src/combat/index.ts con createCombat(level: Level): Combat. Simulación a 60 Hz sin DOM ni Three.js, locomoción de 0.1, navegación con obstáculos, impactos bloqueados por muros, daño de contacto y recuperación inspirados en VectorFall. Inicio en countdown de 3 s, descansos de 5 s, victoria o derrota. Tests deterministas.
- Lumen entrega src/combat-view/index.ts con createCombatView según src/combat-contracts.ts. Zombis originales reconocibles en movimiento, armas visibles en el operador, trazadoras e impactos legibles. Reutilización de recursos. El operador se actualiza antes que la vista. Mantener el comportamiento de S-04.
- Vanguard integra el bucle, el HUD y las entradas. Clic izquierdo para disparar, R recarga, 1 y 2 seleccionan arma, C cámara, Esc pausa, Intro inicia o reinicia desde resultado. Pausa al perder foco. Simulación y vista comparten exclusivamente datos y eventos.
- Aegis verifica controles, victoria, derrota, reinicio, colisiones y visibilidad, coste de oleada frente a reposo y capturas reales. Medir tiempos de fotograma, carga, FPS, llamadas y triángulos. Evaluar en navegador antes de plantear 0.3.
