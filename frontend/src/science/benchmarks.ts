import { diffraction } from './experiments/diffraction';
import { oscillatorSpectrum } from './experiments/oscillator';
import { scattering } from './experiments/scattering';
import { axis, jointSpin, sequentialSpin, twoQubits } from './experiments/spin';
import { crystal } from './materials/crystal';
import { chainModes } from './materials/phonons';
import { simulateDiatomic } from './molecular/diatomic';
import { dirichletEnergies, dirichletGroundState } from './tdse/eigen';
import { decayFractions } from './nuclear/nuclides';
import { hydrogenHyperfine, hydrogenReferenceHz } from './nuclear/hyperfine';
import { nanomaterial } from './materials/nanomaterials';

interface Benchmark {
  name: string;
  units: string;
  expected: number;
  tolerance: number;
  method: string;
  inputs: string;
  basis: string;
  evaluate: () => number;
}

const grid = 256, dx = 8/(grid+1), box = new Float64Array(grid);
const benchmarkCases: Benchmark[] = [
  {
    name:'Single-slit first minimum', units:'relative intensity', expected:0, tolerance:1e-12,
    method:'Paraxial sinc² intensity',inputs:'λ = 550 nm, a = 25 μm, L = 1 m, x = 22 mm',
    basis:'Exact zero of the sampled sinc² model. Tolerance covers floating-point evaluation.',
    evaluate:()=>diffraction({particle:'photon',mode:'coherent',slits:1,wavelengthNm:550,kineticEv:100,
      widthUm:25,separationUm:100,distanceM:1,overlap:1}).intensity[1280],
  },
  {
    name:'Singlet CHSH limit',units:'dimensionless',expected:-2*Math.SQRT2,tolerance:1e-12,
    method:'Two-qubit Pauli projectors',inputs:'No depolarization. A = z, A′ = x, B and B′ = (z ± x)/√2',
    basis:'The exact singlet correlator is −a·b. Tolerance covers floating-point evaluation.',
    evaluate:()=>{
      const state = twoQubits('psi-minus',0);
      const az = axis(0,0), ax = axis(90,0), b = axis(45,0), b2 = axis(45,180);
      return jointSpin(state,az,b).correlation+jointSpin(state,az,b2).correlation+
        jointSpin(state,ax,b).correlation-jointSpin(state,ax,b2).correlation;
    },
  },
  {
    name:'Orthogonal spin analyzers',units:'probability',expected:.25,tolerance:1e-12,
    method:'Sequential projectors',inputs:'Initial +Z; Z, X, Z analyzer sequence; +++ branch',
    basis:'Product of conditional probabilities 1 × ½ × ½.',
    evaluate:()=>sequentialSpin(axis(0,0),[axis(0,0),axis(90,0),axis(0,0)])[0].p,
  },
  {
    name:'Single rectangular barrier',units:'flux ratio',expected:1/(1+Math.sinh(1.5)**2),tolerance:1e-12,
    method:'Interface matching',inputs:'m = 1, E = 0.5 Eₕ, V = 1 Eₕ, width = 1.5 a₀',
    basis:'Closed-form sub-barrier transmission at mid-height, evaluated independently of the interface solver.',
    evaluate:()=>scattering([{width:1.5,height:1}],1,.5,false).transmission,
  },
  {
    name:'Particle in a box ground energy',units:'Eₕ',expected:Math.PI**2/128,tolerance:1.1e-6,
    method:'Centered second difference, Sturm bisection',inputs:'m = 1, L = 8 a₀, 256 interior points',
    basis:'Continuous E₀ = π²/(2L²). The leading stencil error is E₀π²/[12(N+1)²] ≈ 9.60×10⁻⁷ Eₕ.',
    evaluate:()=>dirichletEnergies(box,dx,1,1)[0],
  },
  {
    name:'Dirichlet ground state normalization',units:'integrated probability',expected:1,tolerance:1e-12,
    method:'Inverse iteration, discrete quadrature',inputs:'m = 1, L = 8 a₀, 256 interior points',
    basis:'The discrete sum of squared amplitudes times Δx should equal one to roundoff.',
    evaluate:()=>dirichletGroundState(box,dx,dirichletEnergies(box,dx,1,1)[0]).state.reduce((sum,v)=>sum+v*v*dx,0),
  },
  {
    name:'Oscillator ground energy',units:'Eₕ',expected:.5,tolerance:2e-4,
    method:'Centered second difference, Sturm bisection',inputs:'ω = 1, walls at ±10 oscillator lengths, 256 interior points',
    basis:'Exact E₀ = ω/2. The leading stencil correction is Δu²/32 ≈ 1.89×10⁻⁴ Eₕ.',
    evaluate:()=>oscillatorSpectrum(1,256,1)[0],
  },
  {
    name:'Harmonic diatomic energy conservation',units:'eV',expected:0,tolerance:1.1e-5,
    method:'Velocity Verlet',inputs:'m₁ = 1 u, m₂ = 2 u, k = 30 eV Å⁻², 0.05 Å extension, T = 0 K, Δt = 0.05 fs, 1,000 steps',
    basis:'For initial zero velocity the leading bound on energy error is E₀(ωΔt)²/4 ≈ 1.02×10⁻⁵ eV.',
    evaluate:()=>simulateDiatomic({mass1:1,mass2:2,length:1,spring:30,displacement:.05,
      temperature:0,dt:.05,steps:1000,seed:42}).maxEnergyError,
  },
  {
    name:'Face-centered cubic coordination',units:'nearest neighbors',expected:12,tolerance:0,
    method:'Periodic neighbor-shell enumeration',inputs:'a = 4 Å, fcc conventional cube, one reference site',
    basis:'Four face-diagonal neighbors in each of the xy, yz and zx planes.',
    evaluate:()=>crystal('fcc',4,4,1,[1,1,1]).coordination,
  },
  {
    name:'Diatomic acoustic mode at Γ',units:'rad/fs',expected:0,tolerance:1e-12,
    method:'Mass-weighted harmonic dynamical matrix',inputs:'m₁ = 12 u, m₂ = 28 u, k = 8 eV Å⁻², a = 4 Å, q = 0',
    basis:'Rigid translation stretches no spring, so its restoring force and frequency vanish.',
    evaluate:()=>chainModes({kind:'di',massA:12,massB:28,spring:8,length:4},0).acoustic.omega,
  },
  {
    name:'Parent population after one half-life',units:'fraction',expected:.5,tolerance:1e-14,
    method:'Serial exponential decay',inputs:'λ = ln 2 per time unit, elapsed time = one time unit',
    basis:'An initial parent population halves in one half-life for a constant hazard.',
    evaluate:()=>decayFractions(1,Math.LN2)[0],
  },
  {
    name:'Hydrogen ground-state hyperfine interval',units:'Hz',expected:hydrogenReferenceHz,tolerance:.003*hydrogenReferenceHz,
    method:'Leading Fermi contact term',inputs:'Hydrogen-1, n = 1, zero external field',
    basis:'Hydrogen maser measurement. A 0.3% tolerance allows omitted radiative and proton-structure corrections.',
    evaluate:()=>hydrogenHyperfine(1).frequency,
  },
  {
    name:'Graphene K-point band touching',units:'eV',expected:0,tolerance:1e-12,
    method:'Nearest-neighbor honeycomb π model',inputs:'t = 2.7 eV, d = 1.42 Å, equal sublattices',
    basis:'The three nearest-neighbor phases at K sum to zero. Tolerance covers floating-point evaluation.',
    evaluate:()=>nanomaterial('graphene',1.42,2.7,0).conduction.at(-1)!,
  },
];

export function runBenchmarks() {
  return benchmarkCases.map(({evaluate,...benchmark}) => {
    try {
      const actual = evaluate();
      const error = Math.abs(actual-benchmark.expected);
      return {...benchmark,actual,error,relativeError:benchmark.expected===0?null:error/Math.abs(benchmark.expected),
        passed:Number.isFinite(actual)&&error<=benchmark.tolerance};
    } catch (reason) {
      return {...benchmark,passed:false,message:(reason as Error).message,actual:null,error:null,relativeError:null};
    }
  });
}
