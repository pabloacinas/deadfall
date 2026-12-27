# Instrucciones comunes de Deadfall

## Propósito y límites
- Proyecto nuevo, Three.js + TypeScript + Vite, web primero. Android mediante empaquetado híbrido solo tras validación web/móvil.
- VectorFall es referencia funcional de solo lectura (commit f2b5a49); no modificarlo, no trasladar todo el código Kotlin literalmente.
- SimReady es herramienta de adquisición/conversión de solo lectura. Las mejoras a esa herramienta se proponen por separado.
- Estética 3D estilizada, oscura y atmosférica. La imagen de docs/references/target-style.webp es referencia de acabado y encuadre, no plantilla que copiar.
- Crear personajes, niveles, HUD, nombres, efectos y demás recursos originales o con licencias adecuadas. No reproducir mapas, personajes, arte, interfaces ni música de juegos comerciales.

## Roles
VANGUARD (orquestación/integración), LUMEN (3D/arte/mapa), REACTOR (gameplay), AEGIS (QA/rendimiento). Ver docs/OPENBOT.md para instrucciones de cada rol.
- Solo Vanguard asigna tareas, prioriza y coordina cambios compartidos. Cada especialista informa con archivos, pruebas, evidencias y bloqueos.
- No iniciar trabajo no asignado. No modificar simultáneamente los mismos archivos. Usar ramas o worktrees por tarea cuando estén disponibles; en un workspace único, secuenciar ediciones.
- Máximo dos agentes activos de implementación; Aegis interviene en la revisión, no en bucle continuo.
- No crear subagentes adicionales, servicios de pago, automatizaciones permanentes ni llamadas a APIs facturables sin autorización.
- No cambiar permisos, credenciales, visibilidad o repositorios externos. Los permisos de la rama de trabajo se detallan en Trazabilidad.
- No guardar tokens, cachés del dataset, dependencias instaladas ni archivos fuente masivos en Git. No descargar el catálogo completo.
- Leer README, docs/GAME_DESIGN.md, docs/ART_DIRECTION.md, docs/ARCHITECTURE.md, docs/ROADMAP.md y docs/ASSET_LICENSES.md antes de iniciar.

## Calidad
- Evidencia real: build, tests y capturas del navegador; no afirmar pruebas en hardware si no se hicieron.
- Mantener la simulación separada del render; datos de niveles y reglas versionados, APIs y responsabilidades explícitas.
- Registrar recursos, licencias, cambios y presupuestos de rendimiento. Verificar los resultados de conversión de SimReady antes de importar.
- Si falta acceso o herramienta, declarar el bloqueo y proponer una alternativa sin coste. Preguntar a Pablo si cambia alcance, presupuesto o dirección visual.
- En cada entrega: objetivo, cambios, commit/rama, comandos ejecutados, resultados reales, captura/evidencia, limitaciones y siguiente paso.

## Trazabilidad
- Vanguard registra cada avance coherente y verificado en un commit con mensaje en español en la rama de trabajo, sin esperar al cierre de fase.
- Entregar la rama, los identificadores de los commits y las pruebas. No generar ni entregar ZIP salvo petición expresa de Pablo.
- Vanguard hará push de cada avance verificado a la rama de trabajo en GitHub. Fusionar en main, publicar o desplegar el juego o avanzar de fase requiere aprobación de Pablo.
