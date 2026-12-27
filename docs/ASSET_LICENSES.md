# Registro de recursos y licencias

Registro verificado de recursos de la fase **0.1 — Visual Prototype (Patio de trasiego)**. Ningún recurso se carga desde CDN en runtime; todos los GLB optimizados residen localmente en `public/world/props/` con atribuciones en `public/ATTRIBUTIONS.md` y texto íntegro de licencia en `public/LICENSES/CC-BY-4.0.txt`.

| Recurso | Origen | Licencia | Cambios | Uso |
|---|---|---|---|---|
| `docs/references/target-style.webp` | Captura adjuntada por Pablo para inspiración | Autor/licencia no verificados | Ninguno | Documentación privada, no runtime ni promoción |
| `public/world/props/vehicle_forklift_orange_a01.glb` | NVIDIA SimReady (`nvidia/simready-assets`), `package_id: simready.hf.nvidia.simready-assets.vehicle_forklift_orange_a01.2026.10.10_190706338705`, `sha256: 090cc900511bb284d16c49d0a4c7618b8513cbe04db86796d42a463b49a041d8` | CC BY 4.0 (verificado en `.metadata/LICENSE.txt` y cabecera GLB) | Conversión USD→GLB (SimReady `aa087e0`), Meshoptimizer `gltfpack 1.3` (`-95.0%` tris, `-97.8%` peso, 512 px máx., cuantizado), calibración mate en runtime | Runtime 0.1 (carretilla elevadora, circuito oeste) |
| `public/world/props/ibcTank_a02.glb` | NVIDIA SimReady (`nvidia/simready-assets`), `package_id: simready.hf.nvidia.simready-assets.ibcTank_a02.2026.10.09_054812337193`, `sha256: c94ba3f618bf75cd540381e11c0020560b2883c2b6f9a85c85b1037bffcc7898` | CC BY 4.0 (verificado en `.metadata/LICENSE.txt` y cabecera GLB) | Conversión USD→GLB, Meshoptimizer (`-94.0%` tris, `-93.0%` peso, 512 px máx., cuantizado), calibración mate en runtime | Runtime 0.1 (depósitos IBC industriales) |
| `public/world/props/drum_steel_a01.glb` | NVIDIA SimReady (`nvidia/simready-assets`), `package_id: simready.hf.nvidia.simready-assets.drum_steel_a01.2026.10.09_011312912512`, `sha256: 91d7e9d449b062b189735b28a1ded603d36b771b078fa54cda9de26eb0e579e5` | CC BY 4.0 (verificado en `.metadata/LICENSE.txt` y cabecera GLB) | Conversión USD→GLB, Meshoptimizer (`-95.7%` tris, `-88.9%` peso, 512 px máx., cuantizado), calibración mate en runtime | Runtime 0.1 (bidones de acero en nave y patio) |
| `public/world/props/pallet_wood_recycled_a05.glb` | NVIDIA SimReady (`nvidia/simready-assets`), `package_id: simready.hf.nvidia.simready-assets.pallet_wood_recycled_a05.2026.10.09_144651003373`, `sha256: af55236877171154f1132a84cac0612733f9092c1377da48080ca54020c875f7` | CC BY 4.0 (verificado en `.metadata/LICENSE.txt` y cabecera GLB) | Conversión USD→GLB, Meshoptimizer (`-75.0%` tris, `-44.6%` peso, 512 px máx., cuantizado), calibración mate en runtime | Runtime 0.1 (palets de madera en nave y carga) |
| `public/world/props/storage_crate_plasticBlack_a01.glb` | NVIDIA SimReady (`nvidia/simready-assets`), `package_id: simready.hf.nvidia.simready-assets.storage_crate_plasticBlack_a01.2026.12.10_233142204575`, `sha256: ebc763d15cff9c76bce98ba0840d0df54041388e23fa99ef3dd21b06cfcb766c` | CC BY 4.0 (verificado en `.metadata/LICENSE.txt` y cabecera GLB) | Conversión USD→GLB, Meshoptimizer (`-68.2%` tris, `-69.6%` peso, 512 px máx., cuantizado), calibración mate en runtime | Runtime 0.1 (cajas industriales apiladas sobre palets) |
| `public/world/props/barrier_wall_plastic_orange_a03.glb` | NVIDIA SimReady (`nvidia/simready-assets`), `package_id: simready.hf.nvidia.simready-assets.barrier_wall_plastic_orange_a03.2026.10.08_220501095850`, `sha256: f60a85b8344c160e56b4b378cb439d127e1d1de19f9454496be96c2663ddb7b1` | CC BY 4.0 (verificado en `.metadata/LICENSE.txt` y cabecera GLB) | Conversión USD→GLB, Meshoptimizer (`-90.8%` tris, `-95.0%` peso, 512 px máx., cuantizado), calibración mate en runtime | Runtime 0.1 (barrera de obra central y borde oeste) |
| `public/world/props/palletJack_heavyDuty_a01.glb` | NVIDIA SimReady (`nvidia/simready-assets`), `package_id: simready.hf.nvidia.simready-assets.palletJack_heavyDuty_a01.2026.10.09_143317633703`, `sha256: e94e0f39a2419e37b3e50cdfb28b1a13c8800aacc2dd87498ced4d54858307dd` | CC BY 4.0 (verificado en `.metadata/LICENSE.txt` y cabecera GLB) | Conversión USD→GLB, Meshoptimizer (`-96.0%` tris, `-95.2%` peso, 512 px máx., cuantizado), calibración mate en runtime | Runtime 0.1 (transpaleta hidráulica, circuito este) |
| `src/world/{architecture,nature,textures,lighting}.ts` | Creación original para DEADFALL | Propiedad del proyecto DEADFALL | N/A | Runtime 0.1 (nave parcial, contenedores corrugados, rocas estilizadas, hierba instanciada, polvo y texturas PBR procedurales) |

