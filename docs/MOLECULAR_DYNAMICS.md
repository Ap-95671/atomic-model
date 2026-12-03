# Molecular Dynamics

Open **Molecular Lab → Diatomic dynamics** to run a collinear harmonic
diatomic with one internal degree of freedom and its center of mass fixed.
It is available without PySCF in both application editions.

V(r) = k(r − r₀)²/2. The relative acceleration is −k(r − r₀)/μ for reduced
mass μ = m₁m₂/(m₁+m₂). Velocity Verlet updates positions using the current
acceleration and velocities using the mean of successive accelerations.
The seeded initial relative velocity is Gaussian with variance kᵦT/μ.
Subsequent motion is isolated NVE. Instantaneous 2K/kᵦ is a one-degree-of-freedom
kinetic diagnostic. A sampled initial velocity does not maintain a thermostat.
The harmonic spring represents an educational force field with a fixed bond.

The worker accepts up to 20,000 steps and retains up to 241 snapshots.
It rejects time steps with ωΔt > 0.3 and initial amplitudes above 75% of
the equilibrium separation. Cancellation disposes the worker. The closed
solution x(t) = x₀ cos(ωt) + v₀ sin(ωt)/ω and ω = √(k/μ) give independent
position and period references. The browser reports absolute trajectory and energy errors.
A force check compares an analytical derivative with a finite difference.
For the 80 fs test with masses 1 and 2 u, stiffness 30 eV Å⁻², extension
0.05 Å and zero initial velocity, the analytical period is 9.53549 fs.

| Time step / fs | Maximum energy error / eV | Maximum bond error / Å |
| ---: | ---: | ---: |
| 0.20 | 1.62818×10⁻⁴ | 1.87686×10⁻³ |
| 0.10 | 4.07016×10⁻⁵ | 4.69147×10⁻⁴ |
| 0.05 | 1.01762×10⁻⁵ | 1.17254×10⁻⁴ |

Halving the time step reduces both errors by approximately four.

JSON exports include the versioned solver contract, units, initial settings
and seed, mass and thermal constants revision, saved frame stride, time,
atom coordinates and velocities, and energy components. The same lab accepts
its JSON exports up to 256 KiB. Replay validates settings and units and
recomputes all frames. CSV exports cover the same trajectory diagnostics.

The current model covers a single stretching mode. Three-dimensional
translation and rotation, thermostats, periodic ensembles, general force
fields, reactive dynamics and ab initio forces remain open. Harmonic vibrational
analysis in the chemistry lab continues to calculate displacements from a
stationary electronic-structure Hessian.

[Scientific validation](SCIENTIFIC_VALIDATION.md) ·
[CODATA 2022 constants](https://physics.nist.gov/cuu/Constants/)
