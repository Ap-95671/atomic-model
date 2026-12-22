import { parseLayers, validateLayers } from '../experiments/scattering';
import { parsePotential } from './expression';

export type Potential = 'free' | 'harmonic' | 'barrier' | 'double-well' | 'double-slit' | 'finite-well' | 'soft-coulomb' | 'custom' | 'layers';
export interface Config {
  dimension: 1 | 2;
  method: 'fft' | 'cn';
  boundary: 'periodic' | 'hard-wall' | 'absorbing';
  initial: 'gaussian' | 'box';
  potential: Potential;
  expression?: string;
  layers?: string;
  mass?: number;
  stationary2d?: boolean;
  grid: number;
  length: number;
  duration: number;
  dt: number;
  center: number;
  centerY: number;
  momentum: number;
  momentumY: number;
  sigma: number;
  omega: number;
  height: number;
  width: number;
  gap: number;
  field: number;
  frequency: number;
}
export interface Diagnostics {
  time: number;
  norm: number;
  energy: number | null;
  position: number[];
  momentum: number[];
  edge: number;
  highMomentum: number | null;
  left: number;
  interaction: number;
  right: number;
}
export interface Frame extends Diagnostics {
  real: Float32Array;
  imag: Float32Array;
  current: Float32Array;
}
export interface Setup {
  config: Config;
  x: number[];
  dx: number;
  dt: number;
  steps: number;
}
export interface Result {
  setup: Setup;
  maxNormError: number;
  maxEnergyChange: number | null;
  warnings: string[];
  potential: Float64Array;
  eigen?: {energies: number[]; state: Float64Array; residual: number; states: {state:Float64Array;residual:number}[]};
  eigen2d?: {dx:number; states:{energy:number;indices:number[];residual:number;state:Float32Array}[]};
}

export function checkConfig(c: Config) {
  if (![1, 2].includes(c.dimension) || !['fft', 'cn'].includes(c.method) ||
      !['periodic', 'hard-wall', 'absorbing'].includes(c.boundary) ||
      !['gaussian', 'box'].includes(c.initial) ||
      !['free', 'harmonic', 'barrier', 'double-well', 'double-slit', 'finite-well', 'soft-coulomb', 'custom', 'layers'].includes(c.potential)) {
    throw new Error('Choose a supported dimension, method, boundary, initial state and potential.');
  }
  if ((c.method === 'cn' && (c.dimension !== 1 || c.boundary !== 'hard-wall')) ||
      (c.method === 'fft' && c.boundary === 'hard-wall')) {
    throw new Error('Crank–Nicolson uses 1D hard walls. FFT supports periodic edges and an optional absorbing layer.');
  }
  if ((c.initial === 'box' && c.boundary !== 'hard-wall') || (c.potential === 'double-slit' && c.dimension !== 2)) {
    throw new Error('The box eigenstate needs 1D hard walls. Double slits need two dimensions.');
  }
  if (!(c.dimension === 1 ? [128, 256, 512, 1024] : [64, 128]).includes(c.grid)) {
    throw new Error('Use a supported resolution for the selected dimension.');
  }
  const ranges = {
    length: [8, 160], duration: [.05, 80], dt: [.001, .2], center: [-80, 80], centerY: [-80, 80],
    momentum: [-12, 12], momentumY: [-12, 12], sigma: [.2, 12], omega: [.05, 2],
    height: [0, 30], width: [.1, 12], gap: [.2, 40], field: [-2, 2], frequency: [0, 10],
  } as const;
  for (const [key, [low, high]] of Object.entries(ranges)) {
    const value = c[key as keyof typeof ranges];
    if (!Number.isFinite(value) || value < low || value > high) throw new Error(`${key} must be within ${low}–${high}.`);
  }
  if (!Number.isFinite(c.mass ?? 1) || (c.mass ?? 1) < .1 || (c.mass ?? 1) > 10) {
    throw new Error('Mass must be between 0.1 and 10 electron masses.');
  }
  const steps = Math.ceil(c.duration / c.dt);
  const dx = c.length / (c.boundary === 'hard-wall' ? c.grid + 1 : c.grid);
  if (steps > (c.dimension === 1 ? 4000 : 800)) throw new Error('Step budget exceeded. Increase the time step or shorten the run.');
  if (c.initial === 'gaussian') {
    const maxCenter = c.dimension === 1 ? Math.abs(c.center) : Math.max(Math.abs(c.center), Math.abs(c.centerY));
    const maxMomentum = c.dimension === 1 ? Math.abs(c.momentum) : Math.max(Math.abs(c.momentum), Math.abs(c.momentumY));
    if (maxCenter + 2 * c.sigma >= c.length / 2 || 3 * dx > c.sigma ||
        (maxMomentum + 1.5 / c.sigma) * dx >= .8 * Math.PI) {
      throw new Error('The packet is too close to an edge or under-resolved. Adjust the domain, momentum or resolution.');
    }
  }
  if (['barrier', 'double-slit', 'finite-well'].includes(c.potential) && c.width < 2 * dx) {
    throw new Error('The barrier needs at least two grid cells. Increase the width or resolution.');
  }
  if (c.potential === 'double-slit' && (c.width > c.gap - dx || c.gap + c.width >= c.length || c.width < 2 * dx)) {
    throw new Error('Resolve two separate slit openings inside the domain. Adjust gap, width or resolution.');
  }
  if (c.potential==='layers') {
    const layers = parseLayers(c.layers??'');
    validateLayers(layers);
    if (c.dimension!==1 || layers.some(layer=>layer.width<2*dx) ||
        layers.reduce((total,layer)=>total+layer.width,0)>.7*c.length) {
      throw new Error('Layered scattering needs 1D, at least two grid cells per layer and free space on both sides.');
    }
  }
  const offset = c.boundary === 'hard-wall' ? 1 : .5;
  return {config: c, dx, steps, dt: c.duration / steps, x: Array.from({length:c.grid}, (_, i) => (i + offset) * dx - c.length / 2)};
}

