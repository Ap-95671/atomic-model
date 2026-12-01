# Quantum Atom Lab 4.0 continued laboratories

This increment extends the review branch with browser solvers and tools
that also work in the standalone Pages build. Optional electronic
structure and geometry calculations use the existing local PySCF worker.

| Laboratory | Delivered workflow | Scientific boundary |
| --- | --- | --- |
| Numerical wave propagation | Adjustable mass and 1D layers, six 1D stationary eigenfunctions, separable 2D Dirichlet states and independent time/grid convergence | 2D stationary spectra require additive separability. The local 3D solver is unchanged. |
| Atomic & Nuclear | 21 selected isotope or isomer records, serial α, β⁻ and isomeric transition examples, seeded statistics, binding energies, hydrogen hyperfine and seven successive ionization sequences | The models cover serial chains, positive ionization and the hydrogen contact term. |
| Molecule Builder | Coordinate and bond editing, undo/redo, saved variants, geometry comparison, XYZ, V2000 MOL/SDF, PDB and JSON exchange, three structural views | Bonds are explicit. XYZ stores positions, MOL preserves bond order and the PDB subset stores single connectivity. Calculated orbitals use the separate electronic-structure workflow. |
| Optional chemistry | Transfer or import bounded Cartesian XYZ into RHF/PBE/B3LYP optimization and harmonic vibrations | Two to five atoms, supported elements, charge between −2 and +2, closed-shell systems, and existing basis/resource limits. |
| Quantum Materials | P1 CIF import/export, triclinic cells, direct and reciprocal displays, graphene, hBN, ideal nanotubes and C₆₀ | CIF requires P1 and full occupancy. Nanotubes use a nearest-neighbor zone-folding model and C₆₀ provides idealized geometry. |
| Research Workspace | Local notebooks, Markdown and LaTeX, saved configurations, SHA-256 identifiers, expression sweeps and report/figure exports | Configurations capture the application route. Imported local geometry and full solver results use separate model-specific exports. |

## Reference data

- The isotope lab uses a selected transcription of evaluated quantities in
  Kondev et al., *The NUBASE2020 evaluation of nuclear physics properties*,
  Chinese Physics C 45 (2021) 030001. The AMDC nubase_4.mas20 source
  had SHA-256 1585a5eea86c5e17e90307c7e6e786d060049c4039e392a261ff6db977df9859.
  The app includes the cited quantities needed for the selected nuclides.
  [Publication](https://doi.org/10.1088/1674-1137/abddae) ·
  [AMDC table and attribution](https://amdc.impcas.ac.cn/masstables/Ame2020/filel.html)
- NIST ASD 5.12 provides the ground configuration labels, successive
  ionization thresholds and stated uncertainties for H, He, Li, C, O, Cr
  and Cu. The app retains the original semi-empirical and nonexperimental
  notation. NIST defines the configurations as the principal ground-state
  components. The two source CSV queries had SHA-256
  45c04a336fc3e4d31bd14c39351b1b2056086d056980bf8105e28e67b3ab8f2a
  and ceb3edd8392a1fb3f72a62e42e7dcc5db5581f1c55f6276494edbb213e7373b2.
  [NIST ASD](https://physics.nist.gov/PhysRefData/ASD/ionEnergy.html) ·
  [Reference conventions](https://physics.nist.gov/PhysRefData/ASD/Html/iehelp.html)
- The hydrogen hyperfine approximation is compared to the 1420.405751768
  MHz measurement from a hydrogen maser. The displayed offset includes the
  approximation's omitted radiative and proton-structure terms.
  [NBS/NIST primary measurement](https://tf.nist.gov/general/pdf/13.pdf)

## Verification

The [extension science suite](../scripts/test_qal_extensions.mjs) checks
1D discrete eigenpairs and orthogonality, the second-order continuum
energy convergence of a box, 2D degeneracy and separability, layered-packet
norm accounting, molecular format round trips, half-life and conservation
relationships, ionization sequences, triclinic reciprocal geometry,
nanotube gap classes, and notebook expression evaluation and hashing.
The deterministic decay samples use a five-standard-deviation binomial
acceptance interval, and the independent contact-term benchmark uses a
0.3% tolerance to allow omitted physical effects.

The [XYZ tests](../tests/test_custom_xyz.py) check bounded parsing and
compare imported coordinates, energies and gradients against the catalog
for the same H₂ geometry. The [browser tests](../frontend/tests/qal-extensions.spec.ts)
exercise lab navigation, downloads, refresh and the builder-to-optimizer
transfer. See [quantum dynamics](QUANTUM_DYNAMICS.md),
[materials](MATERIALS_LAB.md) and [research records](RESEARCH_WORKSPACE.md)
for method limits and workflow details.
