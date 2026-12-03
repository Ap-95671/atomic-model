# Live Atom Mode

Open [Live Atom locally](http://127.0.0.1:8765/#lab=atomic&experience=live) from the homepage preview, the laboratory rail, command search or the Atomic Explorer toolbar. The two atomic experiences share the viewport, camera and species selection. Use **Display settings** for the sample budget, rendering, clipping and camera controls. The fullscreen workspace retains the simulation controls. Press **I** to toggle immersive mode. Restoring the controls returns keyboard focus to the workspace control you were using. Press **Escape** to exit fullscreen.

## Model and controls

| Mode | Scientific or historical scope |
| --- | --- |
| Complete quantum atom | Uses all occupied real-basis Hund/Pauli boxes for a neutral or supported ion. Includes shell, subshell and orbital visibility, core/valence isolation, configuration preparation and neutral/ion comparison. Shift-click an orbital box to isolate it. |
| Live probability cloud | A seed initializes a continuous stream of independent samples. A fixed-size GPU window accumulates samples and replaces the oldest in batches. Rate and lifetime set the target window, limited by the chosen global budget. Elapsed sampling time represents the configured acquisition rate. |
| Historical Bohr | Animated schematic paths and separately selectable shell populations, with a historical excitation illustration for hydrogen. Its timeline uses presentation seconds. |
| Coherent evolution | One-electron hydrogen stationary 1s, 1s/2s, 1s/2p, multistate superpositions and a 1s/2p/3p quantum-beat preset. Editable complex coefficients are normalized. The displayed field uses relative phases, and the time readout uses attoseconds. |
| Density volume | A WebGL2 ray marcher integrates the visible electron-number density on a `49³` grid. Uses companded R8 storage to improve display of lower densities, decodes before applying the peak-relative threshold and then applies the display transfer exponent. Supports physical clipping and a separate log-density cross-section. |
| Photon interaction | Uses the validated electric-dipole component and two-state rotating-wave model for hydrogen 1s/2p absorption and stimulated emission. A configurable Markovian rate models spontaneous decay. Laser controls accept detuning, vacuum wavelength, frequency or photon energy within the drive model’s range. |
| External fields | Uses the local Python linear Stark and weak Zeeman models for hydrogen-1 along the stated z axis. The Stark view shows the selected stationary mixed state. The Zeeman view plots energy shifts alongside an unperturbed 2p spatial reference. |

### Complete density

The browser edition contains 574 reference configurations, including all 118 neutral elements. Each occupied spatial orbital has one or two electrons. The selected isotope sets the reduced mass, and the existing reference electronic configuration sets the occupancy for a supported charge. Unknown ionic configurations show the particle counts and reference-data status.

The model sums independent electron-number densities, `ρ(r) = Σ_i f_i |ψ_i(r)|²`, with occupation `f_i`. Each term is a normalized Coulomb orbital using the spatial scale `(1 + m_e/M)/Z_eff` in Bohr radii. The one-electron calculation takes the bare nuclear charge. For many-electron systems, the implementation applies Slater screening rules to the existing normalized Coulomb radial functions. A small positive lower bound on effective charge keeps extremely weak illustrative binding scales finite. This model provides an approximate spatial density. It omits self-consistency, orbital relaxation, correlation, relativistic corrections and term-resolved angular occupations. Orbitals with different effective-charge scales need not be mutually orthogonal. The core/valence selection is a display convention based on the element’s outer shell and relevant transition-block subshells. [Slater’s screening rules](https://doi.org/10.1103/PhysRev.36.57)

The cloud chooses an orbital with probability `f_i/Σf_j`, then generates one sample from that orbital using the existing inverse radial CDF and angular rejection sampler. The 99% radial quantile of the selected electron-number distribution frames the cloud. Samples still include the distribution’s tails. Iron-sized and heavier configurations default to an adjustable valence contrast so diffuse outer samples remain visible. Contrast changes fragment opacity only. The displayed points, physical distribution, occupancies and exported numerical values are independent of these visual settings.

The analysis drawer reports separate integrals for the complete and visible configurations. The radial normalization integrates each normalized component on its own dense radial grid, which can resolve a compact core even when the plotted range also contains diffuse shells. CSV exports radial shell contributions and JSON exports orbital contributions, occupancy, normalization and the supported experiment results.

### Time-dependent states and interactions

For free evolution the renderer evaluates `Ψ(r,t) = Σ_j c_j ψ_j(r) exp(−i E_j t/ℏ)` on fixed importance-sampled positions. Brightness uses the density relative to the proposal, or its square root in amplitude view. A stationary eigenstate retains its density. The analysis records state coefficients and energies, axial position and dipole expectations, and the density, amplitude, phase and finite-difference axial probability current at `z = a₀`. The dipole is `−e⟨z⟩`. Physical times are converted from atomic units independently of playback speed. [CODATA 2022 constants](https://physics.nist.gov/cuu/pdf/RevModPhys.97.025002.pdf)

The optical mode shows population-weighted spatial density. Its incident direction marker is schematic and the spatial playback omits optical-carrier coherence. The ionization readout compares photon energy with the prepared-state binding threshold. The independent volume grid can underresolve narrow internal features of heavy configurations. The local application also retains the separate numerical wave propagation, general dynamics and advanced chemistry tools.

## Local startup and validation

From the repository root:

```sh
npm --prefix frontend run build
QAL_MODE=local .venv/bin/python run.py --port 8765
```

The browser-only build uses `npm --prefix frontend run build:pages`. It supports complete configurations, resampling, Bohr, coherent playback and the supported optical calculations. The weak-field experiment requires local Python. Static assets preserve the existing Cloudflare Pages execution model.

```sh
.venv/bin/python -m unittest discover -s tests
npm --prefix frontend run test:science
npm --prefix frontend run test:e2e
QAL_STATIC_TEST=1 npm --prefix frontend run test:e2e
node scripts/profile_live_atom.mjs http://127.0.0.1:8765 frontend/test-results/live-atom/profile.json
```

The before screenshots come from the preceding verified redesign. The after set and recorded canvas clips are under `frontend/test-results/live-atom`. The captures include the requested elements and interactions, both workspace viewing modes and 390 px mobile and 768 px tablet layouts.

## Verification and performance

- The Python regression suite passed 144 tests. Frontend science suites passed 13,365 checks, including 3,318 new checks for Live Atom. The new checks cover every bundled configuration, seeded occupancy sampling, closed-shell symmetry, the analytic hydrogen density and radial quantile, stationary density and current, coherent phases and matrix elements, polarization and the zero-drive limit.
- The full localhost Chrome suite passed 173 tests. The standalone Pages suite passed 30 tests with one Python-only spatial test skipped. All five Live Atom workflows passed in Chrome and WebKit.
- The visual set includes 390 px phone and 768 px tablet views, with the toolbars outside the canvas and document widths matching the viewport. Chrome reported no page or shader errors across the capture routes. The control audit checked command search, volume clipping and a visible cross-section. Brightness and display scale kept the same complete-cloud worker.

Profiling used Chrome 158 with ANGLE Metal on an Apple M4 MacBook Air with 16 GB RAM. Each row represents three runs at 1440 × 1000. Time to ready is measured from selecting the sample budget until the progressive worker reports the cloud ready. Frame intervals are browser animation-frame timings during 1.5 seconds of adaptive camera rotation.

| Element | Global budget | Median time to ready | Median frame interval | 95th-percentile frame interval |
| --- | ---: | ---: | ---: | ---: |
| Iron | 100,000 | 82.5 ms | 16.7 ms | 16.7 ms |
| Uranium | 100,000 | 182.6 ms | 16.7 ms | 16.8 ms |
| Iron | 1,000,000 | 796.3 ms | 33.4 ms | 50.1 ms |
| Uranium | 1,000,000 | 789.5 ms | 33.4 ms | 83.4 ms |

The million-sample cloud used two main GPU buffers totaling 16 MB for positions and subshell information. Adaptive motion can temporarily draw fewer samples. In this measurement the 100,000-sample default maintained the shorter frame interval for both elements.
