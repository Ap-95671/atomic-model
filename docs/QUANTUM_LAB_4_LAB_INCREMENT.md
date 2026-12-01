# Quantum Atom Lab 4.0 laboratory increment

## Executive summary

This development branch extends the existing local and standalone editions
with five quantum experiments, custom numerical propagation, a reproducible
diatomic dynamics benchmark, ideal crystals, harmonic chain phonons, and an
interactive validation centre. Scientific results come from the implemented
equations and numerical methods. The release version remains a development
preview.

The [laboratory continuation](QUANTUM_LAB_4_CONTINUED_LABS.md) supersedes
remaining-work entries below wherever it records a newer implementation.

## Starting audit

The local checkout started at `a248e8f`. The remote review branch was
`790721f`, the default branch was `3b8f75a`, and production Pages served
`d8d1a64`. The two later review commits contained documentation and the
explicit Static Orbitals homepage entry. The increment uses a separate
feature branch targeting the existing development branch. The user's
uncommitted implementation-report change and separate status file stay
outside the commits.

The repository already provided TypeScript and Vite route controllers,
Three.js/WebGL renderers, browser workers, offline datasets, a Python
scientific SDK and worker jobs, optional PySCF, and Cloudflare/ASGI builds.
The direct-route and lifetime infrastructure already supported lazy imports
and repeated WebGL navigation. Existing Gaussian scattering, spectral
dynamics and the circuits laboratory covered related physics. The gaps were
experiment-specific controls and validated numerical models, general static
potential editing, classical atom motion and crystal/phonon workflows.

Baseline execution passed 144 Python tests, 13,365 browser scientific
checks and 173 Chrome workflows. Both frontend builds and TypeScript passed.
The repository defines no separate lint command. The default shell sandbox
blocks the loopback sockets used by API and browser tests, so those commands
were run with approved local network access.

## Capability status

| Brief area | Final status for this increment | Delivered scope and remaining work |
| --- | --- | --- |
| Quantum physics laboratory | Implemented with documented limitations | Finite-aperture electron/photon diffraction with seeded playback, ray and which-path comparisons. Bell-state projections, CHSH and a local classical comparison. Analytical harmonic oscillator and finite-difference eigenvalue comparison. Sequential Stern–Gerlach projectors with schematic trajectories. Stationary arbitrary piecewise-constant layers and a resonant energy sweep complement the preserved single-barrier Gaussian packet tool. Extend the packet solver to layered potentials and adjustable mass. |
| Computational quantum engine | Implemented with documented limitations | Existing 1D/2D browser solvers and bounded local 3D propagation. Custom static formulas, finite square and soft Coulomb wells, six static Dirichlet energies and a normalized ground eigenfunction, half-step convergence and existing norm/energy diagnostics. A spatial comparison, higher eigenfunctions, 2D eigenstates and expanded 3D output remain open. |
| Advanced atomic and nuclear studies | Partially implemented in the baseline | Existing isotope mass and abundance records, selected ions, weak-field and hydrogenic Dirac comparisons remain usable. General ionization histories, hyperfine structure, evaluated decay data, decay chains and the nuclide chart remain open. |
| Molecular builder and computational chemistry | Partially implemented | Existing structures, molecular orbitals, geometry, vibrations and optional electronic-structure solvers remain usable. The new bounded collinear harmonic diatomic integrates velocity Verlet, compares with the exact solution and replays its trajectory export. Editable molecules, broader molecular imports, general geometry inputs, thermostats and many-body MD remain open. |
| Materials | Implemented with documented limitations | Six ideal cells, periodic coordination, reciprocal lattice, Miller-plane cuts, CIF P1 export, monoatomic and diatomic phonons, mode playback and Bose occupations, plus existing tight-binding bands. Arbitrary cells, CIF import, nanotubes, fullerenes, realistic band references and periodic DFT remain open. |
| AI for Science | Experimental baseline | Existing evidence-based method lookup retains its documented domain. PINNs, neural quantum states, validated property models, ML interatomic potentials, inverse problem tooling and a contextual assistant remain open. |
| Scientific validation and provenance | Partially implemented | Ten runnable analytical cases include model, input, reference, unit, observed absolute and relative error, tolerance and rationale. The scripted suite extends existing Python and browser validation. Spatial-grid convergence, nuclear and extended chemistry benchmarks, and curated offline dataset integration remain open. |
| Research workspace and exports | Partially implemented | Existing presets and deep links, plus model-specific CSV, Bell–CHSH JSON, trajectory JSON/CSV with replay, validation exports and CIF. The workspace-wide record format, experiment history and comparison, notebooks, batch processing and publication reports remain open. |
| Rendering and performance | Partially implemented | Existing WebGL2 fallback paths, worker sampling, typed buffers and opt-in million-point mode passed the established browser regressions. New tools load on selection. Optional WebGPU, GPU numerics, stereoscopy and additional cross-device performance evidence remain open. |
| Interface and deployment | Implemented with documented limitations | New experiments are reachable by existing hash navigation, command search and homepage links. Mobile toolbars reveal the selected route, graph/export controls use existing patterns, and the release keeps the existing platforms. Unified workspace controls, broader assistive-technology and native mobile checks, and a stable release remain open. |

## Methods and measured benchmarks

See [quantum experiment methods](QUANTUM_EXPERIMENTS.md),
[TDSE and ground states](QUANTUM_DYNAMICS.md),
[diatomic dynamics](MOLECULAR_DYNAMICS.md),
[crystal and lattice models](MATERIALS_LAB.md), and the
[scientific validation register](SCIENTIFIC_VALIDATION.md).

