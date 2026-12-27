# Third-Party Asset Attributions — DEADFALL (Phase 0.1)

This build includes 3D props derived from the **NVIDIA SimReady Assets** dataset, licensed under **Creative Commons Attribution 4.0 International (CC BY 4.0)**.
Full license text: [`LICENSES/CC-BY-4.0.txt`](LICENSES/CC-BY-4.0.txt) · https://creativecommons.org/licenses/by/4.0/

## NVIDIA SimReady Assets (CC BY 4.0)

- **Author / Licensor:** NVIDIA Corporation
- **Dataset:** [`nvidia/simready-assets`](https://huggingface.co/datasets/nvidia/simready-assets)
- **Pipeline:** Converted from OpenUSD to glTF 2.0 (`.glb`) and optimized non-destructively with Meshoptimizer (`gltfpack 1.3`, `KHR_mesh_quantization`) via local `simready-3d-assets` commit `aa087e0`. Original unconverted/unoptimized assets are retained outside runtime.

| Runtime File | Asset ID | Package ID | Content Hash (SHA-256) | Modifications |
|---|---|---|---|---|
| `world/props/vehicle_forklift_orange_a01.glb` | `vehicle_forklift_orange_a01` | `simready.hf.nvidia.simready-assets.vehicle_forklift_orange_a01.2026.10.10_190706338705` | `090cc900511bb284d16c49d0a4c7618b8513cbe04db86796d42a463b49a041d8` | OpenUSD → glTF 2.0 (Y-up, grounded pivot); Meshoptimizer simplify (-95.0% tris), 512px max texture, quantized; runtime matte roughness calibration |
| `world/props/ibcTank_a02.glb` | `ibcTank_a02` | `simready.hf.nvidia.simready-assets.ibcTank_a02.2026.10.09_054812337193` | `c94ba3f618bf75cd540381e11c0020560b2883c2b6f9a85c85b1037bffcc7898` | OpenUSD → glTF 2.0 (Y-up, grounded pivot); Meshoptimizer simplify (-94.0% tris), 512px max texture, quantized; runtime matte roughness calibration |
| `world/props/drum_steel_a01.glb` | `drum_steel_a01` | `simready.hf.nvidia.simready-assets.drum_steel_a01.2026.10.09_011312912512` | `91d7e9d449b062b189735b28a1ded603d36b771b078fa54cda9de26eb0e579e5` | OpenUSD → glTF 2.0 (Y-up, grounded pivot); Meshoptimizer simplify (-95.7% tris), 512px max texture, quantized; runtime matte roughness calibration |
| `world/props/pallet_wood_recycled_a05.glb` | `pallet_wood_recycled_a05` | `simready.hf.nvidia.simready-assets.pallet_wood_recycled_a05.2026.10.09_144651003373` | `af55236877171154f1132a84cac0612733f9092c1377da48080ca54020c875f7` | OpenUSD → glTF 2.0 (Y-up, grounded pivot); Meshoptimizer simplify (-75.0% tris), 512px max texture, quantized; runtime matte roughness calibration |
| `world/props/storage_crate_plasticBlack_a01.glb` | `storage_crate_plasticBlack_a01` | `simready.hf.nvidia.simready-assets.storage_crate_plasticBlack_a01.2026.12.10_233142204575` | `ebc763d15cff9c76bce98ba0840d0df54041388e23fa99ef3dd21b06cfcb766c` | OpenUSD → glTF 2.0 (Y-up, grounded pivot); Meshoptimizer simplify (-68.2% tris), 512px max texture, quantized; runtime matte roughness calibration |
| `world/props/barrier_wall_plastic_orange_a03.glb` | `barrier_wall_plastic_orange_a03` | `simready.hf.nvidia.simready-assets.barrier_wall_plastic_orange_a03.2026.10.08_220501095850` | `f60a85b8344c160e56b4b378cb439d127e1d1de19f9454496be96c2663ddb7b1` | OpenUSD → glTF 2.0 (Y-up, grounded pivot); Meshoptimizer simplify (-90.8% tris), 512px max texture, quantized; runtime matte roughness calibration |
| `world/props/palletJack_heavyDuty_a01.glb` | `palletJack_heavyDuty_a01` | `simready.hf.nvidia.simready-assets.palletJack_heavyDuty_a01.2026.10.09_143317633703` | `e94e0f39a2419e37b3e50cdfb28b1a13c8800aacc2dd87498ced4d54858307dd` | OpenUSD → glTF 2.0 (Y-up, grounded pivot); Meshoptimizer simplify (-96.0% tris), 512px max texture, quantized; runtime matte roughness calibration |

## Original Procedural Assets (DEADFALL)

All architectural structures (partial industrial hangar, corrugated shipping containers, generator skid, perimeter curbs/fences), sculpted stylized rocks, instanced dry grass/scrub, procedural PBR textures (ground, concrete, corrugated steel, stone, dust, sky environment), and lighting rigs in `src/world/` are original assets created for DEADFALL.
