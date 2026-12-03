# Scientific methods

The browser labs for [slit diffraction, barrier scattering, spin and the
harmonic oscillator](QUANTUM_EXPERIMENTS.md) document their equations and
approximations. The numerical [wave propagation guide](QUANTUM_DYNAMICS.md)
covers custom potentials, eigenstates and refinement. See the
[molecular dynamics](MOLECULAR_DYNAMICS.md) and
[materials science](MATERIALS_LAB.md) guides for their models and units.

## Occupancy-weighted full-atom density

For the complete configuration Live Atom computes the sum of normalized
Coulomb orbital densities weighted by their occupations. It selects the
effective charge with Slater screening for many-electron species and uses the
bare nuclear charge for one-electron species. Core and valence isolation change
which terms contribute to the display and to the displayed integral. Repeated
sampling draws electron positions from those distributions, while coherent states
use complex amplitudes within the supported one-electron basis. The
[Live Atom model notes](LIVE_ATOM.md) describe normalization, photon and
external-field limits, and units.
The [radial-density benchmark](ATOMIC_DENSITY_BENCHMARK.md) measures the
model's differences from analytic hydrogen and Hartree–Fock references.

## Driven optical Bloch model

When relaxation or dephasing is supplied, a symmetric split step combines a
coherent Bloch-vector rotation with exact zero-temperature amplitude damping
and pure dephasing. The transverse rate is `Γ₂ = Γ₁/2 + Γφ` and the plotted
upper-state relaxation rate is `Γ₁Pₑ`. The separate steady-state scan assumes
a continuously driven transition with nonzero population decay and reports
power-broadened FWHM in GHz. The ionization threshold uses the prepared
hydrogenic level binding energy. It is a kinematic threshold comparison.
See [independent validation](SCIENTIFIC_VALIDATION.md) and the
[rotating-wave model](https://ocw.mit.edu/courses/5-61-physical-chemistry-fall-2017/23f23a23487b97c09aaf468f478987c9_MIT5_61F17_lec36.pdf).

## Two-state coherent photon drive

The coherent drive reuses the selected hydrogenic transition and its E1 matrix
element. The model treats the selected dipole component `d` as the coupling
to a classical field of peak amplitude `E`. With angular detuning
`Δ = 2π(f − f₀)` and `Ω = |d|E/ℏ`, the rotating-wave Hamiltonian gives
`P_transfer(t) = Ω² sin²(t √(Ω² + Δ²)/2) / (Ω² + Δ²)`. The analytical
result belongs to an effective two-state model. Lower-state preparation shows
absorption and upper-state preparation shows stimulated emission. A zero
E1 matrix element produces zero transfer. The spectral plot scans the transfer
at the end of the rectangular pulse. It includes duration and drive strength,
while spontaneous decay, dephasing, fluorescence, other levels and continuum
ionization are outside this model. Supported inputs keep the generalized Rabi
frequency within 1% of the carrier, at least ten carrier periods within the
pulse, and at most 80 generalized Rabi cycles within the time plot.
[MIT rotating-wave derivation](https://ocw.mit.edu/courses/5-61-physical-chemistry-fall-2017/23f23a23487b97c09aaf468f478987c9_MIT5_61F17_lec36.pdf) · [CODATA 2022](https://physics.nist.gov/cuu/pdf/JPCRD2022CODATA.pdf)

## Atomic evolution experiments

Rutherford scattering uses the repulsive point-Coulomb potential `k/r` with
`k = Zα Zₜ e²/(4πε₀)` and `Zα = 2`. With `a = k/(2E)`, the deflection is
`θ = 2 atan2(a, b)` and the periapsis is `a + √(a²+b²)`. The open hyperbola
is drawn with equal physical scale on both axes. The angular histogram
integrates the impact-parameter area distribution of a uniform disk, using
`P(Θ ≥ θ) = min(1, [a cot(θ/2)/b_max]²)`. This is an analytical classical
single-scattering model with a fixed target and no screening or nuclear force.
The de Broglie ring draws one real component of a wave with wavelength
`2πr/N`. Integer `N` closes the phase. Noninteger `N` displays a seam mismatch
in a qualitative standing-wave illustration.
[Rutherford paper](https://doi.org/10.1080/14786440508637080) · [de Broglie Nobel lecture](https://www.nobelprize.org/uploads/2016/04/broglie-lecture.pdf)

The original 2.0 record below is preserved. Current 3.0 alpha additions and
independent numerical evidence are in [3.0 validation](QUANTUM_LAB_3_VALIDATION.md);
[current limitations](LIMITATIONS.md) and the [feature audit](FEATURE_COMPLETENESS_AUDIT.md)
supersede starting-state missing-feature descriptions.

All lengths use Bohr radii internally. Atomic energies in the original API
are eV; displayed photon wavelengths are explicitly vacuum nm. New APIs carry
model and unit metadata. Original hydrogenic evaluation remains unchanged.

## State-resolved spectroscopy

`quantum_engine/spectroscopy` evaluates
`⟨f|r_q|i⟩ = ∫ R_f(r) R_i(r) r³ dr × ∫ Y_f* √(4π/3)Y_1^q Y_i dΩ`.
Radial quadrature uses adaptive integration with a checked error estimate;
angular quadrature uses 24-point Gauss–Legendre and 48 periodic azimuth points.
The dimensionless Z=1 radial integral is cached and rescaled by the physical
reduced-mass Bohr length. The basis uses complex magnetic eigenstates.

E1 gates: Δl=±1, Δm=q and unchanged spin. Selected q components are summed
in squared magnitude, not coherently added. The displayed quantity is a
spatial matrix element squared (a₀²), not a photon rate or population-dependent
line intensity. Emission helicity conventions depend on propagation direction.
Same-n transitions are rejected because the implemented Coulomb energies are
degenerate and supply no nonzero photon energy.

Lyman, Balmer and Paschen plots show shell energy differences through n=12,
with equal-height markers and no intensity claim. Their series limits follow
the same reduced-mass Coulomb model. Fine/hyperfine structure, QED, broadening
and external fields are excluded.

## Born-rule measurement

`quantum_engine/measurement` reuses validated 3D inverse-CDF radial and
angular rejection sampling. Sixty radial bins extend to 99.9% probability;
the remaining tail is counted separately. Theory integrates probability over
each bin. Counts are divided by the **whole batch size** and bin width, so the
plotted portion is not silently renormalized to one.

For effective length a, analytical moments are
`⟨r⟩ = a[3n²−l(l+1)]/2` and
`⟨r²⟩ = a²n²[5n²+1−3l(l+1)]/2`.
Angular quadrature supplies `⟨u_i²⟩`. Position and momentum parity give zero
Cartesian means; `σx_i²=⟨r²⟩⟨u_i²⟩`. The Fourier-space hydrogenic harmonic
has the same angular density, and the Coulomb virial theorem gives
`σp_i²=⟨u_i²⟩/(na)²` in (ℏ/a₀)². Uncertainty products describe the prepared
ensemble, not simultaneous exact outcomes. Radial σr is explicitly separate.
Seeds allow reproducibility; independent batches use new seeds.

## References and conventions

- [NIST selection rules and line strengths](https://physics.nist.gov/Pubs/AtSpec/node17.html).
- [NIST hydrogen strong lines](https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable2_a.htm).
  Lyman α vacuum components: 121.566824 and 121.567364 nm. Optical wavelengths
  in that table are **air** wavelengths and must not be directly compared with
  the app's vacuum results.
- [SciPy spherical harmonics](https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.sph_harm_y.html),
  polar θ, azimuth φ, Condon–Shortley phase.

Each supported laboratory carries an in-app assumptions panel. Multi-electron
atoms are rejected by these new hydrogenic APIs rather than assigned hydrogen
spectra or uncertainty predictions.

## Exact time evolution and numerical scattering

Dynamics uses two orthonormal infinite-well eigenstates
`φ_n=√(2/L) sin(nπx/L)`, `E_n=n²π²/(2L²)` and normalized complex coefficients.
The browser evaluates the exact spectral phase, with separate amplitude and
probability plots on fixed scales. Analytical `⟨x⟩` uses diagonal L/2 and
`x_ab=−8Lab/[π²(a²−b²)²]` for opposite parity (zero otherwise). This is a 1D
hard-wall model, **not time-dependent hydrogen**. One period is displayed;
playback is opt-in and its viewing rate is unrelated to physical clock time.

Tunneling uses second-order Strang splitting,
`exp(−iVdt/2) FFT⁻¹ exp(−ik²dt/2) FFT exp(−iVdt/2)`, on 1024/2048
cell-centered periodic grid points in [−100,100) a₀. Initial position standard
deviation is σ, with mean momentum k. The initial state is normalized once;
no step-by-step renormalization hides norm loss. Every step checks norm and
boundary-zone probability; the API retains at most 81 display frames and 512
spatial samples, with at most 6000 propagation steps. The full internal grid
is used for regional integrals. The actual sampled barrier width is reported.

The finite-barrier plane-wave formula uses sinh below the barrier, sin above
it and the continuous E=V limit. The packet reference averages T(k²/2) over
its positive-momentum spectral probability. Finite-time regional probability
is distinguished from asymptotic scattering. Periodic wrap-around and ongoing
barrier occupancy produce explicit warnings. A conserved norm alone does not
prove time/grid convergence.

Reference: [Feit, Fleck & Steiger, J. Computational Physics 47 (1982), 412–433](https://doi.org/10.1016/0021-9991(82)90091-2).

## H₂⁺ molecular orbitals and bonding

The two basis functions are normalized hydrogen 1s Slater orbitals on fixed
centers ±R/2. Analytical integrals:
`S=exp(−R)(1+R+R²/3)`,
`J=−1/R+exp(−2R)(1+1/R)`, `K=−exp(−R)(1+R)`,
`H_AA=−1/2+J`, `H_AB=−S/2+K`.
SciPy solves the symmetric generalized eigenproblem `Hc=ESc` and verifies
S-orthonormality. Total energy adds nuclear repulsion 1/R. The model predicts
R≈2.49283 a₀, E≈−0.56483099 Eₕ; the discrepancy with an accurate H₂⁺ solution
is a limitation of the **fixed-exponent two-function basis**.

The 65³-grid surfaces evaluate the resulting `cA φA+cB φB`, extracting positive
and negative amplitude levels. Atomic A/B views evaluate each original basis
function. The antibonding nodal plane follows antisymmetry; no decorative
molecular geometry is substituted. The bond curve includes both total
energies, electronic and nuclear contributions, minimum and H + proton
asymptote. Surface cache: at most 12 molecular entries; bond curve cached once.

Reference: [MIT 5.61 Fall 2017, problem set 8 solutions](https://ocw.mit.edu/courses/5-61-physical-chemistry-fall-2017/baa9411b4794655a75eb93f81fa26239_MIT5_61F17_pset8_soln.pdf).
MIT includes nuclear repulsion inside its Hamiltonian convention; here it is
separated and added to total energies. The total predictions agree.

## Restricted Hartree–Fock foundation

`quantum_engine/hartree_fock` computes normalized s-Gaussian overlap, kinetic,
nuclear attraction and four-center electron-repulsion integrals analytically
using the Boys F₀ function with a small-argument expansion. Published BSE
STO-3G H/He exponents and contractions are bundled. The expanded option uses
those primitives as independent functions (3 per atom), increasing variational
freedom without claiming a complete-basis result.

SCF uses `P=2 C_occ C_occᵀ`, `F=H+J[P]−K[P]/2`, generalized eigensolves,
20% density damping, ΔE<1e-10 Eₕ and max density change<1e-8, at most 100
iterations. Total energy is `½ Tr[P(H+F)] + E_nuc`. Nonconvergence and failed
invariants raise errors, rather than returning a nominally converged result.
The API returns matrices, ERIs, occupations, iteration history, electron count,
orthonormality and residuals. Total density evaluates `ρ(r)=φᵀPφ`; HOMO/LUMO
surfaces evaluate calculated MO coefficients. The finite-grid density integral
is reported separately from exact basis-space `Tr(PS)=2`.

He/STO-3G gives −2.8077839566 Eₕ; H₂ at 1.4 a₀ gives −1.1167143252 Eₕ.
Uncontracting lowers both energies, to about −2.8162463082 and −1.1200169522 Eₕ.
RHF excludes correlation and fails H₂ dissociation into correlated radicals;
this limitation is displayed alongside the computed energy curve.

## External fields, spin and fine structure

Separate n=2 hydrogen experiments use infinite nuclear mass. First-order
Zeeman includes an orbital-only spinless comparison and coupled `gJ mJ μB B`
levels, with s=½, g_s=2 and B≤0.05 T to keep magnetic mixing small relative to
fine structure. Valid j=l±½ is enforced. Angular-momentum magnitudes are
l(l+1), s(s+1), j(j+1) in ℏ².

The Stark calculation diagonalizes the degenerate 2s/2p_z perturbation matrix
with off-diagonal −3F Eₕ. It calculates actual mixed wavefunction density on the
z axis, not stretched meshes. The other two 2p magnetic states have zero
first-order shifts. The plot is a 3D density **slice**, not a normalized 1D
probability. At zero field, a basis choice is retained in the degenerate space.
The electric and magnetic Hamiltonians are not combined.

Fine-structure energies evaluate the Dirac point-Coulomb formula for n=2, j=½
and 3/2 with stable `log1p`/`expm1` arithmetic. The approximately 4.5283e-5 eV
splitting agrees with the leading mc²α⁴/32 limit. QED/Lamb, hyperfine and finite
nuclear effects are excluded; formulas are not applied to many-electron atoms.
References: [UCSD n=2 Stark derivation](https://quantummechanics.ucsd.edu/ph130a/130_notes/node338.html),
[NIST hydrogen levels](https://physics.nist.gov/PhysRefData/Handbook/Tables/hydrogentable5.htm).

## Reference diagrams and molecular structures

Elementary homonuclear MO diagrams are reference occupation schemes, with
ordinal ordering and no numerical energies or decorative spatial orbitals.
Pauli/Hund filling yields O₂'s two unpaired π* electrons and zero elementary
He₂ bond order. B/C/N place π2p below σ2p; O/F/Ne reverse the order. Filled
1s cores cancel from valence bond order. Weak dispersion binding is not ruled
out by zero elementary covalent bond order.
[MIT molecular-orbital lecture](https://ocw.mit.edu/courses/5-111sc-principles-of-chemical-science-fall-2014/bceb89367a2924eab97dcb476cec369e_MIT5_111F14_Lec13.pdf).

Six offline PubChem3D conformers preserve source coordinates and connectivity.
Bond lengths and all bonded three-atom angles are calculated from them. These
are theoretical reference conformers, not measured equilibrium geometries or
local optimizations. Rendered ball sizes/sticks are schematic. The app labels
coordinate units and source IDs and retains the source JSON.
[PubChem3D generation methodology](https://pmc.ncbi.nlm.nih.gov/articles/PMC3042967/).

## Optional PySCF HF/DFT

PySCF 2.14.0 and h5py 3.16.0 were installed and executed on unchanged Python
3.14.7/macOS arm64. They are optional, in `requirements-computation.txt`; core
atomic, molecular LCAO, 1D experiments and the in-house RHF engine do not import
PySCF. Supported closed-shell systems: H₂ (1.4 a₀), He and the six bundled
conformers. Methods: restricted HF, PBE and B3LYP; basis: STO-3G or 6-31G.
No arbitrary method, code, atom list or filesystem path can be supplied.

A fixed Python worker subprocess bounds native-library calculations to 12 s
and 80 SCF cycles. The existing two-job semaphore bounds concurrency; comparison
calculations run sequentially in the same slot. Subprocess execution uses no
shell. Missing engines, timeout and nonconvergence return explicit errors.
SCF target is 1e-9 Eₕ; DFT integration grid level 1 is disclosed. Electron count
is checked with Tr(DS); MO occupations/energies, convergence history and total
energy are returned. AO evaluation in 8192-point batches generates calculated
HOMO/LUMO or density surfaces on a 65³ grid. Tight cores may be under-resolved.
Same-geometry/basis HF comparison is available without implying a universal
cross-method energy ranking. This backend does not optimize geometry or
calculate electrostatic potential.
[PySCF quickstart and method documentation](https://pyscf.org/quickstart.html).
