import { orbitalSlice } from '../science/orbital-slice';
import type { OrbitalSampleState } from '../static/orbital-sampling';

export function renderDensitySlice(figure: HTMLElement, state: OrbitalSampleState, normal: [number, number, number], offset: number, extent: number, scale: number) {
  const canvas = figure.querySelector('canvas')!;
  const context = canvas.getContext('2d')!;
  const size = canvas.width;
  const { density, peak } = orbitalSlice(state, normal, offset, extent, scale, size);
  const image = context.createImageData(size, size);
  for (let i = 0; i < density.length; i++) {
    const value = peak && density[i] > 0 ? Math.max(0, 1 + Math.log10(density[i] / peak) / 5) : 0;
    image.data[i * 4] = 10 + value ** 2 * 185;
    image.data[i * 4 + 1] = 19 + value * 219;
    image.data[i * 4 + 2] = 30 + value * 213;
    image.data[i * 4 + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  figure.querySelector('figcaption')!.textContent = `|ψ|² in a₀⁻³ · u and v span ±${Number(extent.toPrecision(4))} a₀ in the plane · offset ${Number(offset.toPrecision(4))} a₀ along its normal. ` +
    (peak ? `Log color scale from ${(peak * 1e-5).toExponential(3)} to ${peak.toExponential(3)} a₀⁻³. Dark pixels include lower densities.` : 'Density is zero at all sampled positions.');
  figure.hidden = false;
}
