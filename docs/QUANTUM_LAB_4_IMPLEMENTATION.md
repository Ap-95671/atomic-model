# Quantum Atom Lab 4 development report

This historical record covers the 3.1–3.3 increments. Later numerical propagation
and optical work are in the [continuation report](QUANTUM_LAB_4_CONTINUATION.md).
The [current development preview](DEVELOPMENT_PREVIEW.md) covers Live Atom, the
redesigned workspace and the current verification matrix.

## 3.1 baseline and startup

**Implemented and validated.** Verified the integration commit and PR stack in
the [roadmap](QUANTUM_LAB_4_ROADMAP.md). The original Pygame files match the
initial commit. Both frontend builds pass with no oversized-chunk advisory.
Atomic Explorer starts at the occupied hydrogen 1s state and identifies the
analytical Coulomb and illustrative effective-charge classifications explicitly.

The frontend defers the shared Three.js viewer until a route needs it. A
navigation revision prevents a finished download from creating a hidden atomic
viewer or submitting obsolete atomic calculations. A Playwright regression
holds the real download open while switching routes, then verifies zero atomic
requests until the workspace is revisited and one viewer on return. Shared
renderer disposal still runs on document teardown. Pages retained in the back
and forward cache keep their resources so the browser can restore them.

The integrated build reproduced a public ASGI regression when several fresh
browser contexts exhausted the asset burst and shared JS received HTTP 429.
The independent static asset buckets now allow 64 requests per address and 96
globally per burst. The sustained static rates, scientific API budgets and
deployment settings retain their existing values.

Baseline rerun at `d8d1a64` on 29 November 2026: 139 Python tests, 5,356 browser
reference-vector checks, 2,457 configuration/property checks, four frontend
lifecycle checks, 155 full-local Chrome workflows, and 16 static Chrome
workflows each against both the local artifact and deployed HTTPS build. The
startup change passed the added regression, 16 static workflows, both
TypeScript builds, and the existing browser science and lifecycle scripts.
See the [performance measurements](PERFORMANCE_BENCHMARKS.md).

## 3.2 rendering increment

**Implemented and validated** for the tested WebGL2 Atomic Explorer workflows.
The single-orbital cloud supports up to one million seeded points, progressive
transfer, bounded GPU buffers and independent visual controls. Cartesian and
oriented clipping also work on the existing amplitude meshes and orbital
overlays. For single orbitals a directly evaluated density slice shows physical
units and the sampled color-scale range. PNG export can preserve transparency
in the viewport area and retains the labeled header. See the
[rendering methods](RENDERING_ENGINE.md) and [measured timings](PERFORMANCE_BENCHMARKS.md).

**Partially implemented scenario coverage.** WebGPU, volumetric integration,
phase-resolved volumes, cinematic paths, animation export and coherent spatial
interference in Atomic Explorer remain pending. Existing coherent evolution in
Quantum Dynamics continues to use its bounded eigenbasis models.

## 3.3 atomic evolution and optics increment

**Implemented and validated** for the bounded coherent pulse, Coulomb
scattering and de Broglie ring. Spectroscopy reuses the existing hydrogenic
E1 selection and dipole data. The new effective two-state Hamiltonian produces
time-dependent populations and a detuning scan of the end-of-pulse transfer.
The input selects H or He⁺, the states, one polarization component, initial
population, peak field, pulse duration and detuning. The results show photon
energy, frequency and vacuum wavelength, along with transition magnitude,
population graphs, the selected lines and CSV/JSON exports.

Journey Through the Atom presents comparisons across eight historical and
quantum models. Rutherford trajectories and angular distributions evaluate an
analytical fixed-target law in MeV and femtometres. The interactive de Broglie
ring shows the phase condition and seam mismatch. The timeline illustrations
are qualitative. See [methods](SCIENTIFIC_METHODS.md) and
[numerical tests](SCIENTIFIC_VALIDATION.md).

## Requested scope by status

