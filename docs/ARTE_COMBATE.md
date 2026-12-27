# Arte y efectos de combate · DEADFALL 0.2

Módulo visual de combate entregado en `src/combat-view/**` bajo el contrato `src/combat-contracts.ts`. Exporta `createCombatView(scene: Scene, operator: Operator): Promise<CombatView>` desde `src/combat-view/index.ts`. No modifica el operador original (`src/game/**`), el patio (`src/world/**`) ni los contratos compartidos.

## Integración en el bucle principal

1. Crear la vista tras construir la escena y el operador (`const combatView = await createCombatView(scene, operator)`), antes de `renderer.compileAsync(scene, camera)` para precompilar todos los programas de piel, armas y efectos sin tirones en partida.
2. En cada fotograma, actualizar `operator.update(dt, frame.player)` **antes** de llamar a `combatView.update(dt, frame, events)`. La vista opera sobre los brazos del rig existente del operador sin alterar su locomoción de piernas ni su animación base de torso y cabeza.
3. En cada reinicio de sesión, llamar a `combatView.reset()`: oculta y limpia todos los zombis, cadáveres, trazadoras, fogonazo y partículas reutilizando las mismas mallas y pools en memoria.
4. El HUD, la mirilla y las alertas de daño en pantalla quedan fuera de este módulo (a cargo de Vanguard).

## Zombis estilizados y variantes

Construidos en TypeScript con el mismo lenguaje escultórico del operador (`loft` de secciones orgánicas y volúmenes biselados con oclusión ambiental horneada en color por vértice), evitando bloques primitivos e iluminación plana. Cada zombi es una única `SkinnedMesh` con esqueleto compartido de 11 huesos (`pelvis`, `chest`, `head`, brazos/antebrazos y muslos/pantorrillas) y pesos suaves en cintura, cuello, hombros, codos y rodillas.

- **Silueta y postura inequívocas (65° y 73°):** torso encorvado hacia delante, hombros elevados, cabeza ladeada con cuencas oculares sombreadas y brazos alargados hacia el objetivo con manos en garra, diferenciables al instante del operador erguido con casco y banda ámbar.
- **Tres variantes deterministas según `zombie.id`:**
  - `worker` (Operario de carga): mono azul-pizarra desgastado, tirante reflectante apagado, hombro rasgado y restos de casco de obra ladeado.
  - `hazmat` (Técnico de contención): traje verde-musgo sucio más corpulento, capucha caída formando collar ancho, filtro dorsal roto ladeado y restos de respirador.
  - `guard` (Vigilante de patio): complexión más enjuta, chaleco carbón abierto sobre camisa granate desgarrada, hombrera desplazada y venda clara en la cabeza.
- **Animaciones procedurales:**
  - **Marcha:** zancada cojeante y asimétrica desfasada por `id` para evitar sincronización en grupos de hasta 8 enemigos; se acopla a `zombie.speed` y acentúa ligeramente la cojera cuando `health < 1`.
  - **Ataque (`zombie.attack`):** carga breve elevando brazos y torso seguida de un zarpazo frontal amplio muy legible desde vista cenital.
  - **Impacto (`zombie.hit`):** sacudida física (flinch) de pecho y cabeza acompañada de un pulso emisivo cálido-rojizo moderado (`emissiveIntensity <= 0.38`) que conserva intacto el volumen 3D sin recompilar shaders.
  - **Muerte (evento `kill`):** al salir de `frame.zombies` con evento `kill`, el slot pasa a estado de caída (`0,56 s`) con polvo al golpear el suelo, permanece tendido `1,45 s` y se retira hundiéndose suavemente `0,65 s` (desactivando sombra al hundirse y sin alterar `transparent`). El pool mantiene 12 slots reutilizables (hasta 8 vivos simultáneos + 4 en secuencia de muerte).

## Armas del operador y postura de brazos

Ambas armas se montan sobre `Jacket and field pack` del rig del operador (heredando respiración e inclinación de carrera) y resuelven ambos brazos mediante cinemática inversa analítica de 2 segmentos sin torsiones en hombros ni muñecas:

- **Pistola táctica (`pistol`):** corredera acero cepillado oscuro, empuñadura polímero, linterna compacta y punto de mira crema; postura táctica a dos manos delante del pecho.
- **Fusil táctico (`rifle`):** cajón oscuro, guardamanos oliva-gris de alto contraste cenital, cargador curvo, culata apoyada en hombro derecho, óptica holográfica con acento ámbar y cañón largo con bocacha; mano derecha en pistolete y mano izquierda adelantada en guardamanos.
- **Estados:** retroceso amortiguado en cada evento `shot`, inclinación lateral y recorrido de mano izquierda durante `frame.reload > 0`, transición breve al recibir `switch` y descenso postural en `stage === 'lost'`.

## Efectos visuales reutilizables (`src/combat-view/vfx.ts`)

Todos los efectos usan texturas procedurales `DataTexture` de 64×64 / 64×16 (sin dependencia de DOM en pruebas ni cargas de red) y pools con memoria fija y cero asignaciones por fotograma:

