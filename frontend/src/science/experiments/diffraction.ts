import { random } from '../../static/math';
import { ELECTRON_REST_EV as electronRestEv, HC_EV_NM as hcEvNm } from '../units';

export interface DiffractionConfig {
  particle: 'photon' | 'electron';
  mode: 'coherent' | 'tagged' | 'rays';
  slits: 1 | 2;
  wavelengthNm: number;
  kineticEv: number;
  widthUm: number;
  separationUm: number;
  distanceM: number;
  overlap: number;
}

const sinc = (x: number) => x === 0 ? 1 : Math.sin(x) / x;

export function diffraction(config: DiffractionConfig) {
  const {particle, mode, slits, wavelengthNm, kineticEv, widthUm, separationUm, distanceM, overlap} = config;
  if (!['photon', 'electron'].includes(particle) || !['coherent', 'tagged', 'rays'].includes(mode) ||
      ![1, 2].includes(slits)) throw new Error('Choose a supported particle, aperture and propagation model.');
  const ranges = [[widthUm,.01,1000],[distanceM,.01,100],
    particle==='photon' ? [wavelengthNm,.1,2000] : [kineticEv,.01,10000]];
  if (slits===2) ranges.push([separationUm,.01,10000]);
  if (slits===2 && mode==='coherent') ranges.push([overlap,0,1]);
  if (ranges.some(([value,low,high]) => !Number.isFinite(value) || value < low || value > high)) {
    throw new Error('Diffraction parameters are outside the supported ranges.');
  }
  if (slits === 2 && (separationUm < widthUm || separationUm > 40 * widthUm)) {
    throw new Error('Choose a slit separation between one and forty slit widths.');
  }

  const wavelength = particle === 'photon' ? wavelengthNm : hcEvNm / Math.sqrt(kineticEv * (kineticEv + 2 * electronRestEv));
  const energyEv = particle === 'photon' ? hcEvNm / wavelength : kineticEv;
  const width = widthUm * .001; // mm
  const separation = slits === 2 ? separationUm * .001 : 0;
  const distance = distanceM * 1000;
  const wavelengthMm = wavelength * 1e-6;
  const halfScreen = Math.max((separation + width) * .6, distance * Math.min(.1, 4 * wavelengthMm / width));
  const fresnel = ((separation + width) / 2) ** 2 / (wavelengthMm * distance);
  const visibility = slits===2 && mode==='coherent' ? overlap : 0;
  const x = Array.from({length: 2049}, (_, i) => (i / 1024 - 1) * halfScreen);
  const dx = x[1] - x[0];
  const envelope = x.map(position => sinc(Math.PI * width * position / (wavelengthMm * distance)) ** 2);
  const incoherent = envelope.map(value => slits === 2 ? value / 2 : value);
  const intensity = incoherent.map((value, i) => slits === 2 ?
    value * (1 + visibility * Math.cos(2 * Math.PI * separation * x[i] / (wavelengthMm * distance))) : value);
  const cdf = [0];
  for (let i = 1; i < x.length; i++) cdf.push(cdf[i - 1] + (intensity[i - 1] + intensity[i]) * dx / 2);
  const area = cdf.at(-1)!;
  const probability = intensity.map(value => value / area);
  const centers = slits === 1 ? [0] : [-separation / 2, separation / 2];
  const rayPaths = centers.map(center => ({
    x: [center - width / 2, center - width / 2, center + width / 2, center + width / 2],
    y: [0, 1 / (slits * width), 1 / (slits * width), 0],
  }));
  return {x, dx, intensity, incoherent, probability, cdf, area, centers, width, rayPaths,
    halfScreen, fresnel, wavelength, energyEv, visibility};
}

export function sampleDiffraction(config: DiffractionConfig, model: ReturnType<typeof diffraction>, count: number, seed: number) {
  if (!Number.isInteger(count) || count < 1 || count > 6000 || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error('Use 1–6000 detections and a 32-bit unsigned seed.');
  }
  const rand = random(seed);
  return Array.from({length: count}, () => {
    let position: number;
    if (config.mode === 'rays') {
      position = model.centers[Math.floor(rand() * model.centers.length)] + model.width * (rand() - .5);
    } else {
      const draw = rand() * model.area;
      let lo = 0, hi = model.x.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >>> 1;
        if (model.cdf[mid] <= draw) lo = mid;
        else hi = mid;
      }
      const start = model.intensity[lo], stop = model.intensity[hi];
      const mass = (draw - model.cdf[lo]) / model.dx;
      // Stable inverse of the integral of a linear intensity segment.
      const sum = start + Math.sqrt(Math.max(0, start ** 2 + 2 * (stop - start) * mass));
      position = model.x[lo] + model.dx * (sum === 0 ? 0 : 2 * mass / sum);
    }
    return {position, vertical: rand()};
  });
}
