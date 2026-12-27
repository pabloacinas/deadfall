# 0.1 | Patio de trasiego

1. Vanguard prepara Vite y el bucle de 60 Hz con interpolación, entradas y cámara. Se conservan aceleración, orientación y deslizamiento de GameEngine de VectorFall f2b5a49. No se porta Android. Contratos en src/contracts.ts.
2. Lumen crea src/world/index.ts con createWorld(scene: Scene): Promise<World>. Patio abierto con dos recorridos enlazados, nave parcial, maquinaria y márgenes naturales. Límites y colisiones en metros. Contraste cálido/frío y polvo. SimReady aa087e0 en lectura, conversión y gltfpack fuera del repositorio de referencia. Registrar licencias y coste antes/después.
3. Reactor crea src/game/index.ts con createSimulation(level: Level): Simulation y createOperator(): Promise<Operator>. Lógica pura, pruebas de movimiento y colisión, operador articulado a escala. Trabaja en copia separada en paralelo con Lumen.
4. Vanguard integra y contrasta encuadres de 65 y 73 grados. Aegis verifica build, pruebas, recorridos, consola, 16:9 y 20:9, carga, FPS, llamadas de dibujo y triángulos. Entregar tres capturas reales como mínimo y detenerse para revisión. Sin combate, publicación ni fusión.
