# Changelog

## Laboratory and research workspace development increment

- Corrected regional probabilities when a spatial grid samples the exact
  edge of a rectangular wall, finite well, slit wall or layered potential.
  Propagated states and energies are unchanged.

- Added independently configurable spatial-grid and time-step diagnostics,
  excited 1D states, separable 2D stationary states, and layered wave propagation.
- Added evaluated isotope and ionization tools, seeded serial-decay statistics,
  and a hydrogen hyperfine benchmark.
- Added molecule editing and supported structure file formats, local XYZ
  geometry optimization, P1 CIF import and reciprocal displays, and ideal
  nanomaterial structures and π models.
- Added local notebooks with configuration hashes, expression sweeps, LaTeX
  and portable numerical and report exports.
- Added periodic Lennard–Jones trajectories with optional Andersen collisions,
  benchmarked scientific machine learning, model-specific guide explanations,
  and a WebGPU density calculation with a validated CPU path.

## Quantum physics and materials development increment

- Added browser labs for slit diffraction, stationary scattering, Bell–CHSH,
  spin measurements and harmonic oscillator states.
- Added bounded custom potential expressions, a Dirichlet ground-state and
  spectrum comparison, and optional time-step refinement.
- Added harmonic diatomic molecular dynamics with trajectory replay, ideal
  crystal cells and CIF export, and monoatomic and diatomic lattice vibrations.
- Added a Scientific Validation laboratory with reproducible numerical checks
  and CSV/JSON exports.

## Workspace and Live Atom development preview

### Added

- Occupancy-weighted Live Atom density for complete reference configurations,
  shell and orbital isolation, core/valence views, a configuration comparison
  and model-linked radial and JSON exports.
- Live sampling, historical Bohr playback, selected coherent states, photon
  experiments and weak-field demonstrations.
- Collapsible rendering and analysis controls, fullscreen controls and an
  immersive view. The homepage previews a complete atom with element, orbital,
  play/pause and camera controls.

### Changed

- The neutral light and dark workspace places the scientific viewport first.
  The homepage now links the methods, issue reporting, development roadmap,
  source data and both execution modes. Separate homepage links open Live Atom
  or the static individual-orbital workspace directly.

### Improved

- GPU buffer reuse, seeded sampling, clipping and complete-configuration
  volume rendering. The 3.4 increment also adds numerical playback and optical
  Bloch relaxation and dephasing.

### Fixed

- Guided experiment navigation remains available from the homepage.
- High-count single-orbital loads cap the progressive draw while the worker
  fills the full buffer, reducing repeated expensive software-GPU redraws.

### Scientific Validation

- Current Python, browser science and integration evidence is recorded in the
  [verification report](docs/SCIENTIFIC_VALIDATION.md).
- The Live Atom invariants cover configuration totals, occupancy-weighted
  normalization, moments, seeded sampling and supported coherent states.

### Performance

- Apple M4 Chrome medians for 100,000 samples were 82.5 ms for iron and 182.6 ms
  for uranium. At one million samples, both were about 0.79 s. [Benchmarks](docs/PERFORMANCE_BENCHMARKS.md)

### Documentation

- Updated README, methods, architecture, verification, a user guide, screenshots
  and release procedures. Added repository issue and pull request templates.

### Known Limitations

- Full-atom density uses a screened independent-orbital approximation. The
  coherent, optical and external-field models have bounded bases and validity.
- Volumes use a finite `49³` grid. Browser execution offers a defined subset
  of the local Python solvers, and the hosted site has its own deployment status.

[Development preview notes](docs/DEVELOPMENT_PREVIEW.md)

## 3.4 development increment

- Add browser 1D and 2D spatial solvers and bounded cancellable Python 3D jobs.
- Add numerical wavefunction playback, physical diagnostics and export.
- Add WebGL2 density volumes, viewport recording and context restoration.
- Add optical Bloch relaxation, coherence, linewidth and ionization readouts.

## 3.3 atomic evolution and optics increment

- Add an E1-selected coherent drive with state populations, finite-pulse
  transfer spectra, detuning, polarization and CSV/JSON exports.
- Expand Journey Through the Atom to eight models and add adjustable
  Rutherford Coulomb scattering and de Broglie ring-wave demonstrations.

## 3.2 rendering increment

- Add seeded, progressive single-orbital clouds with up to one million samples,
  reusable GPU buffers, adaptive density and independent particle styling.
- Add physical clipping planes, probability density cross-sections, and labeled
  transparent PNG export in Atomic Explorer.

## 3.1 development milestone

- Load the WebGL viewer on demand. Direct data-only routes avoid Three.js and
  WebGL initialization, and an obsolete renderer download cannot mount a view.
- Split the Three.js core and WebGL modules without raising Vite’s chunk limit.
- Label analytical and effective-model Atomic Explorer results explicitly.

## Railway deployment preparation (not publicly deployed)

- Independent Linux Docker build, pinned Node/Python images and production deps.
- Uvicorn public gateway, strict core-workload limits, cache/rate/time/RSS limits,
  same-origin assets, health/PORT support, and advanced-local explanations.
- Preserved all advanced local APIs; added Docker/public-browser CI and real
  production-mode smoke/export/mobile checks.
- Authenticated Railway account requires paid upgrade; free/trial-only budget
  prevents activation. No cloud service/domain was created and no paid plan chosen.

## 3.0.0a1 — incremental, unmerged development milestones

- Spin-aware RHF/UHF/ROHF/DFT molecule selection, all alpha/beta orbitals and
  density fields, cc-pVDZ, O2 spin checks, SCF/decomposition diagnostics.
- Optimizable H2+ Slater exponent and measured mesh accuracy; real bounded job
  progress/cancellation, accumulating/resettable measurements, stale atomic labels.
- Analytic-gradient geometry optimization and harmonic normal modes with
  convergence checks, structure overlays, mode playback and exports.
- Bounded MP2/CCSD/(T)/CISD/FCI/CASCI/CASSCF, singlet electronic response/NTO
  data, computed same-basis H2 dissociation comparisons.
- General well and n≤2 atomic spectral evolution, Lindblad qubit dynamics,
  ideal circuits, H2 Jordan–Wigner VQE, analytic tight-binding models.
- Experimental standalone Python SDK, generated-data benchmarks, transparent
  evidence-limited method lookup, CI definitions and contribution/public-demo docs.

This alpha does not complete the full 3.0 specification. No stable release tag,
PyPI publication, project-license choice or merge into main was performed.

## 2.0 — PR #2 (preserved)

Atomic explorer, molecular reference/calculated foundations, measurement,
tunneling, spectroscopy, weak fields, original RHF/optional fixed-geometry DFT,
responsive UI and validated core/browser suites. See `docs/RELEASE_AUDIT.md`.

## 1.0

Original Pygame comparison preserved in main and the project history.
