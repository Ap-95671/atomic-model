# Quantum physics experiments

The **Quantum Experiments** laboratory runs the following models in the
browser edition, local edition and bounded public interface. Each interactive
model lists units and assumptions and exports its parameters with data.
The existing position measurement, computing, field and time-dependent
Gaussian scattering routes are still available.

| Experiment | Model and use | Limits |
| --- | --- | --- |
| [Single and double slits](../frontend/src/science/experiments/diffraction.ts) | Uniform rectangular apertures in the paraxial Fraunhofer limit. With transverse screen coordinate x, width a, separation d and distance L, β = πax/(λL) and δ = 2πdx/(λL). The one-slit intensity is sinc²β. Intensity for two slits is sinc²β(1 + μ cos δ)/2 in units of the coherent central peak. A seeded inverse-CDF draw samples the piecewise-linear density over the displayed screen. | The displayed Fresnel number uses the half width of the entire aperture and the lab flags values above 0.1. The draw is conditional on the finite screen. The vertical dot placement is visual only. Classical rays are collimated normal to the aperture and fill its projected footprints. |
| [Stationary barriers](../frontend/src/science/experiments/scattering.ts) | In atomic units, analytically propagate each constant-potential segment using ψ″ = 2m(V−E)ψ. Match ψ and ψ′, rescale the transfer vector between layers, and independently derive T and R from asymptotic flux ratios. Plot transmission against incident energy and compare single barriers against the closed form. | Real, finite layers between free asymptotic regions. The 401-energy scan can miss narrow resonances. The time-dependent packet tool supports a separate single rectangular barrier with a fixed electron mass. |
| [Bell correlations](../frontend/src/science/experiments/spin.ts) | Use one of four Bell states or a separable reference. With n as an analyzer axis, Π± = (I ± n·σ)/2. Joint probabilities come from Tr[ρ(Πₐ⊗Πᵦ)]. The noise fraction η defines ρ = (1−η)ρ₀ + ηI/4. Seeded counts and standard errors accompany exact correlators and a classical shared-direction model. | Ideal state preparation and projectors. Local marginals remain independent of the remote settings. The interface visualizes real density matrices for these prepared states and orthographic projections of the reduced Bloch spheres. |
| [Harmonic oscillator](../frontend/src/science/experiments/oscillator.ts) | Analytical normalized Hermite functions with oscillator length ℓ = 1/√(mω), energies Eₙ = (n+1/2)ω and phases exp(−iEₙt). Compute ⟨x⟩ and ⟨p⟩ from the lowering-operator expectation. Compare the lowest ten energies to the finite-difference spectrum. | Coherent states use levels 0–32, with \|α\| ≤ 2. Numerical energies use walls at ±10ℓ. Phase is omitted below a density threshold. The displayed classical trajectory starts at its positive turning point with energy ⟨H⟩. |
| Stern–Gerlach sequence | One to three measurements of a spin-½ state. The branch probability multiplies (1 ± r·n)/2 at each analyzer, and the selected state updates to ±n. | The magnet gradient direction sets the spin axis. Path separation, marker size and the gradient regions are schematic. Full spin–motion interaction and beam recombination are outside this experiment. |

In the two-slit experiment, the visibility μ is the modeled real overlap of two
path-marker states. A physical interaction correlates the particle with the
marker. Tracing out a marker with distinguishable states eliminates the
cross term. Photon energy is hc/λ. For electrons the incident kinetic energy
sets the de Broglie wavelength using pc = √[K(K + 2mₑc²)].

[Finite-aperture diffraction](https://openstax.org/books/university-physics-volume-3/pages/4-3-double-slit-diffraction) ·
[CHSH reference](https://quantum.cloud.ibm.com/docs/en/tutorials/chsh-inequality) ·
[Hermite functions](https://dlmf.nist.gov/18.39) ·
[Stern–Gerlach measurement](https://ocw.mit.edu/courses/24-111-philosophy-of-quantum-mechanics-spring-2005/7308a5708c7aeb7d45b816e9d402e605_lecture_2_2_7_05.pdf#page=3) ·
[Physical constants](https://physics.nist.gov/cuu/Constants/)

See [numerical propagation](QUANTUM_DYNAMICS.md) for the worker solver and
[scientific validation](SCIENTIFIC_VALIDATION.md) for reproducible tolerances.
