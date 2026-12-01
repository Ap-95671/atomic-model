# Research workspace

Current workflows support device-local parameter presets, hash routes for
restoring supported selections, and CSV, JSON or PNG exports where the lab
provides them. Atomic Explorer additionally records camera, styling, sampling
seed and clip-plane settings in its route. The [experimental Python SDK](PYTHON_SDK.md)
provides reusable numerical interfaces and example scripts.

## Diatomic trajectory replay

The Diatomic dynamics tool exports a versioned trajectory with units,
solver settings, seed, retained frames and energy diagnostics. The same tool
imports supported versions and recomputes the trajectory from its validated
settings. See [Molecular Dynamics](MOLECULAR_DYNAMICS.md).

## Portable experiment continuation

Introduce a versioned, bounded experiment file with stable identifiers for the
experiment, canonical parameters, scientific model, software and dataset
versions, seed, units, assumptions, and validation or convergence status. A
file may include finite results subject to per-array and total size limits.
Validate payloads before restoring a lab or allocating results. Show an explicit
compatibility message if the file references an unavailable scientific method.

Build history, parameter sweeps and side-by-side comparisons on that schema.
Preserve per-result provenance in figure, numerical-array, LaTeX and citation
exports. Add Jupyter examples for supported SDK workflows and test them against
the installed package. The portable notebook format and versioned research
workspace remain pending.