- **Fogonazo:** doble plano cruzado aditivo + núcleo brillante en la boca real del cañón (`58–72 ms`), más compacto en pistola y más alargado en fusil, sin añadir luces dinámicas extra.
- **Trazadoras:** 1 `InstancedMesh` (hasta 24 simultáneas) de planos cruzados visibles tanto a 65° como a 73°, con cola rápida hacia el punto real de impacto (`event.to`).
- **Chispas y casquillos:** 1 `InstancedMesh` aditivo (hasta 96 instancias) para destellos de impacto, rebotes metálicos en muro (`hit === 'wall'`) y casquillos expulsados.
- **Polvo e impacto orgánico:** 1 `InstancedMesh` alfa suave (hasta 128 instancias) para polvo de hormigón en muros, impacto oscuro-carmesí sobrio en zombis (`hit === 'zombie'`), ráfaga de baja (`kill`), polvo al caer cadáveres y feedback sutil de golpe recibido (`hurt`).

## Coste geométrico y rendimiento medido

### Presupuesto por recurso

| Recurso | Mallas | Triángulos | Material / Estrategia |
|---|---:|---:|---|
| Zombi `worker` | 1 `SkinnedMesh` | 1 616 | `MeshStandardMaterial` vertex colors (geometría compartida) |
| Zombi `hazmat` | 1 `SkinnedMesh` | 1 712 | `MeshStandardMaterial` vertex colors (geometría compartida) |
| Zombi `guard` | 1 `SkinnedMesh` | 1 776 | `MeshStandardMaterial` vertex colors (geometría compartida) |
| Pistola táctica | 1 `Mesh` | 1 080 | `MeshStandardMaterial` vertex colors (compartido con fusil) |
| Fusil táctico | 1 `Mesh` | 1 836 | `MeshStandardMaterial` vertex colors (compartido con pistola) |
| Trazadoras + Chispas + Polvo | 3 `InstancedMesh` | Dinámico (4–6 tris/inst.) | `MeshBasicMaterial` + `DataTexture` 64 px, `count = 0` inactivo |

### Medición en navegador con datos sintéticos sobre el patio real

Entorno medido: navegador Chromium de escritorio (WebGL 2, `ANGLE NVIDIA GeForce GTX 1650 Ti Direct3D11`), viewport `1904×1080`, sin errores WebGL ni de consola, tramos continuos de 6 s por escenario:

| Escenario | Lienzo interno | FPS med | p95 / máx | > 25 ms | Calls med (máx) | Tris med (máx) | CPU med / p95 | Programas |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Reposo (0 zombis, 65°) | `1689×950` (escala 0,88) | 58,4 | 17,0 / 33,6 ms | 2,85 % | 112 (112) | 272 619 (272 619) | 2,08 / 3,20 ms | `[23, 23]` |
| 8 zombis + fusil + VFX (65°) | `1689×950` (escala 0,88) | **59,9** | **16,9 / 33,2 ms** | **0,28 %** | 134,7 (142) | 299 450 (307 185) | 2,41 / 3,90 ms | `[23, 23]` |
| 8 zombis + fusil + VFX (73°) | `1920×1080` (escala 1,00) | **59,9** | **17,0 / 33,3 ms** | **0,28 %** | 149,7 (158) | 321 191 (323 740) | 2,52 / 4,40 ms | `[23, 23]` |

- **Delta real de 8 zombis + fusil + efectos en 65°:** `+22,7` draw calls medias (incluyendo pasada de sombra de los 8 zombis y efectos), `+26 831` triángulos medios, `+0,33 ms` de CPU medio y **0 recompilaciones de shaders** (`[23, 23]` constantes).
- **Verificación de `reset()`:** tras ejecutar `reset()` en mitad de combate activo, los zombis visibles pasan a `0` y todos los grupos de VFX quedan inactivos manteniendo intacto el pool en escena.
- **Verificación de S-04:** la ocultación de cubierta del hangar y las sombras interiores siguen operando sin interferencias con los zombis ni las trazadoras.

## Procedencia y licencias

- **Código, modelos 3D, rig de zombis, armas y texturas VFX (`src/combat-view/**`):** creación 100 % original para DEADFALL en TypeScript. Sin recursos descargados, sin GLB externos nuevos, sin servicios de pago y sin dependencias adicionales fuera de Three.js (MIT, ya presente en `package.json`).
- **Referencia visual:** `docs/references/target-style.webp` consultada solo para legibilidad de trazadoras, contraste y encuadre; no se incluye ni se carga en runtime.

## Limitaciones conocidas

- Las mediciones se realizaron con datos sintéticos en GPU de escritorio (`GTX 1650 Ti`); falta la auditoría integrada con la simulación de Reactor, controles/HUD de Vanguard y prueba en móvil físico (`Galaxy S25`) o GPU integrada.
- Los zombis usan `SkinnedMesh` individuales (`1 draw call` por enemigo vivo + sombra); es óptimo para 8 simultáneos en 0.2, pero si en fases futuras se escalase a 64 enemigos convendrá evaluar batching/VAT (vertex animation textures) o LOD sin sombras a distancia.
- La recarga del operador anima la trayectoria del arma y la mano izquierda, pero no desprende un cargador independiente como malla física separada.
