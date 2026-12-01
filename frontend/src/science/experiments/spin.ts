import { random } from '../../static/math';

export type Vector = [number, number, number];
export const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function axis(thetaDeg: number, phiDeg: number): Vector {
  if (!Number.isFinite(thetaDeg) || thetaDeg < 0 || thetaDeg > 180 ||
      !Number.isFinite(phiDeg) || phiDeg < -360 || phiDeg > 360) throw new Error('Measurement angles are out of range.');
  const theta = thetaDeg * Math.PI / 180, phi = phiDeg * Math.PI / 180;
  return [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];
}

export const stateNames = ['phi-plus', 'phi-minus', 'psi-plus', 'psi-minus', 'product'] as const;
export type SpinState = typeof stateNames[number];
const amplitude = Math.SQRT1_2;
const states: Record<SpinState, number[]> = {
  'phi-plus': [amplitude, 0, 0, amplitude],
  'phi-minus': [amplitude, 0, 0, -amplitude],
  'psi-plus': [0, amplitude, amplitude, 0],
  'psi-minus': [0, amplitude, -amplitude, 0],
  product: [1, 0, 0, 0],
};
// Pauli I, X, Y, Z. Each entry stores the real and imaginary parts.
const pauli = [
  [[[1, 0], [0, 0]], [[0, 0], [1, 0]]],
  [[[0, 0], [1, 0]], [[1, 0], [0, 0]]],
  [[[0, 0], [0, -1]], [[0, 1], [0, 0]]],
  [[[1, 0], [0, 0]], [[0, 0], [-1, 0]]],
];
const indices = [0, 1, 2, 3];

export function twoQubits(state: SpinState, noise: number) {
  if (!stateNames.includes(state) || !Number.isFinite(noise) || noise < 0 || noise > 1) {
    throw new Error('Choose a supported state and depolarizing fraction from 0 to 1.');
  }
  const v = states[state];
  const density = indices.map(i => indices.map(j => (1 - noise) * v[i] * v[j] + (i === j ? noise / 4 : 0)));
  const expectation = (i: number, j: number) => density.reduce((sum, row, a) =>
    sum + row.reduce((subtotal, element, b) => {
      const [ar, ai] = pauli[i][b >> 1][a >> 1], [br, bi] = pauli[j][b & 1][a & 1];
      return subtotal + element * (ar * br - ai * bi);
    }, 0), 0);
  const components = [1, 2, 3];
  const localA = components.map(i => expectation(i, 0)) as Vector;
  const localB = components.map(i => expectation(0, i)) as Vector;
  const correlation = components.map(i => components.map(j => expectation(i, j)) as Vector);
  return {density, localA, localB, correlation};
}

export function jointSpin(state: ReturnType<typeof twoQubits>, a: Vector, b: Vector) {
  const marginalA = dot(state.localA, a), marginalB = dot(state.localB, b);
  const correlation = dot(a, state.correlation.map(row => dot(row, b)) as Vector);
  const outcomes = [1, -1].flatMap(left => [1, -1].map(right => ({
    left, right, p: Math.max(0, (1 + left * marginalA + right * marginalB + left * right * correlation) / 4),
  })));
  return {outcomes, correlation, marginalA: (1 + marginalA) / 2, marginalB: (1 + marginalB) / 2};
}

export function sampleOutcomes(probabilities: number[], shots: number, seed: number) {
  if (!Number.isInteger(shots) || shots < 1 || shots > 10000 || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error('Use 1–10000 trials and a 32-bit unsigned seed.');
  }
  const rand = random(seed), counts = probabilities.map(() => 0);
  const cdf = probabilities.map((_, i) => probabilities.slice(0, i + 1).reduce((a, b) => a + b, 0));
  for (let s = 0; s < shots; s++) {
    const randDraw = rand();
    const index = cdf.findIndex(p => randDraw < p);
    counts[index < 0 ? counts.length - 1 : index]++;
  }
  return counts;
}

export function sequentialSpin(initial: Vector, axes: Vector[]) {
  if (axes.length < 1 || axes.length > 3) throw new Error('Choose one to three spin analyzers.');
  let paths = [{state: initial, outcomes: [] as number[], p: 1}];
  for (const analyzer of axes) {
    paths = paths.flatMap(path => [1, -1].map(sign => ({
      state: analyzer.map(c => sign * c) as Vector,
      outcomes: [...path.outcomes, sign],
      p: path.p * Math.min(1, Math.max(0, (1 + sign * dot(path.state, analyzer)) / 2)),
    })));
  }
  return paths;
}
