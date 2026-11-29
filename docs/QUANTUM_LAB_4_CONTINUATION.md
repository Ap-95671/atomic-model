# Quantum Atom Lab 4.0 · 3.4 continuation

Development continues from `c43a470` on `codex/quantum-lab-4`. The integrated
3.3 pull request and its completed CI established the starting point. The live
Cloudflare build identified `d8d1a64`. This report covers the new independent
solver, rendering and optics increments. The inherited implementation report
is available at `c43a470`. The existing worktree edits to that report and the
separate project status report remain outside these commits.

## Delivered scope

| Area | Status | Scope |
| --- | --- | --- |
| Browser 1D TDSE | Validated | Periodic Strang Fourier propagation, 1D finite-difference Crank–Nicolson with Dirichlet walls, Gaussian or hard-wall eigenstate, predefined potentials and linear driving. The FFT can apply an absorbing layer. |
| Browser 2D TDSE | Validated | Separable FFTs along both axes with free, harmonic, rectangular barriers, double slits and two Gaussian wells. The standalone Pages edition uses a deadline-bound cancellable worker. |
| Local 3D TDSE | Validated within bounds | 24³ or 32³ SciPy FFT jobs with Gaussian input, harmonic/scattering potentials, linear driving, and periodic or absorbing boundaries. Returned data includes 17 or fewer complex slices and the final density. Cancellation uses the same Python subprocess lifecycle without requiring PySCF. |
| Dynamics workspace | Partially implemented | Retained-frame play/pause/step/reset, speed, grid and packet controls, phase/density and magnitude, 1D/2D current, energy and population diagnostics, region probabilities, plots and CSV. Three-dimensional current, intermediate full 3D volumes and automatic convergence comparisons remain open. |
| WebGL volumes | Validated | Shared WebGL2 texture ray marcher for atomic and final propagated densities. Atomic clipping, thresholds and low/medium/high ray budgets operate on the same texture. Context restoration redraws the active viewport. |
| Animation and export | Validated in Chrome | Bounded canvas video capture with client-side encoding. Existing transparent labeled PNG and field diagnostics export paths remain available. |
| Advanced rendering | Partially implemented | Seeded million-point clouds, arbitrary clipping, nodes and local finite-basis coherent dynamics were already available. WebGPU, general coherent orbital superpositions in Atomic Explorer, phase-resolved volumes and presentation refinements remain open. |
| Photon–Atom Interaction | Partially implemented | Adds optical Bloch relaxation/dephasing, coherence and phenomenological emission-rate readouts, a separate steady-state power-broadened line and a prepared-state ionization threshold. The previous analytical closed-pulse path is preserved. The continuum and multiple pulse envelopes remain open. |
| Atomic evolution | Partially implemented | Sourced comparisons, configurable Rutherford scattering and de Broglie wave closure are preserved. Additional model-specific interactions remain open. |
| Phases 3.5–4.0 | Pending continuation | Preserve the existing computational and educational modules. Follow the individual phase gates for new capabilities and release readiness. |

See the [solver documentation](QUANTUM_DYNAMICS.md), [scientific
validation](SCIENTIFIC_VALIDATION.md), [rendering methods](RENDERING_ENGINE.md)
and [performance record](PERFORMANCE_BENCHMARKS.md).

## Verification on 29 November 2026

| Suite | Outcome |
| --- | --- |
| Python science and API | 144 passed, including four new bounded 3D tests. Both existing SDK examples, the new 3D SDK smoke call and `pip check` passed. |
| Browser science and lifecycle | 5,524 reference and orbital, 2,457 configuration/property, 980 coherent-drive, 40 historical, 93 spatial TDSE, 953 optical Bloch and volume, and four lifecycle checks passed. |
| Full local Chrome | 166 workflows passed, including the real 3D job, its volume rendering, Chromium context restoration and viewport animation. |
| Standalone Pages in Chrome | 25 passed and one local-only 3D test skipped. |
| Standalone Pages in WebKit | 23 passed and three skipped. The skips cover the local-only 3D job and the Chromium-specific encoder and context-loss workflows. |
| Local public ASGI in Chrome | All eight workflows passed. |
| Firefox 157 | Playwright launched the binary but macOS rejected access to its temporary profile. Application compatibility remains unverified. |
| Native Safari | WebDriver reported that Allow Remote Automation is disabled. The standalone WebKit suite covers the separate engine build. |
| Bundles and legacy simulator | Both frontend builds pass. The original Pygame modules match their initial Git revision. |

## Exact next implementation tasks

1. Extend the 3D result schema with bounded current slices and optionally retain
   intermediate density cubes under an explicit byte budget. Add cross-engine
   fixtures for driven and scattering approximations and a UI comparing
   coarse and fine results where two solves are permitted.
2. For rendering, add coherent multi-orbital evaluation with an orthogonal
   basis, complex interference and independent phase and density data. Gate
   WebGPU on capability and match numerical inputs across renderers.
3. For optics, add a configurable pulse envelope to the validated Bloch
   generator and test weak-drive, saturation and time-step convergence. Keep
   continuum photoionization models separate from the threshold calculator.
4. Begin 3.5 with a resource-bounded editable geometry schema and validated
   XYZ parsing, then connect the validated nuclear positions to the existing
   chemistry job contracts. See the [roadmap](QUANTUM_LAB_4_ROADMAP.md).
