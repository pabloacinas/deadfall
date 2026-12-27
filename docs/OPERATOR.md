# Operador de campo y movimiento · DEADFALL 0.1

`src/game/index.ts` exporta `createSimulation(level: Level): Simulation` y `createOperator(): Promise<Operator>`. Copiar `src/game/` y este documento a la raíz del proyecto. El patio aporta `Level`, y el controlador existente gestiona la entrada y el paso fijo. El operador nace con los pies a nivel del suelo, mide aproximadamente 1,80 m en reposo y mira hacia +Z con yaw cero. Su colisión es un círculo de radio 0,35 m en XZ; los brazos y la mochila son elementos visuales.

## Equivalencias con VectorFall

Referencia local de solo lectura `f2b5a49`, en `GameEngine.updatePlayer`, `GameConfig`, `ZombieMap.resolveCircleWalls` y `Collisions.resolveCircleRect`.

| Regla | Kotlin | DEADFALL 0.1 |
|---|---|---|
| Paso y aceleración | 60 Hz. La velocidad se acerca al objetivo con `min(dt × 15,5, 1)`. | Misma respuesta por componente al arrancar, invertir o soltar. `main.ts` suministra el paso. La entrada conserva magnitud analógica hasta 1. |
| Escala | Radio 22 y velocidad 475 en unidades de arena. | Radio 0,35 m y carrera de 5,4 m/s, ajustada para el patio. Una conversión puramente proporcional al radio habría dado 7,56 m/s. |
| Orientación | Apuntado por stick activo; sin él, orientación por velocidad por encima de 20 unidades/s. | Vector `aim` independiente. Si falta o es cero, el desplazamiento efectivo orienta al operador desde aproximadamente 0,318 m/s. Por debajo de ese umbral se conserva el último yaw. |
| Contacto y deslizamiento | Círculo contra cajas por punto más cercano y expulsión; límite con un margen adicional de 6 unidades. | Mismo perfil redondeado en esquina. El límite usa el radio físico. Se elimina la velocidad hacia la superficie y se conserva la componente tangencial. |
| Mapa y salida | Muros y puertas resueltos por el mapa de Kotlin. | Cajas estáticas declaradas en `Level.walls`. `sample(1)` devuelve el último estado simulado; fracciones interpolan posición, velocidad efectiva y yaw por el arco corto. |

El integrador limita cada incremento de traslación a medio radio. Revisa contactos múltiples hasta ocho veces por incremento y conserva la última posición válida si un conjunto de contactos no converge. El punto de aparición debe admitir el círculo completo entre límites y obstáculos; una posición inválida se rechaza al crear la simulación. El estado de juego se resuelve en cada paso; la interpolación visual es lineal en posición y no vuelve a resolver contactos.

## Arte, animación y procedencia

Casco con respirador y marca ámbar, chaleco con radio y bolsillos, mochila asimétrica, guantes, rodilleras y botas. Las mallas y el movimiento se construyen en TypeScript para DEADFALL. En reposo hay respiración y balanceo leve; al correr, la postura, la zancada y el balanceo de brazos responden a la velocidad. Los pies siguen la dirección de desplazamiento estimada, incluso cuando el torso apunta en otra dirección. El suelo se trata como plano. La animación es procedural y la zancada puede deslizar algo al girar, frenar o cambiar de dirección.

- **Arte:** modelo, paleta y animación originales, entregados como código del proyecto. Sin recursos descargados, texturas, GLB ni atribuciones externas para el operador. Se usa Three.js, cuya dependencia ya está incluida en el proyecto con licencia MIT.
- **Referencia visual:** `target-style.webp`, examinada para encuadre, lectura de siluetas y contraste. La autoría y la licencia de esa imagen siguen sin verificar y el modelo no la carga.
- **Referencia funcional:** VectorFall en el commit indicado. Se adaptaron comportamiento y parámetros en TypeScript, sin incorporar archivos Kotlin, modelos ni animaciones del repositorio de referencia. No se encontró un fichero de licencia general en ese commit.
- **Coste geométrico:** 12 mallas, un material de color por vértice y 7.588 triángulos por operador. Las mallas proyectan sombra, que añade su propia pasada de dibujo. Estas cifras no son una medida de FPS del patio.

## Validación aislada

- `npm ci` y `npm test`: 14 pruebas Vitest en 2 archivos. Cubren aceleración, frenado, normalización, apuntado independiente, interpolación, paredes delgadas, esquinas, deslizamiento, límites, posición inicial válida, escala, orientación y articulación en reposo y carrera.
- Comprobación estricta de TypeScript de `src/game/index.ts` y ambas pruebas. Build de Vite con `main.ts` real y un mundo sintético temporal. El `npm run build` directo de la copia sin ese mundo informa que falta `./world`; queda por ejecutar con el patio integrado.
- Navegador de escritorio con WebGL 2 y ambos encuadres reales (65° y 73°). Con una pared que empieza en x = 2 m, el operador se detuvo en x = 1,65 m con velocidad 0. Después mantuvo x = 1,65 m mientras se desplazaba a 3,82 m/s por el lateral y recuperó 5,40 m/s tras rodear el extremo. Se capturaron el reposo, la carrera y un detalle con ambas poses. Las capturas usan geometría e iluminación de prueba.
- Pendiente comprobar la lectura visual en el patio final y el rendimiento en los dispositivos objetivo. Esta fase cubre locomoción en suelo plano y colisiones con cajas estáticas.
