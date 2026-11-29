# AI for Science

The current tool is an exact-condition lookup in a measured HF/MP2/CCSD
benchmark. It returns evidence matching the supplied system, geometry, basis,
spin, accuracy and runtime assumptions, or abstains. See its
[method and benchmark record](ADAPTIVE_ENGINE.md).

## Continuation

Start the physics-informed neural network workflow on 1D hard-wall and harmonic
bound states. Record seeds, normalization, loss, boundary and physics residuals,
energy errors and reference solution errors on independent grids. Validate
small variational neural states with exact diagonalization before exposing
variational Monte Carlo results. Evaluate chemistry predictors only on an
appropriately licensed dataset with disjoint structure splits, documented
features, held-out baselines and errors.

An optional scientific assistant should consume versioned experiment inputs,
computed outputs and method documentation. Its explanations remain distinct
from scientific results. A paid provider is optional for future explanations.
No trained science predictor or assistant is included in the current branch.
