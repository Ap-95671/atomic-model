# Quantum Atom Lab 4 development report

## 3.1 baseline and startup

**Implemented and validated.** Verified the integration commit and PR stack in
the [roadmap](QUANTUM_LAB_4_ROADMAP.md). The original Pygame files match the
initial commit. Both frontend builds pass with no oversized-chunk advisory.
Atomic Explorer starts at the occupied hydrogen 1s state and identifies the
analytical Coulomb and illustrative effective-charge classifications explicitly.

The frontend defers the shared Three.js viewer until a route needs it. A
navigation revision prevents a finished download from creating a hidden atomic
viewer or submitting obsolete atomic calculations. A Playwright regression
holds the real download open while switching routes, then verifies zero atomic
requests until the workspace is revisited and one viewer on return. Shared
renderer disposal still runs on document teardown. Pages retained in the back
and forward cache keep their resources so the browser can restore them.

Baseline rerun at `d8d1a64` on 29 November 2026: 139 Python tests, 5,356 browser
reference-vector checks, 2,457 configuration/property checks, four frontend
lifecycle checks, 155 full-local Chrome workflows, and 16 static Chrome
workflows each against both the local artifact and deployed HTTPS build. The
startup change passed the added regression, 16 static workflows, both
TypeScript builds, and the existing browser science and lifecycle scripts.
See the [performance measurements](PERFORMANCE_BENCHMARKS.md).

## Subsequent milestones

See the [phase acceptance gates](QUANTUM_LAB_4_ROADMAP.md#phases-and-acceptance-gates)
for later work. This development report tracks implemented capabilities. The
public deployment continues to report its own source revision at
[build-info.json](https://quantum-atom-lab-ap95671.pages.dev/build-info.json).
