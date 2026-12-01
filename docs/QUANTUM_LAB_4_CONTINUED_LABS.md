# Quantum Atom Lab 4.0 continued laboratories

This increment extends the review branch with browser solvers and tools
that also work in the standalone Pages build. Optional electronic
structure and geometry calculations use the existing local PySCF worker.

| Laboratory | Delivered workflow | Scientific boundary |
| --- | --- | --- |
| Numerical wave propagation | Adjustable mass and 1D layers, six 1D stationary eigenfunctions, separable 2D Dirichlet states and independent time/grid convergence | 2D stationary spectra require additive separability. The local 3D solver is unchanged. |
| Atomic & Nuclear | 21 selected isotope or isomer records, serial α, β⁻ and isomeric transition examples, seeded statistics, binding energies, hydrogen hyperfine and seven successive ionization sequences | The models cover serial chains, positive ionization and the hydrogen contact term. |
| Molecule Builder | Coordinate and bond editing, undo/redo, saved variants, geometry comparison, XYZ, V2000 MOL/SDF, PDB and JSON exchange, three structural views | Bonds are explicit. XYZ stores positions, MOL preserves bond order and the PDB subset stores single connectivity. Calculated orbitals use the separate electronic-structure workflow. |
| Optional chemistry | Transfer or import bounded Cartesian XYZ into RHF/PBE/B3LYP optimization and harmonic vibrations | Two to five atoms, supported elements, charge between −2 and +2, closed-shell systems, and existing basis/resource limits. |
| Quantum Materials | P1 CIF import/export, triclinic cells, direct and reciprocal displays, graphene, hBN, ideal nanotubes and C₆₀ | CIF requires P1 and full occupancy. Nanotubes use a nearest-neighbor zone-folding model and C₆₀ provides idealized geometry. |
| Research Workspace | Local notebooks, Markdown and LaTeX, saved configurations, SHA-256 identifiers, expression sweeps and report/figure exports | Configurations capture the application route. Imported local geometry and full solver results use separate model-specific exports. |
| Periodic molecular dynamics | Periodic 3D particle boxes, velocity Verlet, energy and temperature diagnostics, thermostat, trajectories and replay | Single-species reduced-unit shifted-force Lennard–Jones fluid for 27 or 64 particles. |
| AI for Science and model guidance | Poisson PINN, variational neural oscillator, constrained inverse fit, learned pair potential, QM9 polarizability and route-specific guide | Focused validation cases. Pair targets are synthetic. Composition gives one value per formula. The guide uses curated explanations and runs locally. |
| WebGPU validation | Optional hydrogenic 1s density compute shader with pointwise CPU validation and timeout fallback | GPU compute is confined to this workload. The existing renderer retains its WebGL implementation. |

## Reference data

