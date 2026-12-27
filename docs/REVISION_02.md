# Defensa de S-04 · Revisión de la fase 0.2

Partida integrada c701a12. AEGIS probó la compilación de producción con npm run preview y ?qa en Chromium, WebGL 2, Intel UHD Graphics y Direct3D 11. El primer envío al renderizador llegó a los 1.676 ms. No hubo errores de consola, de página ni peticiones fallidas.

## Jugabilidad

Se automatizaron entradas de teclado y puntero, usando la posición proyectada del torso para orientar el fusil. Se completaron las tres oleadas con 21 bajas y un máximo de ocho enemigos activos. Se comprobó la derrota por contacto y el reinicio con 100 de salud, pistola y cero bajas. La victoria automatizada demuestra que la partida se puede completar. Queda por ajustar la dificultad con jugadores.

Se comprobaron movimiento, disparo semiautomático y automático, recarga, cambio de cámara, cubierta de S-04, pausa, redimensionado y reanudación. Los indicadores caben en 1920 × 1080 y 1600 × 720. Las seis capturas de la partida están en el canal DEADFALL.

## Rendimiento a 1920 × 1080 con resolución adaptativa

| Tramo | Duración | FPS | p95 en ms | Más de 25 ms | Llamadas medias | Triángulos medios | Escala media |
|---|---:|---:|---:|---:|---:|---:|---:|
| Menú inicial | 6,01 s | 22,95 | 100,0 | 82,61 % | 112 | 272 619 | 0,88 |
| Partida completa | 34,30 s | 32,25 | 49,9 | 75,59 % | 114 | 261 902 | 0,68 |
| Cinco o más activos | 4,20 s | 32,16 | 34,1 | 77,04 % | 122 | 285 088 | 0,67 |
| Tercera oleada | 13,58 s | 31,23 | 50,0 | 78,07 % | 108,3 | 251 242 | 0,67 |

Los dos últimos tramos están incluidos en la partida. El percentil 95 indica el tiempo que no superó el 95 % de los fotogramas. Pico durante la partida de 140 llamadas y 303 869 triángulos con sombras. La escala interna cambia durante la prueba. Para comparar con 0.1 hay que repetir ambas versiones en la misma GPU. La GTX 1650 Ti de pruebas previas y la Intel UHD de esta partida no son equivalentes.

## Seguimiento

- Tras la auditoría, f881286 limpia el efecto de daño y la marca de impacto en el mismo instante en que se pausa o termina la partida. Compilación correcta y 41 pruebas superadas, incluida la regresión del HUD con DOM simulado. Las capturas y métricas corresponden a c701a12.
- Queda medir el coste de pasar de 20 a 23 programas gráficos al entrar en combate. Vite avisa del tamaño de la entrada de 672 kB (183 kB gzip). Priorizar el tiempo de fotograma en la GPU integrada antes de aumentar la carga del mapa.
- Sin pruebas en Galaxy S25 ni de controles táctiles. La fase 0.3 queda sujeta a aprobación.
