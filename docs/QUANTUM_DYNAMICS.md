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

## Spatial propagation continuation

The next solver milestone introduces a shared result schema for density,
amplitude, phase, position and momentum means, energy, current and norm. Start
with 1D split operator and Crank–Nicolson on the same reference cases. Confirm
stationary phase and energy, then resolve grid and time convergence for free
packets, barriers, wells and a harmonic oscillator. Extend the independent FFT
kinetic operator to 2D and bounded 3D only after verifying boundary conditions
and resource limits. Add explicit progress and cancellation before exposing
larger or time-dependent potentials in the local interface.
