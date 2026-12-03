# Quantum Atom Lab 4.0 roadmap

The current review target is [PR #12](https://github.com/Ap-95671/atomic-model/pull/12).
Follow the [existing GitHub Project](https://github.com/users/Ap-95671/projects/4)
and [milestones](https://github.com/Ap-95671/atomic-model/milestones) for
prioritized work. The phases below record the original development plan.
The [laboratory increment report](QUANTUM_LAB_4_LAB_INCREMENT.md) records
current quantum experiments, TDSE updates, diatomic dynamics, materials
models and remaining work.

## Integration baseline

On 29 November 2026 the live Cloudflare build metadata and GitHub production ref both reported `d8d1a64c037d50012884c9cc0ca68973aed1ae37`. Development starts there on `codex/quantum-lab-4`. GitHub lists PRs #2–#10 as open and #11 as closed. All ten PR heads are ancestors of the production baseline, including the separate 2.0, chemistry, dynamics, quantum models, SDK, Railway, navigation, static deployment and modernization stages. GitHub `main` has a separate documentation commit. The seven original Pygame source files match the initial commit `5f6a13c`. The workspace contained an untracked `docs/PROJECT_STATUS_REPORT.md` before development.

The browser edition uses TypeScript, lazy lab controllers, worker-based science, offline reference assets, recorded chemistry, and a bounded Three.js renderer pool. The local edition adds loopback HTTP, a bounded job manager, NumPy/SciPy/PySCF solvers, a versioned SDK and a separate public ASGI deployment mode. Read [architecture](ARCHITECTURE.md), [methods](SCIENTIFIC_METHODS.md), [limitations](LIMITATIONS.md), [validation](QUANTUM_LAB_3_VALIDATION.md), [current browser scope](CLOUDFLARE_PAGES.md), [data provenance](../data/SOURCES.md) and [licensing](LICENSE_REVIEW.md) together. The 3.0 feature audit describes several older checkpoints. The static Cloudflare edition supersedes its public-availability conclusions.

The reference visualizer documents radial CDF sampling and axis-aligned clipping. GitHub’s repository metadata recognizes no project license for Kavan’s Atoms. Use original code and the repository’s validated Coulomb formulas. Keep project licensing an owner decision. [Reference repository](https://github.com/kavan010/Atoms) · [Reference visualization](https://www.kavang.com/atom) · [Video](https://www.youtube.com/watch?v=OSAOh4L41Wg)

## Capabilities and gaps

| Area | Baseline capability | Verified integration gap |
| --- | --- | --- |
| Atomic and periodic | Ground-state occupancy, explicit exploration and preparation, sampled clouds, amplitude surfaces, nodes, overlays, comparison and experimental reference trends | Renderer imported and instantiated on direct data-only routes. No physical clipping, density volumes or high-density transferred buffers |
| History and optics | Historical sketches and comparison, hydrogenic E1 selection and dipole strengths | No scattering lab, coherence dynamics or line-shape model |
| Quantum dynamics | Exact finite-basis well and atomic evolution, 1D FFT scattering, constant-generator qubit Lindblad | General spatial 1D/2D/3D propagation and driven fields need validation |
| Molecules | LCAO, source conformers, four recorded HF datasets, bounded local HF/DFT, post-HF, optimization, vibrations and electronic response | Catalog-only computational geometry, NTO coefficients without surfaces, restricted geometry and correlation, no nuclear MD |
| Materials | Three analytic tight-binding models, reciprocal vectors, band and DOS plots | No general crystal builder, harmonic phonons, defects, edge states or sourced material bands |
| Quantum computing | Lightweight ideal circuits, local H₂/STO-3G VQE with finite-basis reference | No density-matrix noise, tomography, algorithms library or general molecular VQE |
| AI and reproducibility | Evidence-based benchmark lookup, device presets, shareable routes, chart exports, experimental SDK | No trained models or portable research files with results, dataset versions and replay |
| Deployment | Live static Cloudflare Pages, local Python and separately tested public ASGI container | Hosted advanced jobs require hard resource isolation, authentication and deployment approval |

## Phases and acceptance gates

| Priority | Milestone | Dependencies and acceptance criteria |
| --- | --- | --- |
| P0 | 3.1 baseline and fixes | Independently verify production and PR ancestry, rerun science/browser/build baselines, keep numerical results and legacy files compatible. Direct data-only routes load zero Three.js assets and allocate zero WebGL contexts. Record matched cold/warm navigation and post-GC heap observations. |
| P1 | 3.2 atomic rendering | Independently check seeded sampling and phase conventions. Show physical clipping and sliced densities with units. For large clouds reuse GPU buffers through camera, size, opacity and density changes. Measure frame pacing, sample transfer and memory on actual hardware before promoting million-point or volume tiers. Maintain WebGL access while validating optional WebGPU. |
| P1 | 3.3 atomic evolution and optics | Separate analytical laws, historical sketches and effective models. Test scattering against the Rutherford impact parameter law. Test resonant, detuned and zero-drive limits, polarization selection and any relaxation models. |
| P1 | 3.4 numerical TDSE | Validate 1D and 2D before bounded 3D. Specify grid, boundaries and units. Test analytic phase/norm/energy, grid and step refinement, absorbing norm loss and cancellation under explicit memory budgets. |
| P2 | 3.5 molecular builder, chemistry and MD | Establish input formats, electron/spin/basis limits and format round-trips before dispatching jobs. Compare energies, force derivatives and spectra against independent references. Validate Verlet energy drift by step refinement and distinguish NVE/NVT ensembles. |
| P2 | 3.6 materials | Verify cell reciprocal products, dispersions, DOS normalization, acoustic zeros and low-dimensional edge references. Label model parameters and cite compatible real-material datasets. |
| P2 | 3.7 computing | Test gates and algorithms against exact vectors, density channels for trace/positivity, and VQE against same-sector references before expanding system size. |
| P3 | 3.8 AI for Science | Record reproducible seeds, held-out splits, physical residuals, error bars and benchmark conditions. Abstain on unsupported method recommendations. Keep provider integrations optional. |
| P2 | 3.9 research workspace | Versioned portable file schema, round-trip parameters and results, deterministic seed/ID records, bounded uploads, exports and independently installed SDK examples. |
| P0 | 4.0 validation | Document Chrome, Firefox and Safari coverage, dependency/toolchain state, scientific fixtures and performance under specified device conditions. Target approximately 60 FPS on capable hardware and 30 FPS or graceful degradation on lower-powered devices. Release and production changes require approval. |

See the [continuation implementation report](QUANTUM_LAB_4_CONTINUATION.md) for
the numerical propagation, WebGL volume and optical Bloch increments. The
integrated 3.3 report is available in the branch history at `c43a470`.

The continuation notes cover [spatial propagation](QUANTUM_DYNAMICS.md),
[molecular dynamics](MOLECULAR_DYNAMICS.md), [materials](MATERIALS_LAB.md),
[AI for Science](AI_FOR_SCIENCE.md) and the [research workspace](RESEARCH_WORKSPACE.md).
