# Defensa de S-04 · Simulación de combate 0.2

## Integración

1. Copiar `src/combat/` y `docs/COMBATE.md`. Importar `createCombat` desde `src/combat/index.ts` e inicializarlo con `world.level`. Cada partida, incluido el reinicio, crea una instancia nueva. Mantener el contrato de `src/combat-contracts.ts`.
2. Por cada paso fijo de 1/60 s, llamar a `combat.step(dt, input)`. Para calcular `aim`, restar la posición actual `combat.sample(1).player` al punto XZ bajo el ratón. Enviar `null` cuando no haya dirección. `fire` indica botón sostenido y conserva los clics breves durante un paso, `reload` y `select` son pulsaciones de un paso. Para la pistola debe observarse un paso sin disparo entre dos pulsaciones. Consumir los flancos una sola vez si el acumulador ejecuta varios pasos. En pausa, no llamar a `step`.
3. Por cada render, tomar `combat.sample(alpha)` para cámara, operador, enemigos y HUD. Este método no consume eventos. Llamar a `combat.drain()` una vez por render tras los pasos, actualizar primero el operador y pasar ese estado y eventos a la vista. En un reinicio, llamar también a `combatView.reset()`. `reload` indica segundos pendientes; el evento `reload` indica el comienzo. `seconds` es un contador solo en `countdown` o `break`.
4. `remaining` incluye zombis activos y pendientes. Durante un descanso, `wave` aún señala la oleada completada y `remaining` es cero. En `won` y `lost` la simulación queda congelada; el último lote de eventos todavía puede consumirse.

## Balance de partida

Cuenta atrás de 3 s, descansos de 5 s. Nace un zombi al comenzar cada oleada si hay punto seguro. Los siguientes intentos se separan al menos 0,62 s tras cada aparición y se aplazan al alcanzar ocho activos. El jugador conserva la carrera de 5,4 m/s de 0.1. Empieza con 100 puntos de salud. La mordida quita 22 a 0,79 m o menos con línea libre y provoca 0,60 s de invulnerabilidad global. Tras 6 s sin daño recupera 15 puntos/s.

| Oleada | Zombis totales | Salud por zombi | Velocidad (m/s) |
|---|---:|---:|---:|
| 1 | 4 | 75 | 2,10 |
| 2 | 7 | 90 | 2,40 |
| 3 | 10 | 100 | 2,70 |

| Arma | Cargador | Daño | Intervalo nominal | Recarga | Alcance |
|---|---:|---:|---:|---:|---:|
| Pistola semiautomática | 9 | 38 | 0,24 s | 1,15 s | 19 m |
| Fusil automático | 24 | 25 | 0,11 s | 1,55 s | 24 m |

Los intervalos se aplican al primer paso de simulación que puede disparar, por lo que se redondean al alza a pasos de 60 Hz. Ambas armas empiezan cargadas. R repone el cargador desde una reserva ilimitada; cambiar de arma cancela su recarga, conserva ambos cargadores y mantiene el enfriamiento del último disparo. Se puede recargar durante cuenta atrás y descansos. Solo se puede disparar durante una oleada con un vector de apuntado válido. El disparo va en línea recta desde el centro XZ del operador al primer muro, zombi o límite de alcance. Una pared tiene prioridad en caso de empate.

## Decisiones respecto a VectorFall

- `GameEngine.kt` y `FlowField.kt`: se mantienen movimiento y mira independientes, un campo compartido de búsqueda en anchura y separación local. DEADFALL precalcula conexiones de una cuadrícula de 0,50 m, recalcula el campo cuando cambia la celda objetivo y recorta giros solo por tramos libres para un círculo de 0,30 m. Se verifica todo el tramo de avance contra los obstáculos. La aparición rota entre direcciones de forma determinista; exige una celda conectada, a 5,5 m del operador en S-04 y al menos a 1,3 m de otros zombis. Si no hay sitio, conserva el enemigo en espera. El jugador conserva la locomoción 0.1.
- `Player.kt` y `GameConfig.kt`: se mantienen el retraso y ritmo de recuperación y los 0,60 s de invulnerabilidad. La mordida baja de 34 a 22 para el balance inicial de esta partida. Sin blindaje, ventajas ni esquiva de combate.
- `Weapon.kt` y `WaveDirector.kt`: se adaptan cargadores, selección y recarga por arma. Los proyectiles con tiempo de vuelo y dispersión se sustituyen por un impacto instantáneo y determinista. Las tres oleadas son fijas y no hay variantes de enemigos. Código TypeScript original, sin recursos ni dependencias nuevas.

## Verificación y límites

- `npm ci`, `npm test` y `npm run build` completados en la copia aislada. Pasaron 37 pruebas, 10 de combate. Vitest recorre el mapa real de S-04 y prueba victoria reproducible con 21 bajas, derrota, regeneración, límite simultáneo, impactos contra cobertura, selección, recarga y estados terminales. Vite mantiene el aviso de tamaño del paquete de la entrada existente (633 kB minificados).
- Vista de diagnóstico de navegador con la simulación y las colisiones reales de S-04. Captura en la tercera oleada con 8 activos y 2 pendientes tras 26,3 s simulados. El visor era temporal. El build de la copia comprueba tipos y compila el punto de entrada existente de 0.1; la conexión de combate al HUD, los controles y la vista 3D queda para la integración.
- Colisiones planas con cajas estáticas. El operador no usa los cuerpos enemigos como paredes. La separación de zombis cede si el espacio entre obstáculos no alcanza; los pasos más estrechos que la cuadrícula pueden quedar fuera de la navegación. No se midieron FPS de la partida integrada ni se probó en teléfono.
