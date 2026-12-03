import { esc } from '../components/dom';

type Context=[title:string, model:string, reading:string, experiment:string];
const topics:Record<string,Context>={
  atomic:['Atomic probability density',
    'For a hydrogenic orbital, ψ=RₙₗYₗᵐ and |ψ|² gives position probability per volume.',
    'A cloud shows independent positions sampled from the prepared state. Colors can encode phase. The occupied configuration determines which orbitals contribute to the density.',
    'Compare 1s and 2p using a common spatial scale. Inspect how the 2p nodal plane appears in a density slice.'],
  'dynamics:spatial':['Numerical wave propagation',
    'The worker integrates iℏ∂ψ/∂t=Hψ with a split operator or a Crank–Nicolson step.',
    'Norm drift checks probability accounting. Energy drift applies to a closed, static problem. A time-step or spatial-grid comparison measures sensitivity to the chosen discretization.',
    'Run an initially stationary hard-wall box state. Enable grid refinement and compare energy accuracy while its density remains stationary.'],
  'experiments:diffraction':['Single- and double-slit diffraction',
    'The far-field intensity combines a finite-slit envelope with a two-slit interference term.',
    'The prediction is the intensity profile. The individual detection marks are seeded samples of that profile.',
    'Hold the geometry fixed and increase which-path distinguishability. Compare fringe contrast while the single-slit envelope remains visible.'],
  'experiments:stationary-tunneling':['Stationary barrier scattering',
    'Interface matching conserves probability current for real static layers with equal lead potentials.',
    'Read the transmission sweep for peaks. An isolated peak can depend strongly on incident energy even when layer geometry stays fixed.',
    'Insert a zero-potential layer between equal barriers. Vary its width and track how the resonance positions move.'],
  'experiments:entanglement':['Bell correlations',
    'Joint measurement probabilities come from the two-qubit state and the selected projectors.',
    'A Bell-CHSH violation concerns joint correlations. The local marginal probabilities are computed from the reduced states.',
    'Compare a singlet against a separable state with the same analyzer choices. Change one remote axis and inspect the local marginal.'],
  'molecular:geometry':['Geometry optimization',
    'Analytic gradients describe changes in the chosen finite-basis electronic energy with nuclear positions.',
    'The optimization plot contains accepted steps. Compare the final maximum gradient with the selected tolerance and check for imaginary modes in vibrational analysis.',
    'Optimize two nearby starting geometries with the same method and basis, then compare local minima and convergence.'],
  'molecular:md-box':['Periodic molecular dynamics',
    'Velocity Verlet updates a three-dimensional box with a shifted-force Lennard–Jones interaction.',
    'In NVE, decreasing the step should reduce the energy error. The Andersen bath exchanges energy and momentum with the box.',
    'Use the same seed and physical duration with half the time step and twice the step count. Compare energy drift and the retained trajectories.'],
  materials:['Ideal materials models',
    'Lattice periodicity defines direct and reciprocal vectors. Tight-binding energies follow from a chosen set of hoppings and onsite terms.',
    'A computed model gap depends on the selected approximations and parameters. CIF geometry carries coordinates and symmetry information.',
    'Compare a graphene sheet and hBN in Nanomaterials. Vary the hBN sublattice energy and examine the gap at K.'],
  nuclear:['Nuclides, ionization and hyperfine',
    'A serial decay chain has constant independent transition hazards in the selected isotope model.',
    'The smooth curves are expected populations. Seeded trials fluctuate around them. Ionization thresholds and isotope properties come from separate reference evaluations.',
    'Compare C-14 with Sr-90. Inspect how the short-lived Y-90 daughter affects the time dependence of activity.'],
  'learning:poisson':['Physics-informed neural solver',
    'Fitted output weights minimize residuals of −u″=A sin(πx). The boundary factors fix both endpoints.',
    'The training loss samples collocation points. The evaluation residual and comparison with the exact field test accuracy away from those points.',
    'Change the number of hidden features and the seed, then compare residuals and solution error at the same boundaries.'],
  'learning:inverse':['Inverse estimation',
    'The fit estimates positive amplitude and a bounded decay rate from a single exponential model.',
    'Patterns in residuals can reveal a poor model. A boundary-limited fit has no interior-rate error estimate.',
    'Compare seeded observations with and without noise at the same true rate. Then tighten the rate limits and examine what happens at a bound.'],
  research:['Research records',
    'A configuration ID hashes the canonical app route and recorded build identity. Expression sweeps reevaluate a bounded mathematical formula.',
    'A saved curve uses the stated numerical grid. Configuration records store URL parameters alongside your experiment notes.',
    'Capture a coarse and a fine solver setup, then add the error metric and its units to the discussion before exporting.'],
};

export function contextGuide(route:URLSearchParams){
  const lab=route.get('lab')??'home', key=lab+':'+(route.get('tool')??'');
  const topic=topics[key]??topics[lab];
  if(!topic)return '';
  const [title,model,reading,experiment]=topic;
  return `<section class="guided-experiments"><h3>Guide to ${esc(title)}</h3>
    <dl><dt>Model</dt><dd>${esc(model)}</dd><dt>How to read the results</dt><dd>${esc(reading)}</dd>
    <dt>Experiment to try</dt><dd>${esc(experiment)}</dd></dl>
    <p>Explanations are written for these laboratory models and run locally.</p></section>`;
}
