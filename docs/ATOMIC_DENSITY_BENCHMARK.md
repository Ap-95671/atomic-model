# Live Atom radial-density benchmark

Live Atom uses occupation-weighted Coulomb orbitals with Slater screening.
This benchmark measures how those radial electron densities differ from
independent one-electron and self-consistent references. It exercises the
same TypeScript density evaluator used by the Live Atom volume.

## Reproduce

From the repository root, with the normal Python and frontend dependencies
and the optional versions in `requirements-computation.txt` installed:

```sh
npm --prefix frontend ci
OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 .venv/bin/python \
  scripts/benchmark_atomic_density.py --output /tmp/atomic-density.json
```

The script checks the analytic hydrogen profile and moments, electron
population by shell, radial resolution, and reproduction of the PySCF
reference energies and shell mean radii. The chemistry CI job runs it with
one native-library thread. The JSON also reports second radial moments and
the change between the two reference basis sets.

## Methods

- Neutral ¹H in its 1s state uses the analytic Coulomb density with the
  electron–proton reduced mass. Its radial moments are
  `⟨r⟩ = 3a/2` and `⟨r²⟩ = 3a²` for reduced-mass Bohr scale `a`.
- Neutral ⁴He (1s²) and ²⁰Ne ([He] 2s² 2p⁶) use restricted Hartree–Fock.
  Neutral ¹²C ([He] 2s² 2p²) uses restricted open-shell Hartree–Fock with
  `2S = 2`. PySCF evaluates a fixed, point nucleus with cc-pV5Z and repeats
  each calculation with cc-pVQZ to measure basis sensitivity. The lowest
  occupied Hartree–Fock orbital is assigned to the 1s shell in these
  cases. The remaining occupied Hartree–Fock orbitals form the second shell.
- Both branches integrate `p(r) = r²∫ρ(r, Ω)dΩ` on 2,049 radii from 0 to
  24 Bohr, spaced quadratically to resolve the core. A 50-point Lebedev
  rule angularly averages both densities and removes dependence on the
  orientation of carbon's occupied p orbitals. Radial Simpson integration
  is repeated on half the intervals as a resolution check.
- The radial total-variation distance is `∫|p_model − p_ref|dr / (2N)`
  for `N` electrons. The maximum enclosed difference is
  `max_r |∫₀ʳ(p_model − p_ref)dr|`, in electrons.

[PySCF SCF methods](https://pyscf.org/user/scf.html) ·
[PySCF Lebedev implementation](https://pyscf.org/_modules/pyscf/dft/LebedevGrid.html) ·
[Slater screening](https://doi.org/10.1103/PhysRev.36.57)

## Measured results

PySCF 2.14.0, Python 3.14.7, Apple silicon. The mean radii are in Bohr.

| Atom | Shell | Live Atom ⟨r⟩ | Reference ⟨r⟩ | Absolute ⟨r⟩ change, cc-pVQZ to cc-pV5Z |
| --- | --- | ---: | ---: | ---: |
| ¹H | 1 | 1.500817 | 1.500817 | — |
| ⁴He | 1 | 0.882474 | 0.927203 | 0.000113 |
| ¹²C | 1 | 0.263170 | 0.268443 | 0.000002 |
| ¹²C | 2 | 1.692385 | 1.651844 | 0.000495 |
| ²⁰Ne | 1 | 0.154643 | 0.157631 | 0.000001 |
| ²⁰Ne | 2 | 0.897461 | 0.946880 | 0.000750 |

| Atom | Radial total variation | Maximum enclosed difference (electrons) | Total variation between Hartree–Fock bases |
| --- | ---: | ---: | ---: |
| ¹H | < 2 × 10⁻¹⁵ | < 2 × 10⁻¹⁵ | — |
| ⁴He | 3.43% | 0.063 | 0.084% |
| ¹²C | 6.96% | 0.285 | 0.043% |
| ²⁰Ne | 7.06% | 0.429 | 0.113% |

Every integrated shell population matched its occupation to within
`3 × 10⁻¹³` electrons in this run. The carbon valence shell extends further
on average in the screened model, while helium and neon's valence shells
are more compact. The radial discrepancies exceed the observed change
between the Hartree–Fock basis sets. That change measures basis sensitivity
within Hartree–Fock. Electron correlation, relativity, angular densities,
and heavier elements fall outside this benchmark.
