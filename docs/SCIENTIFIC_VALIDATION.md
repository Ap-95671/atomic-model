# Scientific validation

## Workspace and Live Atom development preview

| Check | Observed result |
| --- | --- |
| Python regressions with optional chemistry installed | 144 passed |
| Browser scientific reference and invariant checks | 13,365 passed, including 3,318 Live Atom checks |
| Full local Chrome workflows | 173 passed |
| API-blocked Pages Chrome workflows | 30 passed, one local-only case skipped |
| API-blocked Playwright WebKit Live Atom workflows | 5 passed |
| Builds and packaging | Local and static TypeScript/Vite builds, pip consistency, and core and chemistry SDK examples passed |

The 1 December completion audit reproduced these counts on the candidate
with the explicit Static Orbitals homepage entry point. A separate run of
the production-source Chrome suite passed 16 cases on the public HTTPS site.
The candidate’s five focused WebKit runs used Playwright’s engine on macOS.
Native Safari and broader device testing remain tracked in
[issue #16](https://github.com/Ap-95671/atomic-model/issues/16).

The candidate checks cover every bundled reference configuration, occupation
and radial integrals, seeded sampling, analytic hydrogen density and moments,
stationary and coherent states, selection rules and supported fields. The
full-atom benchmark verifies internal model invariants. Independent
many-electron density comparisons are tracked in
[issue #15](https://github.com/Ap-95671/atomic-model/issues/15).
The hosted Actions conclusions for this candidate appear on
[draft PR #12](https://github.com/Ap-95671/atomic-model/pull/12/checks).
[Live Atom validation and benchmark details](LIVE_ATOM.md#verification-and-performance)

## Quantum experiments, numerical dynamics and materials

Open **Scientific Validation** to run ten offline analytical cases and export
their inputs, reference values, absolute and relative errors and tolerance
rationale. Run `npm --prefix frontend run test:science` for the broader
scripted numerical tests. The [development report](QUANTUM_LAB_4_LAB_INCREMENT.md)
records observed errors, performance, scope and browser coverage.

NIST ASD publishes versioned critically evaluated atomic data. CCCBDB
SRD 101 release 22 publishes experimental and computed chemistry references
with separate contributors and methods. MolSSI QCArchive provides
versioned server APIs and offline dataset views, with permissions and
provenance to verify per selected published dataset. IAEA LiveChart
documents an API sourced from ENSDF and other contributing evaluations.
The application links to these databases. This increment uses analytical
cases and CODATA constants. Any later bundled record selection needs
dataset-specific attribution, version, redistribution review and a checksum.

[NIST ASD](https://www.nist.gov/pml/atomic-spectra-database) ·
[NIST CCCBDB](https://cccbdb.nist.gov/) ·
[NIST use terms](https://www.nist.gov/copyrights-disclaimers) ·
[QCArchive dataset views](https://docs.qcarchive.molssi.org/user_guide/datasets/caching.html) ·
[IAEA LiveChart API](https://www-nds.iaea.org/relnsd/vcharthtml/api_v0_guide.html) ·
[IAEA use terms](https://nucleus.iaea.org/Pages/Others/Terms-Of-Use.aspx)

## Historical scientific records

## Numerical propagation and open-system optics continuation

- At grid spacing 0.5 a₀ and wall width 1.5 a₀, two grid columns coincide
  exactly with the potential boundaries. For the same initial packet with
  and without the rectangular wall, the difference in total energies divided
  by the wall height equals its occupation. The tests check this identity
  in 1D, 2D and 3D and verify that all three regions sum to the norm.

- Browser TDSE checks cover the analytical complex free Gaussian in 1D and as
  a separable 2D product, the hard-wall ground-state phase, a Crank–Nicolson
  comparison with the free reference, oscillator time-step refinement, a
  driven momentum mean, absorbing norm loss and barrier transmission against
  a bandwidth-weighted stationary reference. Double slits are checked for
  nonzero reflected and transmitted populations and transverse symmetry.
- Local 3D tests compare three-component momentum and position with a
  separable Gaussian and compare the complex plane with an analytical
  solution. They verify harmonic phase convergence, absorption, output
  limits and the cancellable job path without the optional PySCF dependency.
- The optical Bloch integrator composes an exact coherent rotation with exact
  Markovian damping in symmetric order. Independent RK4 agrees in the detuned
  population and coherence reference within `10⁻⁵`. The suite also checks
  exponential population decay, density-matrix positivity, and the weak-drive
  and half-maximum linewidth limits.
- The Coulomb volume grid matches analytical 1s physical-density samples and
  a zero-density 2p₀ nodal plane. Chromium exercises actual texture lifetimes,
  draw changes under thresholds and restoration of an idle lost context.

## 4.0 development record

Browser cloud sampling uses the same normalized Coulomb radial and angular
functions as the existing parity suite. Added seeded duplicate-sample checks,
100,000-sample runs for the 1s radial first and second moments, 1s inversion
symmetry, real 2pₓ and complex 2p angular moments, and phase conventions.
Density slices match the analytical hydrogenic 1s density at the centre and
corner of an offset oblique plane. The 2p₀ slice through its XY node is zero.
The browser science script reports 5,524 scalar/array checks after these additions.

Coherent drive adds 980 checks for resonant π/2π pulses, zero drive and
forbidden coupling, detuning symmetry, bounded probabilities, conserved
population and input limits. An independent fourth-order Runge–Kutta
integration of the complex Schrödinger state agrees with the closed-form
detuned probability within `10⁻⁹`. The E1 matrix elements and selection rules
continue to use the existing cross-engine spectroscopy references. Rutherford
scattering and the de Broglie ring add 40 checks for head-on and right-angle
limits, Coulomb turning-point energy, trajectory endpoints, angular
normalization, wavelength and phase closure.

The historical 2.0 and 3.0 evidence below applies to the specific models and
versions identified in each record. See [current development status](QUANTUM_LAB_4_IMPLEMENTATION.md).

The original 2.0 record below is preserved. Current 3.0 alpha additions and
independent numerical evidence are in [3.0 validation](QUANTUM_LAB_3_VALIDATION.md);
[current limitations](LIMITATIONS.md) and the [feature audit](FEATURE_COMPLETENESS_AUDIT.md)
supersede starting-state missing-feature descriptions.

Baseline: 36 tests. Frontend foundation: 12 browser checks. Spectroscopy and
measurement milestone: **46 Python tests, 19 browser tests passed**; production
TypeScript/Vite build passed. Later milestone totals supersede these counts.

New independent checks (`tests/test_experiments.py`):

- Exact infinite-mass `1s–2p` radial integral `256/(81√6)` and z matrix element
  `128√2/243`, matching numerical quadrature to 10 decimal places.
- Summing final 2p magnetic states reproduces nonrelativistic oscillator
  strength 0.41619671798 (test benchmark, not a displayed radiation rate).
- Reverse transition strengths, Z² energy and 1/Z² dipole-strength scaling,
  absorption/emission signs, spin/polarization restrictions and forbidden states.
- Reduced-mass Lyman α agrees within 0.003 nm with NIST vacuum components;
  tolerance includes the excluded relativistic/QED structure. No air/vacuum
  mismatch is hidden by a loose optical-line tolerance.
- Photon E=hf and λf=c, all three monotone series and their limits.
- 60,000 sampled 1s outcomes have mean radius within 0.015 a₀ of 1.5 a₀.
- Fixed-seed 2p_z histogram passes a bin-integrated chi-square check; 2p_z
  analytical ⟨z²⟩=18 a₀² and ground-state σx=1, σp=1/√3 are reproduced.
- Counts plus tail equal batch size; integrated theory plus tail equals one;
  charge scaling preserves dimensionless uncertainty products.
- Invalid states, seeds, counts, multi-electron inputs, polarization and capacity
  limits receive HTTP errors. All original HTTP contracts remain covered.

Browser checks exercise actual WebGL controls, forms, navigation, keyboard tabs,
dialog focus return, errors, loading, cancellation on lab switches, local
save/restore/defaults and successful CSV/PNG downloads. Responsive document
width is measured; plots and wide data tables scroll within their own panels.

These tests establish correctness within the implemented models. They do not
validate missing many-electron, molecular, field or relativistic solvers.

Dynamics/scattering add nine scientific tests and an HTTP contract test:
stationary eigenstate density at four times, normalization, hard walls,
complex-coefficient expectation values checked by independent Simpson
quadrature, revival and same-parity interference; free Gaussian center and
variance; plane-wave barrier limits and resonance; regional probability sum;
<1e-10 norm drift; default transmitted probability within 0.012 of its
bandwidth average; improved dt=.04 over .08 against .01; 1024/2048 grid
agreement within 0.006 at matched sampled barrier width; and boundary warnings.
The discontinuous rectangular potential limits spatial convergence; these are
educational grids with explicit diagnostics, not guaranteed scattering accuracy
for every permitted input. All 56 Python tests passed at this milestone.

H₂⁺ adds five scientific tests and an API test (62 Python tests pass):
S-orthonormality and generalized eigenproblem residuals at five separations;
independent cylindrical quadrature of overlap and both MO norms (2e-6 absolute
tolerance); exact midpoint nodal plane; extracted mesh amplitude residuals;
fixed-basis energy minimum and dissociation; invalid inputs and cache reuse.
The 2.49283 a₀ / −0.56483099 Eₕ minimum matches the fixed-1s LCAO model in
MIT's 5.61 notes, rather than claiming agreement with an accurate H₂⁺ solution.
Molecular browser checks exercise both states, distance changes, camera and
image/data exports, plus 320/768/1024/1440 px layouts.

RHF adds five scientific tests plus an API contract: reference He/H₂ energies,
SCF convergence, electron count, S-orthonormality, `PSP=2P`, ERI permutation
symmetry and Boys limit; nonconvergence rejection; expanded-basis variational
lowering; numerical density integration; and independent PySCF comparisons.
PySCF 2.14.0 successfully runs on the existing Python 3.14.7/macOS arm64.
Against PySCF’s built-in STO-3G, energy differences are 9.26e-10 Eₕ (He) and
−1.13e-10 Eₕ (H₂); max ERI differences 2.72e-9/9.05e-10 Eₕ, respectively.
Tolerances 1e-8 Eₕ energy and 5e-9 integrals account for published basis-data
rounding; no energy offset or fitted correction is applied.

Final scientific scope adds zero-field, Stark matrix eigenproblem/mixing and
field-reversal checks; gJ=2, 2/3, 4/3 limits; Dirac versus α⁴ splitting;
invalid coupling/field rejection; all source-coordinate/connectivity checks;
MO filling, ordering, magnetism and bond-order benchmarks for ten diatomics;
optional backend absence/timeout/whitelist rejection; and actual PySCF PBE,
B3LYP and expanded-basis executions. PBE H₂ grid-level 1 agrees with level 3
within 2e-5 Eₕ. H₂ HF total −1.11671432506 Eₕ; PBE −1.15206545538 Eₕ and
B3LYP −1.16540179496 Eₕ with this geometry/basis/grid. These values describe
different models and are not exact experimental energies.

**80 Python tests pass**, including optional computations on this Mac. Tests
requiring PySCF skip explicitly when it is absent; missing-backend error tests
still run. Browser and accessibility totals are recorded in the release audit.
Upstream scikit-image/NumPy deprecations and PySCF tempfile/OpenMP diagnostics
are visible and do not invalidate numerical results.
