import { parseLayers } from '../experiments/scattering';
import { fftPlan } from './fft';
import { cayley } from './cayley';
import { dirichletEnergies, dirichletStates, separableDirichletStates } from './eigen';
import { samplePotential, type Frame, type Setup, type Result } from './model';

/** Snapshots are Float32 transfers. Internal evolution and integrals use Float64. */
export function* propagate(setup: Setup): Generator<Frame, Result> {
  const { config: c, dx, dt, steps, x } = setup;
  const mass = c.mass ?? 1;
  const interactionWidth=c.potential==='layers'?parseLayers(c.layers??'').reduce((sum,layer)=>sum+layer.width,0):c.width;
  const n = c.grid, ny = c.dimension === 2 ? n : 1, size = n * ny, dv = dx ** c.dimension;
  const r = new Float64Array(size), m = new Float64Array(size);
  const base = samplePotential(setup), potential = new Float64Array(size);
  const damping = new Float64Array(size);
  const k = x.map((_, i) => 2 * Math.PI * (i < n / 2 ? i : i - n) / c.length);
  const fft = fftPlan(n);
  const crank = cayley(n, dx, dt, mass);
  const kr = new Float64Array(size), ki = new Float64Array(size);
  const workR = new Float64Array(size), workI = new Float64Array(size);
  const vr = new Float64Array(size), vi = new Float64Array(size);
  const transform = (real: Float64Array, imag: Float64Array, inverse: boolean) => {
    for (let y = 0; y < ny; y++) fft(real, imag, inverse, y * n, 1);
    if (ny > 1) for (let j = 0; j < n; j++) fft(real, imag, inverse, j, n);
  };
  const layer = (coord: number) => Math.max(0, (Math.abs(coord) / (c.length / 2) - .72) / .28) ** 4;
  let initialNorm = 0;
  for (let i = 0; i < size; i++) {
    const xx = x[i % n], yy = ny === 1 ? 0 : x[Math.floor(i / n)];
    damping[i] = c.boundary === 'absorbing' ? 4 * (layer(xx) + layer(yy)) : 0;
    const kinetic = (k[i % n] ** 2 + (ny > 1 ? k[Math.floor(i / n)] ** 2 : 0)) / (2 * mass);
    kr[i] = Math.cos(kinetic * dt); ki[i] = -Math.sin(kinetic * dt);
    const amplitude = c.initial === 'box' ? Math.cos(Math.PI * xx / c.length) :
      Math.exp(-((xx - c.center) ** 2 + (ny > 1 ? (yy - c.centerY) ** 2 : 0)) / (4 * c.sigma ** 2));
    const angle = c.initial === 'box' ? 0 : c.momentum * xx + c.momentumY * yy;
    r[i] = amplitude * Math.cos(angle); m[i] = amplitude * Math.sin(angle);
    initialNorm += amplitude ** 2 * dv;
  }
  const normalization = Math.sqrt(initialNorm);
  for (let i = 0; i < size; i++) { r[i] /= normalization; m[i] /= normalization; }

  const updatePotential = (time: number) => {
    const field = c.field * Math.cos(c.frequency * time);
    for (let i = 0; i < size; i++) potential[i] = base[i] + field * x[i % n];
  };
  const multiply = (ar: Float64Array, ai: Float64Array) => {
    for (let i = 0; i < size; i++) {
      const real = r[i] * ar[i] - m[i] * ai[i];
      m[i] = r[i] * ai[i] + m[i] * ar[i];
      r[i] = real;
    }
  };
  const step = (time: number) => {
    updatePotential(time + dt / 2);
    if (c.method === 'cn') { crank(r, m, potential); return; }
    for (let i = 0; i < size; i++) {
      const decay = Math.exp(-damping[i] * dt / 2), angle = -potential[i] * dt / 2;
      vr[i] = decay * Math.cos(angle); vi[i] = decay * Math.sin(angle);
    }
    multiply(vr, vi);
    transform(r, m, false);
    multiply(kr, ki);
    transform(r, m, true);
    multiply(vr, vi);
  };

  const snapshot = (time: number): Frame => {
    updatePotential(time);
    let norm = 0, energy = 0, px = 0, py = 0, positionX = 0, positionY = 0, edge = 0, high = 0;
    let left = 0, interaction = 0, right = 0;
    const current = new Float32Array(size);
    const hard = c.boundary === 'hard-wall';
    for (let i = 0; i < size; i++) {
      const column = i % n, row = Math.floor(i / n);
      const xx = x[column], yy = ny > 1 ? x[row] : 0;
      const weight = (r[i] ** 2 + m[i] ** 2) * dv;
      norm += weight; positionX += xx * weight; positionY += yy * weight; energy += potential[i] * weight;
      if (Math.max(Math.abs(xx), Math.abs(yy)) > .4 * c.length) edge += weight;
      if (xx < -interactionWidth / 2) left += weight; else if (xx > interactionWidth / 2) right += weight; else interaction += weight;
      const next = column + 1 < n ? i + 1 : i - n + 1;
      const previous = column > 0 ? i - 1 : i + n - 1;
      const nextR = hard && column === n - 1 ? 0 : r[next], nextI = hard && column === n - 1 ? 0 : m[next];
      const previousR = hard && column === 0 ? 0 : r[previous], previousI = hard && column === 0 ? 0 : m[previous];
      const momentum = (r[i] * (nextI - previousI) - m[i] * (nextR - previousR)) / (2 * dx);
      current[i] = momentum/mass;
      if (hard) {
        px += momentum * dv;
        energy += (r[i] * (2 * r[i] - nextR - previousR) + m[i] * (2 * m[i] - nextI - previousI)) * dv / (2 * mass * dx ** 2);
      }
    }
    if (!hard) {
      workR.set(r); workI.set(m); transform(workR, workI, false);
      for (let i = 0; i < size; i++) {
        const kx = k[i % n], ky = ny > 1 ? k[Math.floor(i / n)] : 0;
        const weight = (workR[i] ** 2 + workI[i] ** 2) * dv / size;
        px += kx * weight; py += ky * weight; energy += (kx * kx + ky * ky) * weight / (2 * mass);
        if (Math.max(Math.abs(kx), Math.abs(ky)) * dx > .7 * Math.PI) high += weight;
      }
    }
    const surviving = norm > 1e-12;
    return {
      time, norm, energy: surviving ? energy / norm : null,
      position: surviving ? (ny > 1 ? [positionX / norm, positionY / norm] : [positionX / norm]) : [],
      momentum: surviving ? (ny > 1 ? [px / norm, py / norm] : [px / norm]) : [],
      edge, highMomentum: hard ? null : high, left, interaction, right,
      real: Float32Array.from(r), imag: Float32Array.from(m), current,
    };
  };

  const count = Math.min(steps + 1, 41);
  let previousStep = 0, initialEnergy: number | null = null;
  let maxNormError = 0, maxEnergyChange = 0, maxEdge = 0, maxHigh = 0, previousNorm = 1;
  const conservative = c.boundary !== 'absorbing';
  const staticH = conservative && (c.field === 0 || c.frequency === 0);
  for (let index = 0; index < count; index++) {
    const target = Math.round(index * steps / (count - 1));
    for (let s = previousStep; s < target; s++) step(s * dt);
    previousStep = target;
    const frame = snapshot(target * dt);
    if (!Number.isFinite(frame.norm) || frame.energy !== null && !Number.isFinite(frame.energy)) {
      throw new Error('The propagation produced a nonfinite result.');
    }
    maxNormError = Math.max(maxNormError, conservative ? Math.abs(frame.norm - 1) : frame.norm - previousNorm);
    if (maxNormError > 1e-7) throw new Error('Propagation failed the norm tolerance.');
    previousNorm = frame.norm;
    initialEnergy ??= frame.energy;
    if (staticH && frame.energy !== null && initialEnergy !== null) maxEnergyChange = Math.max(maxEnergyChange, Math.abs(frame.energy - initialEnergy));
    maxEdge = Math.max(maxEdge, frame.edge);
    maxHigh = Math.max(maxHigh, frame.highMomentum ?? 0);
    yield frame;
  }
  const warnings = [];
  if (maxEdge > .001 && c.boundary === 'periodic') warnings.push('Edge population exceeded 0.1% at a recorded frame. Periodic wraparound can contaminate the solution.');
  if (maxEdge > .001 && c.boundary === 'absorbing') warnings.push('The packet entered the finite absorbing layer. It can still reflect or reach the periodic edge.');
  if (maxHigh > .001) warnings.push('High spatial frequencies exceeded 0.1% of the initial probability. Refine the grid to check aliasing.');
  if (maxEnergyChange > .01 && staticH) warnings.push('Energy drift exceeded 0.01 Hartree at a recorded frame. Refine the time step and grid.');
  if (c.method === 'cn' && dt / (mass * dx ** 2) > .5) warnings.push('The time step poorly resolves the highest finite-difference frequencies. Check phase convergence.');
  let eigen: Result['eigen'], eigen2d: Result['eigen2d'];
  if (staticH && c.boundary === 'hard-wall') {
    updatePotential(0);
    const energies = dirichletEnergies(potential,dx,mass,6);
    const states = dirichletStates(potential,dx,mass,energies);
    eigen = {energies,...states[0],states};
  }
  if (c.dimension===2 && c.stationary2d) {
    if (c.field!==0 && c.frequency!==0) {
      warnings.push('The stationary 2D spectrum requires time-independent driving.');
    } else {
      const wallDx=c.length/(n+1);
      const wallX=Array.from({length:n},(_,i)=>(i+1)*wallDx-c.length/2);
      const wallPotential=samplePotential({...setup,x:wallX,dx:wallDx});
      for (let i=0;i<wallPotential.length;i++) wallPotential[i]+=c.field*wallX[i%n];
      const states=separableDirichletStates(wallPotential,n,wallDx,mass,6);
      if (states) eigen2d={dx:wallDx,states};
      else warnings.push('This 2D potential does not separate into Vₓ(x) + Vᵧ(y). The stationary comparison is unavailable.');
    }
  }
  return {setup, maxNormError, maxEnergyChange: staticH ? maxEnergyChange : null, warnings, potential:base, eigen, eigen2d};
}
