# Visión de Deadfall

## Producto
Supervivencia zombi por oleadas, vista cenital táctica, combates twin-stick, ambiente industrial postapocalíptico estilizado. El objetivo es un producto pulido y legible, no una demo de cubos ni una recreación de un título existente.

Plataforma inicial: web horizontal, teclado/ratón primero, con soporte táctil y mando planificado desde el diseño. Android/APK después de verificar fluidez e interacción móvil. Offline una vez cargados todos los recursos locales; sin cuentas ni backend para el primer alcance.

## Base funcional de VectorFall
Consultar el commit f2b5a4966b717fb1ea2a29e0d1258d8904ada984 y sus README, AGENTS, docs/SUPERVIVENCIA_2.md, docs/BALANCE.md, docs/IMPLEMENTATION_STATUS.md; clases en app/src/main/java/com/vectorfall/game/{engine,entities,maps,weapons,waves,input,persistence}. Mantener la experiencia que gusta a Pablo, no heredar el renderizador GLB específico.
- Movimiento y apuntado independientes; disparo, recarga, dos armas, granadas, esquiva.
- Salud, blindaje, regeneración, compras de suministros, economía/puntos, puertas, generador y mejoras.
- Director de oleadas, enemigos principalmente cuerpo a cuerpo (jefes pueden tener comportamientos especiales), separación de hordas y flow field.
- Mapas originales con sectores, caminos alternativos y estaciones; ajustes de balance tras pruebas.
- Tutorial, récords y guardado local; mantenerlos para fases siguientes.

## Primer entorno (propuesta, no definitivo)
Instalación industrial abandonada parcialmente exterior; patio de carga, almacén, taller y laboratorio como zonas distintas conectadas de forma asimétrica, con rutas circulares y atajos. Vegetación recuperando terreno, roca, contenedores, vallas, maquinaria. El mapa no debe ser un rectángulo cerrado con obstáculos aleatorios. Diseñar rutas de escape, visibilidad de amenazas, puertas, puntos de interés y navegación antes de decorar. Probar escala con un operador. No copiar geometría ni disposición de mapas comerciales: usar principios generales de rutas alternativas, zonas memorables y riesgo/recompensa.

## Futuro, no fase 0.1
Armas, tipos de enemigo, jefes, compras, rondas avanzadas, progresión permanente, objetivos secundarios y extracción opcional. Probar cada sistema antes de incorporar el siguiente.
