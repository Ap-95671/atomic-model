# Atomic Model Features and Progress Report

**Production baseline snapshot, 29 November 2026.** The features and test results below describe the production-source audit at `d8d1a64`. See the [development preview](DEVELOPMENT_PREVIEW.md) and [repository audit](REPOSITORY_AUDIT.md) for subsequent changes.

Atomic Model has grown from a Pygame demonstration of the Bohr model into **Quantum Atom Lab 3.0 alpha**, an interactive workspace for atomic orbitals, molecular bonding, spectroscopy and quantum experiments. The Cloudflare Pages edition runs lightweight calculations directly in the browser. The full local application adds Python solvers for small-system chemistry and quantum dynamics. The original simulator is preserved. [Public lab](https://quantum-atom-lab-ap95671.pages.dev/) · [Production-source installation](https://github.com/Ap-95671/atomic-model/blob/codex/cloudflare-pages-demo/README.md#run-locally)

## Features available in the browser

| Area | What users can do |
| --- | --- |
| Atomic Explorer | Explore all 118 elements, select ions and isotopes, and view 3D s, p, d and f orbitals for supported states through n = 8. Inspect probability clouds, surfaces, nodes, phase, radial and angular plots, and orbital overlays. Start from occupied ground-state orbitals, explore other allowed states or prepare an electron configuration with electron-count, quantum-number and Pauli-exclusion checks. |
| Periodic Explorer and orbital comparison | Filter elements by name, period or category. Plot and export seven PubChem properties, including electronegativity, first ionization energy and van der Waals radius. Compare two orbitals with independent cameras and either a shared physical scale or independently fitted views. |
| Molecular Lab | Calculate H₂⁺ bonding and antibonding orbitals and a bond-energy curve, with optional optimization of the shared Slater exponent. Explore 10 qualitative diatomic orbital diagrams and six sourced 3D molecular structures. Inspect labeled, precomputed Hartree–Fock data for H₂, N₂, triplet O₂ and water, including supported orbital, density and spin-density views. |
| Spectroscopy and experiments | Compute hydrogenic emission and absorption wavelengths, electric-dipole selection rules and relative transition strengths. Sample Born-rule measurements with seeded batches, histograms and reset. Animate a two-state particle in a box, simulate ideal circuits of up to four qubits and explore chain, square and honeycomb tight-binding models. |
| Learning and workspace | Follow the atomic-theory timeline, compare historical models and open guided experiments. Use responsive light and dark themes, keyboard command search, device-local presets and shareable URLs. 3D tools include camera presets, rotation, fullscreen and 1×/2× PNG export. CSV and JSON are available where supported. |

One-electron orbital shapes use analytic hydrogenic solutions. Many-electron shapes use an illustrative effective nuclear charge approximation. Prepared configurations validate occupancy, while spectroscopy calculates transitions in its hydrogenic model. Periodic trend plots preserve source gaps and estimates. [Browser model guide](CLOUDFLARE_PAGES.md) · [Scientific methods](SCIENTIFIC_METHODS.md) · [Data sources](../data/SOURCES.md)

## Additional capabilities in the local application

| Area | What has been implemented |
| --- | --- |
| Molecular orbitals and density | In-house restricted Hartree–Fock for He and H₂. Optional PySCF adds spin-aware Hartree–Fock and PBE/B3LYP DFT across 18 catalog systems and three basis sets. Users can inspect individual alpha and beta orbitals, density, spin density and convergence diagnostics. |
| Geometry, vibrations and electronic structure | Analytic-gradient optimization and harmonic normal modes for small closed-shell molecules. Bounded MP2, CCSD, CCSD(T), CISD, FCI, CASCI and CASSCF calculations, plus an H₂ dissociation comparison. Singlet electronic excitations include oscillator strengths, transition dipoles, natural transition orbital data and simulated absorption spectra. |
| Quantum dynamics, fields and computing | Multistate one-dimensional well evolution, three-dimensional hydrogenic superpositions through n = 2, one-dimensional wave-packet tunneling, weak-field Stark and Zeeman experiments, spin and fine structure, and Lindblad evolution for an ideal qubit. The local circuit simulator supports up to five ideal qubits. An H₂-specific variational quantum eigensolver is checked against exact diagonalization in the same sector. |
| Python SDK and reproducibility | An experimental standalone SDK packages the scientific engine, reference data and examples. Reproducible benchmarks provide an HF/MP2/CCSD method lookup that returns results only for matching benchmark conditions. Advanced chemistry jobs report progress and support worker cancellation. |

[Alpha implementation report](QUANTUM_LAB_3_COMPLETION.md) · [Python SDK](PYTHON_SDK.md) · [Benchmark lookup](ADAPTIVE_ENGINE.md)

## Development milestones

| Date | Work completed |
| --- | --- |
| 3 September 2026 | Built the original Pygame Bohr-model simulator for hydrogen, helium and lithium. The original modules remain available through `main.py`. |
| 2 November 2026 | Merged the first interactive 3D Schrödinger orbital explorer. The 2.0 work then added laboratory navigation, hydrogenic spectroscopy, measurements, tunneling, molecular bonding, weak-field experiments and initial Hartree–Fock and DFT workflows. [Original 3D explorer](https://github.com/Ap-95671/atomic-model/pull/1) · [2.0 audit](RELEASE_AUDIT.md) |
| 2–3 November 2026 | Added the alpha chemistry, dynamics and quantum computing features, packaged the SDK, and established CI for science, browser, container and static-build validation. [Alpha changelog](../CHANGELOG.md) |
| 3 November 2026 | Fixed lab switching, refresh and browser history. Added cancellation for superseded requests, bounded caches and reused WebGL renderers. Modernized the workspace with a homepage, ground-state controls, prepared configurations, periodic trends, orbital comparison and presentation tools. Lazy-loading labs helped reduce the measured main JavaScript bundle from 190.74 to 171.18 kB gzip. [Navigation repairs](NAVIGATION_REPAIRS.md) · [Workspace modernization](MODERNIZATION.md) |
| 3 November 2026 | Published the standalone Cloudflare Pages demo. Prepared and tested a separate resource-bounded Railway Docker image. The Railway deployment remains pending, with a paid-upgrade requirement documented for the account. [Cloudflare Pages](CLOUDFLARE_PAGES.md) · [Railway status](RAILWAY_DEPLOYMENT.md) |

## Deployment and verification

The public HTTPS site returned `200` on 29 November and served commit `d8d1a64`, matching the checked-out production branch `codex/cloudflare-pages-demo`. The check verified the Content Security Policy and hashes for all five published datasets, including the shared reference file. The modernization merged into the production branch in PR #11. GitHub’s `main` branch points readers to the production source branch, and PRs #2–#10 remain open. [Live build metadata](https://quantum-atom-lab-ap95671.pages.dev/build-info.json) · [GitHub main](https://github.com/Ap-95671/atomic-model/tree/main) · [Modernization PR](https://github.com/Ap-95671/atomic-model/pull/11) · [Pull requests](https://github.com/Ap-95671/atomic-model/pulls)

| Check at `d8d1a64` | Result |
| --- | --- |
| Python science and API suite | 139 passed. `pip check` also passed. |
| Browser science and frontend logic | 5,356 reference-vector checks, 2,457 configuration and periodic-property checks, and four lifecycle and cache checks passed. |
| Local Chrome workflows | All 155 passed against the full Python app. |
| Public Chrome workflows | All 16 passed against the deployed HTTPS site. |
| Python SDK examples | The core physics and optional chemistry examples ran successfully. |
| Production builds | Local and Cloudflare Pages builds passed TypeScript checks. Vite still flags the main JavaScript bundle for exceeding 500 kB after minification. |
| Hosted CI | Scientific and browser validation and independent public HTTPS verification both passed. [Validation run](https://github.com/Ap-95671/atomic-model/actions/runs/41681082361) · [Public verification run](https://github.com/Ap-95671/atomic-model/actions/runs/41681073514) |

## Remaining work

- **Scientific scope.** General three-dimensional time-dependent Schrödinger and laser propagation, nuclear molecular dynamics, reaction and transition-state calculations, broader combined-field models, and IR/Raman intensities remain outside the implemented scope. Chemistry still has gaps in structure import, open-shell geometry and post-Hartree–Fock workflows, and dedicated natural transition orbital surfaces. Real-material reference datasets, periodic DFT, general-molecule VQE and accuracy-aware method selection beyond the benchmark cases also remain open. [Feature audit](FEATURE_COMPLETENESS_AUDIT.md) · [Model limitations](LIMITATIONS.md)
- **Product and release.** Hosted advanced Python calculations, portable account-backed workspaces and broader device coverage remain open. The project is still an alpha, with a project-wide license decision, stable release and PyPI publication pending. [Current scientific limitations](LIMITATIONS.md) · [License review](LICENSE_REVIEW.md)
