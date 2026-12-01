# Workspace and Live Atom development preview

Review the candidate in [integration PR #12](https://github.com/Ap-95671/atomic-model/pull/12). The proposed release identifier is `v3.5.0-alpha.1`, following the recorded 3.4 development increment. This preview represents development work. The Python SDK and installed package version remain experimental.

## Scientific and workspace changes

- Explore 118 neutral and 456 charged reference configurations, isolate occupied shells and orbitals, or visualize their combined density. Keep the element and isotope when moving between the homepage, Live Atom and the individual-orbital explorer.
- Switch between seeded probability samples, historical Bohr demonstrations, selected coherent one-electron states, photon interactions and weak-field examples. Compare configurations on a physical scale and export model-linked radial and occupancy results.
- Use the redesigned neutral workspace with collapsible analysis and display controls, fullscreen and immersive modes, clipped density volumes, and adjustable particle and camera settings.
- Open the Live Atom homepage or launch a scientific laboratory. The homepage identifies which work requires local Python and links to the methods, data, licensing status and roadmap.
- The candidate also includes the earlier development increments for bounded browser 1D/2D and local 3D propagation, optical Bloch relaxation and dephasing, and historical Rutherford and de Broglie demonstrations. [Changelog](../CHANGELOG.md)

## Evidence

The complete Live Atom profile on Apple M4 measured median generation of 100,000 samples in 82.5 ms for iron and 182.6 ms for uranium, and approximately 0.79 s at one million. Median rotation frame intervals were 16.7 ms and 33.4 ms at those sample counts. These are browser measurements with the stated device and profile settings. [Methods and measurements](PERFORMANCE_BENCHMARKS.md)

Verification passed 144 Python tests, 13,365 browser scientific checks, 173 local Chrome workflows, 30 standalone Chrome workflows and five focused Playwright WebKit workflows. One Python-only test was skipped in the standalone build. The verification record identifies the Chrome and WebKit workflows, browser availability limits and the separate hosted CI evidence. [Scientific verification](SCIENTIFIC_VALIDATION.md) · [Screenshots](screenshots/README.md)

## Installation and limits

Use Python 3.14 and Node.js 24 with the [local installation commands](../README.md#run-locally). The API-free Pages build uses `npm --prefix frontend run build:pages`. Fresh advanced chemistry requires the local Python edition and optional dependencies.

Full-atom density uses screened independent orbital sums. Sampled points represent repeated positions drawn from the density. Coherent dynamics and photon models use bounded one-electron bases. Ionization is a threshold check, and finite grid resolution constrains volume and spatial wavefunction results. [Scientific limitations](LIMITATIONS.md)

The live site reports its own [production SHA](https://quantum-atom-lab-ap95671.pages.dev/build-info.json). Release and production integration require review of the candidate and the documented [release procedure](RELEASE_PROCESS.md).
