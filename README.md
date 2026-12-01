# Quantum Atom Lab

Quantum Atom Lab is an interactive computational laboratory for atomic orbitals, electron configurations, molecular systems, spectroscopy and quantum dynamics. It grew from a Pygame Bohr-model demonstration into a browser workspace with additional local Python solvers. The original simulator is preserved. In the development checkout, install `requirements-legacy.txt` and run `python main.py` to launch it.

[Public application](https://quantum-atom-lab-ap95671.pages.dev/) · [Run locally](#run-locally) · [Scientific methods](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/SCIENTIFIC_METHODS.md) · [GitHub Project](https://github.com/users/Ap-95671/projects/4) · [Roadmap milestones](https://github.com/Ap-95671/atomic-model/milestones)

[![Development CI](https://github.com/Ap-95671/atomic-model/actions/workflows/validation.yml/badge.svg?branch=codex%2Fquantum-lab-4)](https://github.com/Ap-95671/atomic-model/actions/workflows/validation.yml?query=branch%3Acodex%2Fquantum-lab-4)
[![Python 3.14](https://img.shields.io/badge/Python-3.14-305a82)](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/pyproject.toml)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178c6)](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/frontend/package.json)

## Choose an edition

| Edition | What it includes | Source |
| --- | --- | --- |
| [Public browser app](https://quantum-atom-lab-ap95671.pages.dev/) | Atomic Explorer with individual orbitals, periodic trends, molecular visualizations, hydrogenic spectroscopy and selected quantum experiments. It runs entirely in the browser. | [Production branch](https://github.com/Ap-95671/atomic-model/tree/codex/cloudflare-pages-demo) · [Deployed commit](https://quantum-atom-lab-ap95671.pages.dev/build-info.json) |
| Development preview | Live Atom Mode for complete occupied configurations, the monochrome homepage and workspace, expanded rendering controls, and bounded spatial dynamics. The full local edition adds Python solvers and optional PySCF. | [Development branch](https://github.com/Ap-95671/atomic-model/tree/codex/quantum-lab-4) · [Integration draft #12](https://github.com/Ap-95671/atomic-model/pull/12) |

This README is the repository landing page. Clone the source branch for the edition you want to run. The commands below start the development preview.

![Public Quantum Atom Lab homepage](docs/screenshots/public-homepage.jpg)

*Current public browser edition.* The Live Atom screenshots below show the development preview.

![Live Atom Mode showing the occupied subshells and combined electron density of iron](docs/screenshots/preview-live-atom.jpg)

[Homepage](docs/screenshots/preview-homepage.jpg) · [Atomic Explorer](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/screenshots/atomic-explorer.webp) · [Immersive viewer](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/screenshots/immersive.webp) · [Molecular Lab](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/screenshots/molecular-lab.webp) · [Spectroscopy](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/screenshots/spectroscopy.webp) · [Quantum Dynamics](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/screenshots/quantum-dynamics.webp) · [Atomic Theory](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/screenshots/atomic-theory.webp)

## Development preview capabilities

| Workspace | Preview browser-native and recorded results | Additional local Python calculations |
| --- | --- | --- |
| Live Atom and Atomic Explorer | Explore all 118 neutral and 456 charged reference configurations, isolate occupied shells or orbitals, view combined density, sample probability clouds, inspect nodes and phase, and compare one-electron states | Shares the browser Live Atom engine. Local API also supports single-orbital scientific calculations and higher field-grid options |
| Periodic Explorer and Orbital Comparison | Plot seven source-backed properties, inspect missing values, export CSV, and compare two orbital views on a shared scale | Same core workflows |
| Molecular Lab and Computational Chemistry | Calculate H₂⁺ LCAO bonding, explore 10 qualitative MO diagrams, inspect source structures and four labeled recorded HF/STO-3G datasets | Optional PySCF for bounded HF/DFT, geometry, vibrations, selected correlated methods and electronic response. Also includes small-system molecular dynamics |
| Quantum Dynamics, Spectroscopy and Optics | Bounded 1D/2D spatial propagation, selected coherent one-electron states, hydrogenic E1 transitions, optical Bloch demonstrations and line spectra | Bounded cancellable 3D spatial propagation, additional eigenstate superpositions and local numerical field tools |
| Quantum Experiments and Computing | Seeded Born measurements, ideal circuits up to four qubits, and browser-supported demonstrations | Local tunneling and field tools, supported Lindblad qubit evolution and H₂ VQE. Some workflows need optional chemistry dependencies |
| Materials and Atomic Theory | Chain, square and honeycomb tight-binding models, eight historical comparisons, a classical Rutherford scattering illustration and a de Broglie ring | Models retain their documented scope |
| Research tools and SDK | Shareable views, device-local presets and model-specific CSV, JSON, image and supported video exports | Experimental Python SDK, bounded compute jobs and source-linked benchmarking tools |

Analytical one-electron models use Coulomb wavefunctions. Numerical tools report method and grid or basis limits. Many-electron orbital shapes use screened effective charges, and recorded molecular results retain their original geometry, method and basis. Historical demonstrations illustrate the assumptions of earlier theories.

## Live Atom Mode

**Launch Live Atom** opens the complete occupied reference configuration for the selected element. **Open Static Orbitals** opens the individual-orbital workspace. Display a shell, subshell or orbital, isolate core or valence contributions, or inspect the occupancy-weighted density with clipping and volumetric rendering. Adjust sample count, colors, scale and view controls, then enter fullscreen or immersive mode for a larger canvas.

Live sampling refreshes repeated position draws from a probability distribution. It does not represent an electron trajectory. The Bohr view displays explicitly historical schematic orbits. Supported one-electron superpositions evolve coherently, and selected photon and weak-field demonstrations expose their units and assumptions. The many-electron density is a sum of independent normalized orbitals with Slater screening. It omits self-consistent relaxation, correlation and relativistic corrections. [Live Atom methods and controls](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/LIVE_ATOM.md)

## Architecture

```mermaid
flowchart TD
    Browser["TypeScript/Vite workspace"] --> Viewer["Three.js/WebGL2 renderer and scientific plots"]
    Browser --> Workers["Browser workers and supported scientific models"]
    Workers --> Data["Bundled scientific reference and recorded datasets"]
    Workers --> Viewer
    Browser -->|Local edition with Python| API["Loopback Python HTTP API"]
    API --> Engine["NumPy/SciPy models and bounded numerical jobs"]
    Engine --> Chemistry["Optional PySCF and h5py"]
    Engine --> Data
    SDK["Experimental Python SDK"] --> Engine
    Pages["Cloudflare Pages static build"] --> Browser
    Docker["Bounded Docker/ASGI demo"] --> Browser
    Docker --> Core["Subset of core Python models"]
    Tests["Python tests, reference vectors and Playwright"] --> Workers
    Tests --> Engine
    Tests --> Viewer
```

The frontend uses TypeScript, Vite, Three.js, WebGL2 and Web Workers. The core Python package uses NumPy, SciPy and scikit-image. PySCF and h5py are optional. GitHub Actions exercise the local, standalone static and bounded Docker builds. [Architecture and API boundaries](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/ARCHITECTURE.md)

## Run locally

To reproduce the public edition, use the [production branch installation guide](https://github.com/Ap-95671/atomic-model/blob/codex/cloudflare-pages-demo/README.md#run-locally). The steps here start the Live Atom preview.

Install Git, Python 3.14 and Node.js 24. Run the following on macOS or Linux:

```bash
git clone --branch codex/quantum-lab-4 https://github.com/Ap-95671/atomic-model.git
cd atomic-model
python3.14 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm --prefix frontend ci
npm --prefix frontend run build
QAL_MODE=local .venv/bin/python run.py --port 8765
```

Open [the local application](http://127.0.0.1:8765/) and keep the terminal running. For advanced chemistry, install the optional dependencies before starting:

```bash
.venv/bin/python -m pip install -r requirements-computation.txt
```

On Windows PowerShell, create the environment with `py -3.14 -m venv .venv` and use `.\.venv\Scripts\python.exe` for Python commands. Set `$env:QAL_MODE = 'local'` on its own line before starting the server. Use WSL2 or a supported Linux environment for optional chemistry if a native dependency wheel is unavailable. This candidate’s test matrix did not exercise native Windows.

To verify the API-free browser edition without Python:

```bash
npm --prefix frontend ci
npm --prefix frontend run build:pages
npm --prefix frontend run preview:pages
```

Open [the Pages preview](http://127.0.0.1:8770/). The [hosted Docker mode](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/RAILWAY_DEPLOYMENT.md) serves a separate bounded demo and deliberately exposes a subset of Python methods.

| Problem | Check |
| --- | --- |
| Port already in use | Run with `--port 8766` and open that port explicitly. |
| Missing Python executable or imports | Recreate `.venv` with Python 3.14 and install `requirements.txt` using that environment’s Python. |
| Startup page shows older assets | Re-run `npm --prefix frontend run build` and reload the page. |
| Advanced computation unavailable | Open the loopback server in local mode and install the optional computation dependencies in its environment. |
| Canvas does not render | Enable hardware acceleration and verify WebGL2 support. Text configuration and supported numerical results remain accessible. |

[Desktop walkthrough](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/USER_GUIDE.md) · [Static execution and deployment](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/CLOUDFLARE_PAGES.md) · [Python SDK](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/PYTHON_SDK.md)

## Scientific validation and limits

The recorded development-preview baseline passed **144 Python tests**, **13,365 browser science checks**, **173 full-local Chrome workflows**, and **30 standalone Chrome workflows** with one local-only skip. Five focused Playwright WebKit workflows passed. Use the [verification record](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/SCIENTIFIC_VALIDATION.md) for commands and model-specific tolerances. The reference suites cover normalized one-electron densities and moments, configuration counts and selection rules, spin-aware molecular invariants, analytical wave packets and independent optical integration. The optical Bloch reference agrees with independent RK4 within `10⁻⁵` for the tested detuned trajectory. The hydrogenic Lyman α check agrees within 0.003 nm of the NIST vacuum components at the documented model resolution.

The recorded Apple M4 Live Atom profile measured median generation of 100,000 samples in 82.5 ms for iron and 182.6 ms for uranium. One million samples took about 0.79 s for either element. These browser wall-time measurements describe one configuration and device. [Benchmark method, frame intervals and memory](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/PERFORMANCE_BENCHMARKS.md)

Live Atom uses an approximate many-electron density, and its ionization mode reports energy relative to a threshold. Coherent state evolution is bounded to implemented one-electron systems. Spatial propagation uses finite grids and defined potentials. Local chemistry relies on finite basis sets, method-specific spin controls and explicit convergence/resource bounds. [Scientific limitations](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/LIMITATIONS.md) · [Data provenance](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/data/SOURCES.md)

## Roadmap, contributions and licensing

Follow [the project board](https://github.com/users/Ap-95671/projects/4), [milestones](https://github.com/Ap-95671/atomic-model/milestones) and [open issues](https://github.com/Ap-95671/atomic-model/issues). Current priorities are browser accessibility, sustained GPU performance, independent full-atom density references and portable experiment provenance. [Changelog](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/CHANGELOG.md) · [Release process](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/RELEASE_PROCESS.md)

See [Contributing](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/CONTRIBUTING.md) for setup and scientific evidence requirements, and [Security](SECURITY.md) for vulnerability reporting. No project-wide license has been approved. Dependencies and reference data retain their own terms. [Licensing inventory](https://github.com/Ap-95671/atomic-model/blob/codex/quantum-lab-4/docs/LICENSE_REVIEW.md)