## Métricas de optimización SimReady (antes vs. después)

Originales sin optimizar y caché USD conservados fuera del repositorio de runtime (`work_deadfall_01/`). Ningún archivo fue modificado en `simready-3d-assets` ni en `vectorfall`.

| Asset ID | Dimensión Y-up (m) | Tris original | Tris runtime | Reducción tris | Peso original (MB) | Peso runtime (MB) | Reducción peso | Textura máx. |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `vehicle_forklift_orange_a01` | 0.82 × 1.96 × 1.89 | 329,976 | 16,519 | -95.0% | 22.95 | 0.50 | -97.8% | 512 px |
| `ibcTank_a02` | 1.05 × 1.20 × 1.26 | 135,566 | 8,130 | -94.0% | 9.86 | 0.69 | -93.0% | 512 px |
| `drum_steel_a01` | 0.64 × 0.87 × 0.66 | 100,452 | 4,294 | -95.7% | 7.67 | 0.86 | -88.9% | 512 px |
| `pallet_wood_recycled_a05` | 1.19 × 0.12 × 0.90 | 9,173 | 2,293 | -75.0% | 1.33 | 0.74 | -44.6% | 512 px |
| `storage_crate_plasticBlack_a01` | 0.40 × 0.23 × 0.60 | 43,934 | 13,956 | -68.2% | 3.96 | 1.20 | -69.6% | 512 px |
| `barrier_wall_plastic_orange_a03` | 1.83 × 2.04 × 0.47 | 287,330 | 26,310 | -90.8% | 20.23 | 1.00 | -95.0% | 512 px |
| `palletJack_heavyDuty_a01` | 0.68 × 1.20 × 1.60 | 380,248 | 15,201 | -96.0% | 26.30 | 1.25 | -95.2% | 512 px |
| **Total (7 assets en runtime)** | — | **1,286,679** | **86,703** | **-93.3%** | **92.30** | **6.24** | **-93.2%** | **512 px** |

> Nota de selección: `airSystem_compressor_a01` fue evaluado en caché externa y descartado para runtime al comprobar sus dimensiones reales (`0.35 × 0.27 × 0.22 m`, componente automotriz en lugar de compresor industrial de nave) y su excesiva densidad original (`433,317` tris, `30.6 MB`). En su lugar se modeló un grupo electrógeno industrial a escala real en `src/world/architecture.ts`.

## NVIDIA SimReady
Fuente: https://huggingface.co/datasets/nvidia/simready-assets — catálogo declarado CC BY 4.0. Verificar licencia de cada activo; conservar autor, identificador y URL exacta, revisión/hash y modificaciones, notificaciones requeridas e información de CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Mantener ATTRIBUTIONS.md y licencias junto a distribución cuando corresponda.
No incorporar recursos de terceros extraídos de juegos comerciales ni con licencia incompatible. Revisar por separado los derechos de marcas y otros elementos. No subir cachés USD ni duplicados al repo. Las referencias de inspiración no se empaquetan como recursos del juego.
