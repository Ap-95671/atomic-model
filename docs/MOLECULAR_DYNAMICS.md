# Molecular Dynamics

Classical nuclear molecular dynamics remains unimplemented. Existing geometry
optimization finds a stationary structure for a bounded chemistry problem, and
normal-mode playback illustrates displacements from a harmonic Hessian. The
electronic Quantum Dynamics laboratory evolves wavefunctions.

## Implementation sequence

1. Define a conservative force interface, masses, coordinates, velocities, and
   explicit energy and time units. Start with the analytical harmonic diatomic
   as a force, period and integrator reference.
2. Implement velocity Verlet with initial velocities drawn from a seeded
   Maxwell distribution. Store the seed, potential parameters, time step and
   persisted trajectory stride. Bound particle count, steps and stored frames.
3. Verify force derivatives against finite differences and NVE energy drift
   under step refinement. Track kinetic and potential energy, temperature with
   the actual degrees of freedom, bond and angle statistics, and trajectories.
4. Add a tested thermostat and identify the NVT ensemble and thermostat limits.
   Add trajectory export and mean-square displacement for suitable systems.
5. Evaluate bounded ab initio forces after the classical workflow passes its
   validation. Record electronic convergence at each retained step.
