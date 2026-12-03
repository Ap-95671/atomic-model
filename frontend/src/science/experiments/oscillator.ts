import { dirichletEnergies } from '../tdse/eigen';

export interface OscillatorConfig {
  mass: number;
  omega: number;
  state: 'eigen' | 'pair' | 'coherent';
  level: number;
  weight: number;
  phase: number;
  alpha: number;
}

export function oscillator(config: OscillatorConfig) {
  const {mass, omega, state, level, weight, phase, alpha} = config;
  if (!['eigen', 'pair', 'coherent'].includes(state) || !Number.isInteger(level) || level < 0 || level > 8 ||
      [mass, omega, weight, phase, alpha].some(value => !Number.isFinite(value)) ||
      mass < .1 || mass > 10 || omega < .05 || omega > 4 || weight < 0 || weight > 1 ||
      Math.abs(phase) > 360 || alpha < 0 || alpha > 2) throw new Error('Oscillator parameters are outside the supported ranges.');
  const phaseRad = phase * Math.PI / 180;
  const length = 1 / Math.sqrt(mass * omega);
  const coefficient = Array.from({length: state === 'coherent' ? 33 : level + 2}, () => ({re: 0, im: 0}));
  if (state === 'coherent') {
    let magnitude = Math.exp(-(alpha ** 2) / 2);
    for (let n = 0; n < coefficient.length; n++) {
      if (n > 0) magnitude *= alpha / Math.sqrt(n);
      coefficient[n] = {re: magnitude * Math.cos(n * phaseRad), im: magnitude * Math.sin(n * phaseRad)};
    }
  } else {
    coefficient[level].re = state === 'pair' ? Math.sqrt(1 - weight) : 1;
    if (state === 'pair') coefficient[level + 1] = {re: Math.sqrt(weight) * Math.cos(phaseRad), im: Math.sqrt(weight) * Math.sin(phaseRad)};
  }
  const norm = coefficient.reduce((sum, c) => sum + c.re ** 2 + c.im ** 2, 0);
  const energy = coefficient.reduce((sum, c, n) => sum + (c.re ** 2 + c.im ** 2) * omega * (n + .5), 0) / norm;
  let aRe = 0, aIm = 0;
  for (let n = 1; n < coefficient.length; n++) {
    const previous = coefficient[n - 1], current = coefficient[n];
    aRe += Math.sqrt(n) * (previous.re * current.re + previous.im * current.im) / norm;
    aIm += Math.sqrt(n) * (previous.re * current.im - previous.im * current.re) / norm;
  }
  const x = Array.from({length: 401}, (_, i) => (i / 20 - 10) * length);
  const basis = x.map(position => {
    const u = position / length;
    const values = [Math.exp(-(u ** 2) / 2) / (Math.PI ** .25 * Math.sqrt(length))];
    for (let n = 1; n < coefficient.length; n++) {
      values.push(Math.sqrt(2 / n) * u * values[n - 1] - Math.sqrt((n - 1) / n) * (values[n - 2] ?? 0));
    }
    return values;
  });
  function motion(time: number) {
    const angle = omega * time;
    const meanX = Math.SQRT2 * length * (aRe * Math.cos(angle) + aIm * Math.sin(angle));
    const meanP = Math.SQRT2 / length * (aIm * Math.cos(angle) - aRe * Math.sin(angle));
    const classicalX = Math.sqrt(2 * energy / mass) / omega * Math.cos(angle);
    return {meanX, meanP, classicalX};
  }

  function frame(time: number) {
    const rotating = coefficient.map((c, n) => {
      const angle = -omega * (n + .5) * time;
      return {re: (c.re * Math.cos(angle) - c.im * Math.sin(angle)) / Math.sqrt(norm),
        im: (c.re * Math.sin(angle) + c.im * Math.cos(angle)) / Math.sqrt(norm)};
    });
    const real = basis.map(row => row.reduce((sum, value, n) => sum + value * rotating[n].re, 0));
    const imag = basis.map(row => row.reduce((sum, value, n) => sum + value * rotating[n].im, 0));
    const density = real.map((value, i) => value ** 2 + imag[i] ** 2);
    const phase = real.map((value, i) => density[i] * length > 1e-10 ? Math.atan2(imag[i], value) : NaN);
    const gridNorm = density.reduce((sum, value, i) => sum + value * (i === 0 || i === density.length - 1 ? .5 : 1), 0) * length / 20;
    return {real, imag, density, phase, ...motion(time), gridNorm};
  }

  return {x, length, energy, period: 2 * Math.PI / omega, frame, motion, omittedWeight: Math.max(0, 1 - norm)};
}

export function oscillatorSpectrum(omega: number, grid: number, count: number) {
  // In oscillator units u=x√(mω), H/ω = −½d²/du² + u²/2.
  const dx = 20 / (grid + 1);
  const potential = Array.from({length: grid}, (_, i) => .5 * ((i + 1) * dx - 10) ** 2);
  return dirichletEnergies(potential, dx, 1, count).map(energy => energy * omega);
}