const insideWall = (x: number, width: number) => Math.abs(x) < width / 2;

export function staticPotential(c: Config, x: number, y: number) {
  switch (c.potential) {
    case 'harmonic': return .5 * (c.mass ?? 1) * c.omega ** 2 * (x * x + y * y);
    case 'finite-well': return insideWall(x,c.width) ? -c.height : 0;
    case 'soft-coulomb': return -c.height / Math.sqrt(x * x + y * y + c.width * c.width);
    case 'barrier': return insideWall(x,c.width) ? c.height : 0;
    case 'double-slit': return insideWall(x,c.width) && Math.abs(Math.abs(y) - c.gap / 2) >= c.width / 2 ? c.height : 0;
    case 'double-well': return -c.height * (Math.exp(-((x - c.gap / 2) ** 2 + y * y) / (2 * c.width ** 2)) +
      Math.exp(-((x + c.gap / 2) ** 2 + y * y) / (2 * c.width ** 2)));
    default: return 0;
  }
}

function layerProfile(config: Config) {
  const layers = parseLayers(config.layers??'');
  const span = layers.reduce((total,layer)=>total+layer.width,0);
  let right = -span/2;
  const pieces = layers.map(layer=>({right:right+=layer.width,height:layer.height}));
  return {left:-span/2, right, pieces};
}

/** Columns in a slit or a zero-height layer still belong to the interaction region. */
export function interactionRegions({config, x}: Setup) {
  const profile = config.potential === 'layers' ? layerProfile(config) : null;
  const wall = ['barrier','double-slit','finite-well'].includes(config.potential);
  return x.map(xx => {
    if (profile) return xx < profile.left ? -1 : xx >= profile.right ? 1 : 0;
    if (wall) return insideWall(xx,config.width) ? 0 : Math.sign(xx);
    return xx < -config.width/2 ? -1 : xx > config.width/2 ? 1 : 0;
  });
}

export function samplePotential(setup: Setup) {
  const {config, x} = setup;
  const n = x.length, rows = config.dimension === 2 ? n : 1;
  const profile = config.potential === 'layers' ? layerProfile(config) : null;
  const evaluate = config.potential === 'custom' ? parsePotential(config.expression ?? '') :
    profile ? (xx: number) => xx < profile.left ? 0 : profile.pieces.find(piece=>xx<piece.right)?.height??0 :
    (xx: number, yy: number) => staticPotential(config,xx,yy);
  return Float64Array.from({length:n*rows},(_,i) => {
    const xx = x[i % n], yy = rows === 1 ? 0 : x[Math.floor(i / n)];
    const value = evaluate(xx,yy);
    if (!Number.isFinite(value) || (config.potential==='custom' && Math.abs(value)>1000)) {
      throw new Error(`Potential must be finite and custom values must stay within ±1000 Eₕ on the grid (x=${xx.toPrecision(4)}, y=${yy.toPrecision(4)} a₀).`);
    }
    return value;
  });
}