| Benchmark | Observed absolute error | Absolute tolerance |
| --- | ---: | ---: |
| First slit minimum | 1.52×10⁻³³ relative intensity | 1×10⁻¹² |
| Bell singlet CHSH | 0 | 1×10⁻¹² |
| Z/X/Z spin sequence | 0 | 1×10⁻¹² |
| Finite rectangular barrier transmission | 0 | 1×10⁻¹² |
| Continuum particle-in-a-box ground energy | 9.60×10⁻⁷ Eₕ | 1.1×10⁻⁶ Eₕ |
| Discrete ground-state normalization | 2.22×10⁻¹⁶ | 1×10⁻¹² |
| Continuum oscillator ground energy | 1.893×10⁻⁴ Eₕ | 2×10⁻⁴ Eₕ |
| Harmonic diatomic energy drift | 1.018×10⁻⁵ eV | 1.1×10⁻⁵ eV |
| Face-centered cubic coordination | 0 neighbors | 0 neighbors |
| Γ-point diatomic acoustic frequency | 0 rad/fs | 1×10⁻¹² rad/fs |

The finite-difference energy tolerances follow the leading centered-stencil
error at the stated resolution. The diatomic energy tolerance follows the
Verlet drift bound for its initial conditions. The science suite additionally
checks relative convergence at three step sizes, forces by finite difference,
Bloch eigenvectors by the lattice equations of motion, all six crystal
coordination and packing factors, and export/replay equivalence.

## Architecture, security and performance

Numerical modules live in [frontend/src/science](../frontend/src/science),
with independent lab controllers in [frontend/src/labs](../frontend/src/labs).
The custom TDSE grammar permits bounded real arithmetic, has no JavaScript
execution path, and rejects nonfinite or oversized sampled potentials. Diatomic
imports validate schema version, units, a 256 KiB file limit and numeric
ranges before launching the worker. The replay ignores saved result frames
and reconstructs them from the recorded settings. Workers are deadline-bound
and terminate on cancellation and navigation. No dependency, hosted compute
service, credential or dataset redistribution was added.

| Matched standalone Vite output | Baseline | Expanded build before deferring tools | Final |
| --- | ---: | ---: | ---: |
| Entry JS, gzip | 39.25 kB | 40.04 kB | 40.11 kB |
| Experiments route JS, gzip | 8.83 kB | 17.65 kB | 9.44 kB |
| TDSE worker JS, raw | 8.11 kB | 11.88 kB | 11.88 kB |
| Entire static output | 4,170,391 bytes | 4,248,434 bytes | 4,253,214 bytes |

These are artifact sizes measured on the same Node 24/Vite toolchain.
The final workload retains no more than 241 diatomic frames, at most 512
crystal sites, and only the final refined TDSE frame when comparing time
steps. The public ASGI baseline reproduced HTTP 429 failures during eight
successive cold browser sessions on one IP. The revised static burst allows
96 asset requests per client and 128 globally. Sustained refill rates remain
120 and 240 requests per minute. Scientific API quotas and compute budgets
are independent. The existing GPU rendering code was left in place. The browser suite
continues to exercise one-million-point loading, GPU texture disposal,
context recovery and 50 repeated navigation cycles. See the historical
[rendering performance measurements](PERFORMANCE_BENCHMARKS.md) for
device-specific timings and the measured memory profile.

## Verification and repository delivery

Run the following verification suites from an installed checkout.

- `.venv/bin/python -m unittest discover -s tests` passed 144 cases.
  The core and optional chemistry SDK examples and `pip check` passed.
- `npm --prefix frontend run test:science` passed 14,534 comparisons
  and invariants, including 1,169 additional checks and the ten interactive
  benchmark cases. Four independent lifecycle checks passed.
- Both TypeScript/Vite builds passed. The Linux amd64 Docker image built
  with the repository's pinned dependencies. The isolated read-only
  container passed 24 HTTP smoke checks and all eight public Chrome
  workflows with a 512 MiB memory limit, one CPU and 64 PID limit.
  A post-smoke snapshot showed 54.29 MiB memory use reported by Docker stats
  for the container, which is a point-in-time measurement.
- The final frontend passed 180 local Chrome workflows. The API-blocked
  Pages suite passed 37 workflows with one expected local-only 3D skip.
  The public loopback ASGI suite passed all eight Chrome workflows after
  fixing the static burst. The old single-IP burst failure reproduced on
  the starting commit. Four new views passed the configured axe WCAG checks
  with no uncaught page errors. Native Safari and Firefox were outside the
  current run. See [desktop and mobile captures](screenshots/README.md).

The science implementation is in `73127f6`. Commit `bbb54f6` adds lazy loading, responsive tool selection and the public asset burst fix. Draft integration
[PR #12](https://github.com/Ap-95671/atomic-model/pull/12) remains the master
review into the production source branch. Live Pages build metadata verified
`d8d1a64c037d50012884c9cc0ca68973aed1ae37` on 1 December 2026. The increment
remains a candidate for review.

## Next development priorities

1. Add a spatial-refinement comparison to the worker and recover additional
   orthogonal eigenvectors with residual checks.
2. Pass validated user XYZ coordinates through the existing optional
   chemistry job contract, including identity and spin/basis limits.
3. Generalize the bounded trajectory replay schema to selected atomic
   simulations and add a history and comparison view.
4. Build a separately sourced isotope and decay benchmark suite with
   original evaluations pinned by version and reuse terms.
5. Establish supported browser/device coverage and broader accessibility
   verification before a stable version.
