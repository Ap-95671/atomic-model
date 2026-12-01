# Project, dependency and data license review

GitHub did not identify a project license for the external Atoms repository
reviewed for Quantum Atom Lab 4.0 visual inspiration. The rendering increment
uses original code, the project's existing Coulomb implementation and the
existing Three.js dependency. Scientific papers and CODATA values are cited
in the methods. [Reference repository](https://github.com/kavan010/Atoms)

No project LICENSE existed at the checked starting point. **No license has
been selected or added. Owner approval is required before a licensing decision.**
The SDK metadata intentionally omits a license expression. Local wheels are
validation artifacts; nothing has been published to PyPI or tagged as a stable
open-source release. This inventory is not a substitute for owner/legal review.

Installed package metadata inspected during this milestone:

| Dependency / installed version | Declared license information |
| --- | --- |
| NumPy 2.5.4 | BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0 |
| SciPy 1.18.1 | BSD-style project license plus bundled component notices |
| scikit-image 0.26.0 | BSD-3-Clause project, per-file/component notices |
| PySCF 2.14.0 (optional) | Apache-2.0 |
| h5py 3.16.0 (optional) | BSD-3-Clause; bundled/native HDF5 notices also matter |
| Pygame 2.6.1 (legacy optional) | LGPL metadata; review exact bundled notice |
| Three.js 0.181.2 | MIT |
| Vite 7.3.7 | MIT |
| TypeScript 5.9.3 | Apache-2.0 |
| Playwright 1.64.1 (development) | Apache-2.0 |
| axe-core/playwright 4.14.0 (development) | MPL-2.0 |
| KaTeX (optional browser notebook chunk) | MIT |
| @webgpu/types (development declarations) | BSD-3-Clause |
| setuptools 84.2.1 (build) | MIT |

Dependencies are installed as distributions, not vendored source. Preserve their
own notices in any redistribution; the production frontend bundles dependencies,
so a future distributable release needs a full transitive notice inventory
(including native BLAS/LAPACK/HDF5 artifacts), not only this top-level table.
No dependency license grants the owner a project-wide license automatically.

Reference data provenance remains in `data/SOURCES.md`. Packaged snapshots are
byte-identical copies; no license is invented for third-party data. NIST/PubChem
pages retain their own provenance/terms; source structures and calculated vs
experimental values remain distinguished. The QM9 polarizability subset
uses the explicitly CC0 primary release and excludes molecules flagged by
its CC0 consistency list. The retained values are calculated references.
[QM9 license metadata](https://api.figshare.com/v2/articles/1057646)

Pending owner decision: approve a project license, then add its exact text,
metadata and applicable notices before public distribution. No option has been
silently chosen and no approval is implied by the implementation task.

- **MIT** offers permissive reuse and requires retention of the copyright and
  permission notices in copies or substantial portions. [MIT text](https://opensource.org/license/mit)
- **Apache-2.0** also permits broad reuse and explicitly grants contributor
  patent rights under its terms. Redistribution carries license, attribution
  and applicable notice obligations. [Apache-2.0 text](https://www.apache.org/licenses/LICENSE-2.0)

Any project license applies to material the owner has rights to license.
Bundled dependencies, research papers and reference data retain their own terms.
