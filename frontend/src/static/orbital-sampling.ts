import { distribution, harmonic, interpolate, radial, random } from './math';

export interface OrbitalSampleState { n: number; l: number; m: number; basis: string }

/** Samples dimensionless coordinates r/a_eff and arg(ψ). Each prefix follows |ψ|². */
export function orbitalSampler(state: OrbitalSampleState, seed: number, radialDistribution = distribution(state.n, state.l)) {
  const { n, l, m, basis } = state;
  const { cdf, r: radii } = radialDistribution;
  const rng = random(seed);
  const angularMaximum = (2 * l + 1) / (2 * Math.PI);
  return (): [number, number, number, number] => {
    const r = interpolate(cdf, radii, rng());
    for (let attempt = 0; attempt < 10_000; attempt++) {
      const u = 2 * rng() - 1;
      const phi = 2 * Math.PI * rng();
      const [real, imag] = harmonic(l, m, u, phi, basis);
      if (rng() * angularMaximum > real ** 2 + imag ** 2) continue;
      const xy = r * Math.sqrt(1 - u * u);
      const amplitude = radial(n, l, r);
      return [xy * Math.cos(phi), xy * Math.sin(phi), r * u, Math.atan2(amplitude * imag, amplitude * real)];
    }
    throw new Error('Angular sampling did not converge.');
  };
}