- The isotope lab uses a selected transcription of evaluated quantities in
  Kondev et al., *The NUBASE2020 evaluation of nuclear physics properties*,
  Chinese Physics C 45 (2021) 030001. The AMDC nubase_4.mas20 source
  had SHA-256 1585a5eea86c5e17e90307c7e6e786d060049c4039e392a261ff6db977df9859.
  The app includes the cited quantities needed for the selected nuclides.
  [Publication](https://doi.org/10.1088/1674-1137/abddae) ·
  [AMDC table and attribution](https://amdc.impcas.ac.cn/masstables/Ame2020/filel.html)
- NIST ASD 5.12 provides the ground configuration labels, successive
  ionization thresholds and stated uncertainties for H, He, Li, C, O, Cr
  and Cu. The app retains the original semi-empirical and nonexperimental
  notation. NIST defines the configurations as the principal ground-state
  components. The two source CSV queries had SHA-256
  45c04a336fc3e4d31bd14c39351b1b2056086d056980bf8105e28e67b3ab8f2a
  and ceb3edd8392a1fb3f72a62e42e7dcc5db5581f1c55f6276494edbb213e7373b2.
  [NIST ASD](https://physics.nist.gov/PhysRefData/ASD/ionEnergy.html) ·
  [Reference conventions](https://physics.nist.gov/PhysRefData/ASD/Html/iehelp.html)
- The hydrogen hyperfine approximation is compared to the 1420.405751768
  MHz measurement from a hydrogen maser. The displayed offset includes the
  approximation's omitted radiative and proton-structure terms.
  [NBS/NIST primary measurement](https://tf.nist.gov/general/pdf/13.pdf)

## Verification

The [extension science suite](../scripts/test_qal_extensions.mjs) checks
1D discrete eigenpairs and orthogonality, the second-order continuum
energy convergence of a box, 2D degeneracy and separability, layered-packet
norm accounting, molecular format round trips, half-life and conservation
relationships, ionization sequences, triclinic reciprocal geometry,
nanotube gap classes, and notebook expression evaluation and hashing.
The deterministic decay samples use a five-standard-deviation binomial
acceptance interval, and the independent contact-term benchmark uses a
0.3% tolerance to allow omitted physical effects.

The [XYZ tests](../tests/test_custom_xyz.py) check bounded parsing and
compare imported coordinates, energies and gradients against the catalog
for the same H₂ geometry. The [browser tests](../frontend/tests/qal-extensions.spec.ts)
exercise lab navigation, downloads, refresh and the builder-to-optimizer
transfer. See [quantum dynamics](QUANTUM_DYNAMICS.md),
[materials](MATERIALS_LAB.md) and [research records](RESEARCH_WORKSPACE.md)
for method limits and workflow details.

## Scientific machine learning

The browser PINN represents u as a straight-line boundary interpolant plus
x(1−x) times a shallow tanh network. For −u″ = A sin(πx), the output
weights minimize ridge-regularized collocation residuals. The result
compares with both the analytical solution and centered finite differences.
The variational harmonic oscillator uses a Gaussian envelope times
1 + w tanh²(x) and minimizes the Rayleigh quotient with Simpson
quadrature. The inverse solver fits a nonnegative amplitude and bounded
decay rate to seeded data or a restricted local CSV. It reports
residuals and an interior-fit linearized standard error.

The learned pair potential fits 24 radial features of reciprocal
separation and differentiates the result to obtain forces. With ε = 0.4 eV,
σ = 2.4 Å and 34 training points, the held-out RMS errors were 0.000266 eV
for energy and 0.0108 eV/Å for force on the stated finite interval.

The polarizability model uses a checked [QM9 release v2](https://api.figshare.com/v2/articles/1057646)
and the [source geometry exclusion list](https://api.figshare.com/v2/articles/1057644),
both CC0. Its [preparation script](../scripts/prepare_qm9_polarizability.py)
verifies both source checksums, excludes flagged or difficult structures
and emits one deterministically chosen molecule per composition. The
[derived snapshot](../frontend/src/science/learning/qm9-polarizability.json)
has SHA-256 418df516bb4400ec67904de76c3c246256f14c973698aaf4cd1611cdade74246.
The groups are 367 training, 123 calibration and 123 held-out
compositions. On the held-out split the MAE was 2.930 a₀³, versus
13.321 a₀³ for the training-mean baseline. The nominal 90% calibration
interval covered 90.2% of the held-out records. These are B3LYP reference
values for the documented dataset selection. [Dataset paper](https://doi.org/10.1038/sdata.2014.22)

## Periodic trajectories and compute validation

The periodic simulator uses V(r)=4ε[(σ/r)¹²−(σ/r)⁶] inside a
minimum-image cutoff with continuous potential and radial force. At
density 0.5, temperature 0.6 and fixed total time 2, the 27-particle
NVE case gave maximum absolute energy deviations of 0.008929 ε and
0.002246 ε at Δt = 0.004 and 0.002. At Δt = 0.001 the deviation was
0.000560 ε. The step-halving ratios are consistent with second-order
integration. Andersen collisions exchange energy and momentum with a
model bath, so the display switches to collision and temperature reporting.

The GPU benchmark evaluates a hydrogenic 1s plane on up to 513² points.
The worker accepts GPU output when the maximum absolute discrepancy
divided by the CPU peak is at most 10⁻⁵. Device resources are released
after the readback, and a worker deadline initiates the CPU fallback.
The performance display reports evaluation time and GPU dispatch/readback
time separately. [WebGPU specification](https://www.w3.org/TR/webgpu/)

One Playwright WebKit run at 257² samples measured a maximum absolute
GPU discrepancy of 2.2445×10⁻⁸ a₀⁻³, or 7.0512×10⁻⁸ relative to the
CPU peak. CPU evaluation took 4 ms. GPU dispatch and readback took
3 ms after pipeline creation. Those single-run timings apply to the
test host and exclude platform startup.

## Regression and delivery evidence

| Check | Result |
| --- | --- |
| Local Python with optional PySCF | 148 passing tests, including the bounded job entry point |
| Browser scientific and lifecycle suites | All configured checks and 13 in-app benchmark cases pass |
| Chrome with local Python | 189 passing browser tests |
| Chrome with standalone Pages | 46 passing browser tests and one expected skip for local-only 3D |
| Playwright WebKit | All nine extension workflows pass, including the optional WebGPU path |
| Local Firefox | Browser launch stopped before tests because the macOS runner could not open its profile. Hosted Linux validation is configured. |
| Local and Pages builds | Both TypeScript and Vite builds pass. The Pages artifact is 4,659,328 bytes. |

The gzip entry bundle is 41.06 kB versus 40.11 kB in the preceding
increment. Notebook math loads on route selection, and the context
guide, GPU tool and scientific dataset load only when opened. The
release workflow now uses the Chrome already provided by the Ubuntu 24.04
runner. An earlier hosted run passed Python and the public container
job while two Chrome jobs stopped during an Ubuntu package download.
[Earlier GitHub Actions run](https://github.com/Ap-95671/atomic-model/actions/runs/46669074290)

## Remaining release gates

General nonseparable stationary spectra, arbitrary decay networks,
non-P1 CIF symmetry expansion, general reactive or ab initio dynamics,
and a free-form scientific assistant remain open. Research records can
store configurations and sweeps. Arbitrary solver-output attachments
and multi-solver batch scheduling remain open. WebGPU coverage is
limited to the tested density kernel, while broader renderer migration
and native mobile accessibility and performance tests remain open.

The review branch remains a development preview. The release checklist
requires project license selection, transitive notice review, version
alignment, and authorized production integration followed by independent
HTTPS verification. [Release process](RELEASE_PROCESS.md)
