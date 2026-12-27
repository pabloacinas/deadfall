# Dirección artística | acabado objetivo

![Referencia visual proporcionada por Pablo](references/target-style.webp)

**Uso exclusivo como referencia visual interna:** desconocemos autor y licencia de la captura. No incluirla en builds, promoción, repositorios públicos ni archivos del juego. No copiar sus elementos gráficos distintivos, personajes, nombres, interfaz ni disposición exacta.

## Pilares observables
- 3D estilizado, geometrías relativamente simples pero con siluetas claras y volúmenes creíbles; evitar cuerpos de cubos, estilo infantil y materiales excesivamente brillantes.
- Luz direccional cálida y sombras frías marcadas pero suaves. Polvo/niebla localizada y suelo con variación de color. Hierba seca y rocas estilizadas, distribución deliberada del detalle.
- Contenedores y equipamiento con señales de desgaste, materiales mates, escala humana, contraste legible entre operador, amenazas y fondo.
- Cámara elevada (explorar 65–75 grados sobre suelo y comparar 2 encuadres con jugador en movimiento). No calcar la captura ni trasladar su HUD.
- Mantener zonas despejadas para combate; hacer visibles rutas, colisiones y amenazas. Evitar postprocesado que oscurezca demasiado el juego.
- Identidad original: contraste de tonos apagados de suelo y maquinaria con focos ámbar y señales frías; decadencia militar/industrial sin hiperrealismo.

## Pipeline
Usar [SimReady](https://github.com/pabloacinas/simready-3d-assets) para props industriales/almacén, herramientas, muebles, componentes y equipamiento. Seleccionar por ajuste artístico, inspeccionar USD y convertir a GLB con texturas y metadatos. No usar objetos hiperrealistas sin adaptación: ajustar paleta, roughness, contraste, detalle y geometría. Hacer prueba de importación antes de ampliar catálogo. Complementar con recursos originales o licenciados apropiadamente para personajes animados, vegetación, rocas, estructuras y VFX.
- Objetos repetidos: instancing/batching; separar colisión y representación.
- Texturas iniciales 512–1024 px según visibilidad; comprobar memoria GPU, mallas, UV, materiales, dimensiones y pivotes; reducir LOD si necesario.
- Usar sombras selectivas, luces horneadas o AO cuando ayude, partículas limitadas; no perseguir hiperrealismo ni bloom indiscriminado.

## Aprobación visual
Antes de aumentar alcance, entregar al menos 3 capturas reales a resolución 16:9: vista general, zona de vegetación/prop industrial y operador en movimiento. Comparar dos encuadres en conjunto. Documentar fuente, dimensiones, iluminación y limitaciones. Pablo aprueba dirección gráfica. La captura de referencia no cuenta como evidencia de implementación.
