# Supported scope and remaining work

Live Atom supports full **reference configurations** for 118 neutral elements
and 456 charged entries. Its effective-charge orbital sums omit relaxation,
self-consistency, electron correlation and relativistic structure. The
`49³` density volume has limited resolution across wide physical scales.
Selected coherent one-electron states and weak-field demonstrations have
explicit basis and isotope limits. Photoionization reports only a threshold
comparison. See [Live Atom’s scientific scope](LIVE_ATOM.md).

The [3.4 continuation](QUANTUM_LAB_4_CONTINUATION.md) adds configurable finite
grids and bounded browser or local jobs. Crank–Nicolson is restricted to 1D
hard walls. FFTs use finite periodic domains with optional absorbing layers.
An absorber may reflect, and regional probabilities need separation before
interpretation. WebGL volume opacity visualizes sampled relative density.
Optical relaxation and dephasing rates are phenomenological. The ionization
threshold comparison leaves continuum dynamics open.

The [4.0 development report](QUANTUM_LAB_4_IMPLEMENTATION.md) describes earlier
branch work. The coherent-drive experiment is a closed two-state model and
omits spontaneous decay, fluorescence and ionization. Historical scattering
captures a point-Coulomb fixed-target limit. Dense orbital particles and density
slices use the existing Coulomb models. See [rendering limits](RENDERING_ENGINE.md).
The [laboratory continuation](QUANTUM_LAB_4_CONTINUED_LABS.md) records the new
solvers, data sources, notebook workflows and validation scope.

Every implemented screen calculates its stated model or explicitly shows source
reference data. No missing engine is represented by successful fake output.
See `QUANTUM_LAB_3_VALIDATION.md` for actual test/reference evidence.

- Atomic Explorer remains nonrelativistic hydrogenic; many-electron Z_eff is
  illustrative. Ion/isotope uncertainty and schematic nuclei remain explicit.
  The Atomic & Nuclear lab adds the leading hydrogen nS Fermi-contact term.
  General self-consistent relativistic atoms, nuclear structure corrections,
  and QED remain outside these models.
- Dynamics supports the preserved two-state well, 1–8-state well and finite
  one-electron spectral models. Spatial TDSE propagation uses fixed grids and
  listed potentials, including supported drives, with 3D execution available
  locally. Live Atom also refreshes seeded position samples. A point represents
  a draw from a probability distribution.
- Tunneling remains a finite periodic 1D split-operator grid, with dt/dx/boundary
  diagnostics. Regional left probability includes incident amplitude until
  outgoing packets separate. Browser abort does not interrupt active core NumPy.
- H2+ has two normalized Slater 1s functions with fixed or bonding-optimized
  common exponent. This improves the basis but is not exact, polarized or a
  many-electron solution. The physical isolated-H reference and fixed-basis
  dissociation asymptote are distinct when zeta differs from one.
- Reference MO diagrams retain ordinal energies. Calculated HF/DFT orbitals
  now support alpha/beta spin and additional systems/bases; O2 uses an explicit
  chosen triplet, not a proof of its global ground state. UHF/UKS can be spin
  contaminated; orbital energies are not electronic excitation energies.
- New SCF/geometry/correlation/response/VQE workflows are optional PySCF with
  two shared worker slots and a 90-second wall limit; legacy fixed-geometry
  HF/DFT GET retains its 12-second bound. `max_memory=384` MiB is a PySCF
  workspace hint, not a hard OS memory cap. Input/basis/CI limits remain essential.
- Geometry/vibrations: closed-shell RHF/PBE/B3LYP only, 2–5 atoms, ≤50 AOs,
  analytic-gradient local BFGS and bounded XYZ import. Open-shell optimization,
  global minima and transition-state searches remain open. Harmonic modes
  project rigid motion and use unscaled frequencies with average atomic masses.
  Isotope controls and IR/Raman intensities remain open.
  Imaginary frequencies indicate instability, not negative-energy absorption.
- Post-HF: restricted reference, ≤5 atoms / ≤30 AOs; finite CI/active spaces.
  MP2/CCSD(T) are nonvariational and can fail near degeneracy. CASCI/CASSCF use
  user-sized contiguous frontier orbitals, not chemically automatic selection.
  FCI is exact only within the chosen finite basis. UHF does not solve correlation.
- Electronic response: up to five vertical singlets; TDHF/TDDFT/TDA-CIS,
  length-gauge dipoles/strengths and NTO pair/AO data. No dedicated NTO surfaces,
  excited-geometry relaxation or general double-excitation treatment. Spectrum
  linewidth is arbitrary, not a measured lifetime. HOMO viewport is the reference.
- Lindblad model is a constant, Markovian ideal qubit with amplitude relaxation
  and pure dephasing; no finite-temperature excitation or non-Markovian memory.
  Pure/mixed-state entropy/purity are computed, not inferred from animations.
- Circuits are ideal 1–5 qubit pure state vectors, ≤32 gates, final independent
  computational-basis shots; no mid-circuit conditionals, hardware or noise.
  Molecular VQE is H2/STO-3G only; the H2-specific doubles ansatz is sufficient
  in that parity sector, with no general-molecule/quantum-advantage implication.
- Materials include illustrative nearest-neighbor hopping, P1 CIF geometry,
  and ideal graphene, hBN, nanotube and C₆₀ structures. Measured band gaps,
  periodic DFT and interactions remain outside the models. DOS is a finite
  BZ histogram per cell/spin, with grid/binning artifacts.
- Adaptive chemistry method selection remains a transparent lookup on exact
  benchmark conditions. Its guidance abstains on held-out or new molecules.
  The separate AI for Science workspace has bounded trained models and a
  QM9 composition benchmark. Its molecular predictions omit isomer identity,
  and its pair potential models synthetic two-body data.
- Molecular dynamics covers harmonic diatomics and a periodic 27- or
  64-particle Lennard–Jones model. The latter can sample an Andersen bath.
  Reactive forces, bond formation and general force-field parameterization
  remain outside the supported models. [Dynamics methods](MOLECULAR_DYNAMICS.md)
- Fields remain separate weak n=2 hydrogen Stark/Zeeman and Dirac experiments.
  More general combined-field manifolds and driven 3D views are incomplete.
- Finite meshes may miss small lobes/tight cores. Thresholds are fractions of
  sampled amplitude/density peaks, not enclosed probabilities. Source PubChem
  conformers are not optimized unless that separate calculation succeeds.
- The Research Workspace supports portable local notebooks with explicit route
  captures and expression sweeps. Private file inputs and arbitrary solver
  outputs require their own exports. Further atomic-controller decomposition
  and all-device/GPU-state audits remain incomplete.
- Browser checks cover Chrome and selected Playwright Firefox/WebKit
  workflows subject to runner availability. Native mobile and Safari browser
  coverage, a formal accessibility audit, and full device/driver memory
  evidence remain open. WebGPU is limited to a validated density workload.
- SDK is an experimental local alpha with bundled data, not a stable release or
  published PyPI package. Owner license approval remains pending. No merges,
  force pushes or public production deployment are included in this work.


Public-demo mode is now implemented separately and container-tested with stricter
preview/workload limits; it preserves the full local source. Railway activation
is blocked by paid-upgrade requirements under the owner's free/trial-only budget.
The Railway service has no public HTTPS deployment. The separate Cloudflare
Pages browser edition is live. See [Railway](RAILWAY_DEPLOYMENT.md) and
[Cloudflare Pages](CLOUDFLARE_PAGES.md) for their individual verification records.
