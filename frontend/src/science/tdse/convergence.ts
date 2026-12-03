import type { Frame, Setup } from './model';

/** Cubic interpolation of cell-centered periodic data or odd-extended wall data. */
function stencil(position: number, setup: Setup) {
  const u = (position - setup.x[0]) / setup.dx;
  const i = Math.floor(u), t = u - i;
  const weights = [-t*(t-1)*(t-2)/6, (t+1)*(t-1)*(t-2)/2,
    -(t+1)*t*(t-2)/2, (t+1)*t*(t-1)/6];
  const n = setup.x.length;
  return weights.map((weight,j) => {
    const index = i+j-1;
    if (setup.config.boundary !== 'hard-wall') return {index:(index+n)%n,weight};
    if (index===-1 || index===n) return {index:0,weight:0};
    if (index < -1) return {index:-2-index,weight:-weight};
    if (index > n) return {index:2*n-index,weight:-weight};
    return {index,weight};
  });
}

/** Compare the sampled complex states on the coarse grid with physical quadrature. */
export function compareFinal(base: Frame, coarse: Setup, refined: Frame, fine: Setup) {
  if (coarse.config.dimension !== fine.config.dimension || coarse.config.length !== fine.config.length ||
      coarse.config.boundary !== fine.config.boundary || coarse.x.length > fine.x.length ||
      Math.abs(base.time-refined.time) > 1e-10) throw new Error('Convergence runs must share their domain, boundary and final time.');
  const n = coarse.x.length, nf = fine.x.length, two = coarse.config.dimension===2;
  const stencils = coarse.x.map(x => stencil(x,fine));
  const real = new Float64Array(base.real.length), imag = new Float64Array(base.imag.length);
  const sameGrid = n === nf;
  let overlapR = 0, overlapI = 0, densityError = 0;
  for (let i = 0; i < real.length; i++) {
    let c = 0, d = 0;
    if (sameGrid) {
      c = refined.real[i]; d = refined.imag[i];
    } else {
      const rows = two ? stencils[Math.floor(i/n)] : [{index:0,weight:1}];
      for (const y of rows) for (const x of stencils[i % n]) {
        const j = y.index*nf+x.index, weight = y.weight*x.weight;
        c += weight*refined.real[j]; d += weight*refined.imag[j];
      }
    }
    real[i] = c; imag[i] = d;
    const a = base.real[i], b = base.imag[i];
    overlapR += a*c + b*d;
    overlapI += a*d - b*c;
    densityError += Math.abs(a*a + b*b - c*c - d*d);
  }
  const phase = Math.atan2(overlapI,overlapR), cosine = Math.cos(phase), sine = Math.sin(phase);
  let difference = 0;
  for (let i = 0; i < real.length; i++) {
    const a = base.real[i], b = base.imag[i];
    difference += (a*cosine - b*sine - real[i])**2 + (a*sine + b*cosine - imag[i])**2;
  }
  const cellVolume = coarse.dx ** coarse.config.dimension;
  return {waveError:Math.sqrt(difference*cellVolume),densityError:densityError*cellVolume,
    normDifference:Math.abs(base.norm-refined.norm),
    energyDifference:base.energy===null || refined.energy===null ? null : Math.abs(base.energy-refined.energy),
    globalPhase:phase};
}