| Area | Status | Delivered scope and continuation |
| --- | --- | --- |
| 3.1 integration baseline, scientific labeling and navigation | Implemented and validated | Production and PR ancestry, suite baselines, lazy 3D loading, separate Three.js chunks, and analytical/effective atomic badge. Hydrogen ground selection and original Pygame are preserved. |
| Seeded particles, GPU lifetimes and styling | Implemented and validated | Single-orbital, 10,000–1,000,000, progressive typed transfer, adaptive draw fraction, reusable buffers, size, brightness, opacity and phases. Existing mesh and overlay paths remain. |
| Clipping, density section and export | Implemented and validated | Cartesian and arbitrary normals, physical offset, independent density heatmap, and alpha export below the annotation header. Cloud clipping has pixel-level Chrome validation. |
| Higher rendering tiers and presentation | Partially implemented | Existing amplitude isosurfaces, nodes, real/complex colors, axes, overlays, camera presets and 1×/2× PNG. Add verified volume sampling, density isosurfaces, optional WebGPU, phase-resolved volumes, coherent interference comparisons, measuring tools, custom scale, backgrounds and palettes, cinematic paths and animation formats. |
| Historical atomic evolution | Partially implemented | Eight model comparisons and sourced illustrations, completed Rutherford and de Broglie demonstrations. The other six models have comparison controls and qualitative illustrations. Richer model-specific interactions remain. |
| Photon–atom interactions | Partially implemented | Coherent absorption/stimulated emission, Rabi oscillations, laser detuning, E1 polarization, pulse response, population and level graphics. Add spontaneous emission, fluorescence, separate photoionization thresholds/continuum, lifetime broadening, dipole direction and driven state visuals. |
| 3.4 general spatial TDSE | Not yet implemented | Preserve finite-basis and 1D tunneling. Add a grid/solver API and worker, validate 1D split operator and Crank–Nicolson against the same initial states, then 2D and bounded 3D FFTs. Add absorber, time-dependent fields/slits and current, norm, energy and error traces. |
| 3.5 molecular builder and custom structures | Not yet implemented | Keep source conformers. Build validated editable geometry and bond annotations, bounded XYZ/JSON first, then MOL/SDF/PDB and optional SMILES. Hand off sanitized nuclear geometry to bounded chemistry jobs. |
| Advanced chemistry | Partially implemented | Existing catalog HF/DFT, bounded correlation, electronic response, NTO coefficients, optimization and vibrations remain. Add NTO and electrostatic surfaces, robust open-shell geometry/correlation, dipoles and charge/bond analyses, IR/Raman intensities, validated reaction/PES/transition-state searches and explicit resource diagnostics for custom inputs. |
| Molecular dynamics | Not yet implemented | Add validated forces and velocity Verlet with energy/temperature/trajectory diagnostics, then NVT, exports and tightly bounded ab initio dynamics after NVE validation. |
| 3.6 materials | Partially implemented | Existing nearest-neighbour chain, square and honeycomb and sampled DOS. Add crystal cell editing, SC/BCC/FCC/hexagonal cells, reciprocal/BZ inspection, phonons, defects, edge and topological models, licensed reference data and optional periodic DFT validation. |
| 3.7 quantum computing | Partially implemented | Existing ideal circuits, Bell states, Bloch and amplitude data, and bounded H₂ VQE. Add drag-and-drop, density matrices, noise channels, tomography, teleportation, dense coding, QFT, Grover, Deutsch–Jozsa, phase estimation and additional benchmarked molecular VQE. |
| 3.8 AI for Science | Partially implemented | Existing exact-condition benchmark lookup and abstention. PINNs, neural states, VMC, chemistry descriptors and predictors, held-out evaluation and optional contextual explanations remain unimplemented. |
| Additional physics experiments | Partially implemented | Existing measurement, wells, tunneling, weak fields and qubit Lindblad. Coherent Rabi and classical scattering added. Separate Stern–Gerlach, photoelectric, interferometer, Bell/CHSH, Landau–Zener, Zeno, quantum beats and statistics workflows remain. |
| 3.9 research workspace and SDK | Partially implemented | Existing local presets, links, labeled chart/data exports and experimental Python SDK. Add versioned portable notebooks that restore validated results, parameter sweeps, comparison, history, provenance IDs, notebook tutorial, and array, equation and citation formats. |
| 4.0 security, compatibility and release | Implemented with limited validation | Existing CSP, allowed operations, timeouts and input bounds; no new Python route or user-code execution. Worker and plot budgets verified on the tested paths. Finish security and dependency audit, long-running performance and physical-device matrix before release. |
| Hosted advanced computations and project licensing | Blocked by an external dependency | Requires approved hosting with appropriate isolation and a project license choice from the owner. Cloudflare static production is independently deployed from its existing branch. |

## Continuation order

1. Add a bounded WebGL2 density volume, checking axis slices against the
   existing analytical slice tests. Add optional WebGPU only behind tested
   capability detection. Measure retained buffers, GPU memory and frame pacing
   during repeated switches on representative low-power hardware.
2. Add driven decay and dephasing to the optical model, with separate
   preparation, rate units and positivity or trace diagnostics. Reuse the
   existing validated qubit open-system limits. Complete remaining historical
   interactions with explicit scope and sources.
3. Begin 3.4 with a common propagation result schema and a 1D convergence
   fixture before introducing 2D or 3D allocation. Use the [phase acceptance
   gates](QUANTUM_LAB_4_ROADMAP.md#phases-and-acceptance-gates) from there.

## Integrated verification on 29 November 2026

| Check | Result |
| --- | --- |
| Python science and API | 140 passed, including the finite static burst and independent API quota. Both SDK examples ran and `pip check` passed. |
| Browser science | 5,524 orbital and scientific parity checks, 2,457 configuration/property checks, 980 coherent-drive checks, 40 historical experiment checks and four lifecycle checks passed. |
| Chrome 157 | 159 full-local workflows passed. The API-blocked static build passed 19 workflows. The separate loopback ASGI deployment passed eight workflows. |
| Independent Docker runtime | The `linux/amd64` image built and passed all 24 HTTP smoke checks on loopback with a read-only filesystem, 512 MiB memory, one CPU and 64 process slots. |
| WebKit 27.2 | All 19 API-blocked static workflows passed on Apple Silicon. |
| Firefox 157 | The Playwright application failed to initialize its temporary macOS profile. Browser compatibility remains unverified for this engine. |
| Native Safari 27.2 | WebDriver reported that Safari’s Allow Remote Automation setting is disabled. Native Safari validation remains pending. |
| Production Cloudflare | Live metadata reported `d8d1a64`. The 16 baseline live Chrome workflows passed. HTTPS, CSP and SHA-256 verification passed for all five immutable datasets. |
| Build and dependencies | Local and static builds passed TypeScript and Vite with the split chunks. The npm advisory audit reported zero frontend vulnerabilities at the time of the check. |
| Legacy simulator | All seven source files match the initial commit. Pygame 2.6.1 and SDL’s dummy driver verified startup and normal quit. |

The browser and performance coverage is specific to the tested hardware and
engines. See the [before-and-after data](PERFORMANCE_BENCHMARKS.md) for frame
callback sampling, cold route cost and retained JavaScript heap.

The public deployment reports its source revision independently at
[build-info.json](https://quantum-atom-lab-ap95671.pages.dev/build-info.json).
