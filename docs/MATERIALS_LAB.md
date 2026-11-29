# Materials Lab

Quantum Materials currently computes nearest-neighbour tight-binding bands for
a chain, square lattice and two-sublattice honeycomb. The interface displays
real and reciprocal lattice vectors and band dispersion along selected symmetry
paths. DOS uses a finite reciprocal-space histogram in states per cell and spin.
The scientific suite checks reciprocal products, band invariants, DOS
normalization and mesh refinement. The model parameters are illustrative.
See the [model validation](QUANTUM_LAB_3_VALIDATION.md#e1--ideal-circuits-molecular-vqe-and-tight-binding-models).

## Continuation

Add explicit conventional and primitive cell representations for simple cubic,
body-centred cubic, face-centred cubic and hexagonal lattices, then validate their
reciprocal bases. Add bounded Brillouin-zone inspection, harmonic acoustic
phonons, and finite-chain defect and edge-state models with analytical or
independent diagonalization references. Import real-material band data only
with method, dataset revision and reuse terms. Periodic DFT remains a separate
optional local backend investigation.
