# Materials Lab

**Tight-binding bands** computes nearest-neighbor models for a chain, square
lattice and two-sublattice honeycomb, with reciprocal vectors, selected
symmetry paths, and a finite reciprocal-space DOS histogram. The model
parameters are illustrative. [Tight-binding validation](QUANTUM_LAB_3_VALIDATION.md#e1--ideal-circuits-molecular-vqe-and-tight-binding-models)

**Crystal structures** creates simple cubic, body-centered cubic,
face-centered cubic, hexagonal close-packed, diamond and rock-salt cells.
The supercell repeats each basis vector up to four times. The rotatable
orthographic view includes the reference cell and cuts the selected Miller
plane against its faces. Reciprocal vectors satisfy aᵢ·bⱼ = 2πδᵢⱼ,
with dₕₖₗ = 2π/‖hb₁ + kb₂ + lb₃‖. Coordination is a distance shell
in the infinite lattice. In HCP, changing c/a can split equivalent
neighbors. Packing uses equal hard spheres of radius half the shortest
distance. Rock-salt packing uses this same idealized convention.
The reciprocal view plots indices from −2 to 2 and shows the selected Miller
vector. The CIF importer accepts one explicit P1 block with fractional,
fully occupied sites and up to 128 basis sites in 32 KiB. A triclinic cell
uses its three lengths and angles. The importer validates atom symbols,
periodic overlaps, allowed symmetry, and resource limits before calculating
distances. The exporter writes either the imported unit cell or all
generated supercell sites in P1. Supercells larger than the import limit can
be opened in an external CIF reader.
[IUCr CIF specification](https://www.iucr.org/what-we-do/digital-standards/cif/specification)

**Chain phonons** computes longitudinal modes of infinite monoatomic and
diatomic nearest-neighbor harmonic chains. For the monoatomic chain,
ω(q) = 2√(K/m)|sin(qa/2)|. The diatomic dynamical matrix has diagonal
entries 2K/m₁ and 2K/m₂ and off-diagonal entries
−2K cos(qa/2)/√(m₁m₂) in a convention that includes the physical basis
positions. Its eigenvalues are squared frequencies. The display animates
the physical eigenvector components with their Bloch phases, using a
schematic common magnification. Temperature controls the mode occupation
1/[exp(ℏω/kᵦT)−1], excluding the rigid translation at zero frequency.
The model omits anharmonic effects and thermal expansion.

**Nanomaterials** shows finite ideal graphene and hBN patch geometry and
nearest-neighbor π bands. The hBN gap is set by the selected sublattice
energy difference. The nanotube tool rolls a honeycomb along
**C** = n**a₁** + m**a₂**, enumerates the axial cell, and samples the nearest
positive and negative zone-folded subbands. The ideal gap class follows
(n−m) modulo 3. Curvature, relaxation and many-body effects are omitted.
C₆₀ uses a regular truncated icosahedron with 60 vertices and 90 edges,
with geometry-only output. [Nanotube reference](https://doi.org/10.1103/PhysRevLett.68.1579)
[C₆₀ reference](https://doi.org/10.1038/318162a0)

Non-P1 expansion, defects, material-specific gap predictions and ab initio
periodic bands remain open. [Scientific validation](SCIENTIFIC_VALIDATION.md)
