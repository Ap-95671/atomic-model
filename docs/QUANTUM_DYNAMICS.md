# Quantum Dynamics

## Available solvers

The two-state and multistate hard-wall wells propagate finite expansions of
analytical stationary states. The local multistate workflow supports up to eight
complex coefficients. The local atomic dynamics workflow evolves hydrogenic
states through `n = 2` and renders their coherent probability density and phase.
Both methods advance each coefficient by `exp(−i Eₙ t/ℏ)` and report their
normalization. See the [methods](SCIENTIFIC_METHODS.md).

The local scattering laboratory uses one-dimensional FFT split-operator
propagation of a Gaussian packet on a finite periodic domain. Its left and
right regional probabilities can mix incident and outgoing contributions
before the packets separate. Grid, time step and boundary diagnostics accompany
the result. The browser-only edition supports the two-state well independently.

## Numerical propagation

**Numerical wave propagation** uses a browser worker with 1D periodic or
absorbing Strang FFT and 1D Dirichlet Crank–Nicolson. The latter uses a centered
finite-difference Hamiltonian and a tridiagonal Cayley solve. The 2D worker
applies the FFT along x and y for free propagation, a harmonic oscillator, a
rectangular wall, coupled Gaussian wells or a finite wall with double slits.
Optional linear driving evaluates `F cos(ωt)x` at the propagation midpoint.

The grid uses atomic units. Length is in `a₀`, momentum in `ℏ/a₀`, energy in
`Eₕ`, and time in `ℏ/Eₕ`. The FFT grid samples cell centers with periodic
boundaries. A quartic complex edge potential can remove norm before wraparound.
The hard-wall grid has zero-valued ghost endpoints. The initial wavefunction
is normalized on the grid. After propagation begins the solver reports norm
loss directly. Runs fail if a closed norm or absorber monotonicity check
exceeds `10⁻⁷` at a retained frame. Reported energy drift applies to static,
closed runs. Mean position and momentum are conditional on surviving norm.
The FFT momentum integrates the momentum distribution. Hard-wall momentum
uses the centered derivative. The displayed current is the x component and
uses a centered finite difference even in the FFT runs.
The particle mass is adjustable in electron masses. The kinetic energy,
current and absorbing-run diagnostics use that same mass. Layered 1D
potentials share their width and height parser with Stationary tunneling. The
layers are sampled in the propagation grid and can be refined.

The maximum browser grid is 1,024 points in 1D or 128² in 2D. The step caps are
4,000 and 800 respectively. A 12-second worker deadline and a maximum of 41
typed snapshots bound runtime and output. Each new retained frame updates
progress. The initial state is available while propagation runs. Playback uses
recorded frames, with play, pause, step and reset. The initial form and setup
restore through the normal research preset and shareable route path.

**3D numerical propagation** submits a local Python job using SciPy FFTs, the
same midpoint splitting and a 24³ or 32³ grid. It accepts a Gaussian packet,
free, harmonic or wall potentials, time-dependent linear driving, and periodic
or absorbing boundaries. At most 500 steps, 17 central complex slices and one
final density cube are returned. The job deadline is at most 12 seconds.
The final cube supports axial slices and an optional WebGL2 relative-density
ray-marched view. The Python SDK exposes `spatial_propagation_3d`.

Regional probabilities sum to the surviving norm. They use the same sampled
x interval as the potential. Rectangular walls, slit walls and finite wells
exclude both endpoints. Layers include the left endpoint and exclude the
right. The interaction region includes slit openings and zero-height layers.
Other models retain a closed interval centered at zero with the specified
width. Two grids can therefore sample different effective widths.

Regional left and right probabilities include any incident state and can be
interpreted as scattering coefficients only after separation, away from
wraparound or absorption. Energy drift measures the stated discretization,
while independent phase and grid refinement tests guard physical error. See
[scientific validation](SCIENTIFIC_VALIDATION.md) and [the spectral method](https://doi.org/10.1016/0021-9991(82)90091-2).

## Custom potentials and numerical comparison

The 1D/2D worker also supports finite square wells, softened Coulomb wells
and custom static potentials. The Coulomb model uses
V = −A/√(x² + y² + s²) with softness s > 0. In the formula editor x and y
are in a₀, y = 0 in 1D, and the result is in Eₕ. For example,
`0.125*(x^2+y^2)` gives a harmonic potential with ω = 0.5 in atomic
units. The editor accepts explicit arithmetic, parentheses and the documented
math functions. The tokenizer limits expressions to 256 characters and
128 tokens. Grid sampling rejects nonfinite values and custom
magnitudes exceeding 1,000 Eₕ. Configured driving remains separate.

For static 1D Dirichlet runs, Sturm counts and bisection find the lowest
six eigenvalues of the tridiagonal Hamiltonian. Pivoted shifted inverse
iteration with reorthogonalization recovers their eigenvectors. The selector
displays each normalized eigenfunction and reports ‖Hψ−Eψ‖₂. Static 2D
potentials that are additively separable on the Dirichlet grid use tensor
products of independent 1D states. That stationary boundary condition is
independent of the FFT propagation boundary. Nonseparable and driven
systems have no 2D stationary result here.

Optional time-step convergence runs a second worker with half the requested
step on the **same** grid. Both runs obey the original per-run step and
deadline limits. The second pass retains only its final frame for comparison.
The diagnostic compares the final complex states after aligning their global
phases, and separately integrates the absolute difference of their densities.
With absorbing boundaries these metrics include the effects of differing
survival probabilities. They measure time-discretization sensitivity on
the chosen grid.

Grid refinement keeps the effective time step fixed and compares neighboring
resolutions, up to the browser grid limit. It interpolates the finer complex
state with cubic weights and extends samples with periodic wrapping or odd
reflection through a Dirichlet wall. The comparison aligns global phase and
reports the integrated wavefunction and density differences, norm difference
and energy difference for static closed runs. A sharp barrier or unresolved
feature can reduce the observed order of convergence. These are two-run
sensitivity measures.
