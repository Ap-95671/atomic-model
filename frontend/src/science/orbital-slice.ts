import { wave } from '../static/math';
import type { OrbitalSampleState } from '../static/orbital-sampling';

type Vector = [number, number, number];
const cross = ([x, y, z]: Vector, [a, b, c]: Vector): Vector => [y * c - z * b, z * a - x * c, x * b - y * a];
const unit = (v: Vector): Vector => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};

/** Sample |ψ|² on a square of side 2 × extent, measured in a₀. */
export function orbitalSlice(state: OrbitalSampleState, normal: Vector, offset: number, extent: number, lengthScale: number, size = 129) {
  const n = unit(normal);
  const u = unit(cross(Math.abs(n[2]) > 0.99 ? [0, 1, 0] : [0, 0, 1], n));
  const v = cross(n, u);
  const density = new Float64Array(size * size);
  const inverseVolume = 1 / lengthScale ** 3;
  let peak = 0;
  for (let row = 0; row < size; row++) {
    const y = extent * (1 - 2 * row / (size - 1));
    for (let col = 0; col < size; col++) {
      const x = extent * (2 * col / (size - 1) - 1);
      const point = [0, 1, 2].map(i => (n[i] * offset + u[i] * x + v[i] * y) / lengthScale);
      const [real, imag] = wave(state.n, state.l, state.m, state.basis, point);
      const value = (real * real + imag * imag) * inverseVolume;
      density[row * size + col] = value;
      peak = Math.max(peak, value);
    }
  }
  return { density, peak };
}
