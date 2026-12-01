/** Lowest eigenvalues of a 1D centered-difference Hamiltonian with Dirichlet walls. */
export function dirichletEnergies(potential: ArrayLike<number>, dx: number, mass: number, count: number) {
  if (!Number.isFinite(dx) || dx < .001 || !Number.isFinite(mass) || mass < .01 ||
      potential.length < 2 || potential.length > 2048 || !Number.isInteger(count) ||
      count < 1 || count > Math.min(16, potential.length)) throw new Error('Unsupported eigensolver dimensions.');
  const off = -.5 / (mass * dx ** 2);
  const diagonal = Array.from(potential, value => value - 2 * off);
  if (diagonal.some(value => !Number.isFinite(value))) throw new Error('Potential is nonfinite.');
  const radius = 2 * Math.abs(off);
  const lower = Math.min(...diagonal) - radius;
  const upper = Math.max(...diagonal) + radius;
  if (!Number.isFinite(upper - lower)) throw new Error('Potential range is too large.');

  // The number of negative LDLᵀ pivots equals the number of eigenvalues below energy.
  function below(energy: number) {
    let pivot = 0, countBelow = 0;
    const minimumPivot = Number.EPSILON * Math.max(1, Math.abs(off));
    for (const value of diagonal) {
      pivot = value - energy - (pivot === 0 ? 0 : off ** 2 / pivot);
      if (Math.abs(pivot) < minimumPivot) pivot = -minimumPivot;
      if (pivot < 0) countBelow++;
    }
    return countBelow;
  }

  return Array.from({length: count}, (_, index) => {
    let lo = lower, hi = upper;
    for (let step = 0; step < 64 && hi - lo > 1e-11 * Math.max(1, Math.abs(lo)); step++) {
      const mid = (lo + hi) / 2;
      if (mid === lo || mid === hi) break;
      if (below(mid) <= index) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  });
}

/** Partial pivoting preserves just one extra super-diagonal in tridiagonal elimination. */
function shiftedSolve(diagonal: number[], off: number, shift: number, rhs: Float64Array) {
  const d = diagonal.map(value => value - shift);
  const u = new Float64Array(rhs.length).fill(off);
  const uu = new Float64Array(rhs.length);
  for (let i = 0; i < rhs.length - 1; i++) {
    if (Math.abs(d[i]) >= Math.abs(off)) {
      const multiplier = off/d[i];
      d[i+1] -= multiplier*u[i];
      rhs[i+1] -= multiplier*rhs[i];
    } else {
      const multiplier = d[i]/off;
      const next = d[i+1];
      d[i] = off;
      d[i+1] = u[i] - multiplier*next;
      u[i] = next;
      if (i+2 < rhs.length) {
        uu[i] = u[i+1];
        u[i+1] = -multiplier*u[i+1];
      }
      const previous = rhs[i];
      rhs[i] = rhs[i+1];
      rhs[i+1] = previous - multiplier*rhs[i];
    }
  }
  for (let i = rhs.length-1; i >= 0; i--) {
    rhs[i] = (rhs[i] - u[i]*(rhs[i+1] ?? 0) - uu[i]*(rhs[i+2] ?? 0))/d[i];
  }
}

export function dirichletStates(potential: ArrayLike<number>, dx: number, mass: number, energies: number[]) {
  const off = -.5 / (mass * dx ** 2);
  const diagonal = Array.from(potential, value => value - 2 * off);
  const result: {state: Float64Array; residual: number}[] = [];
  for (const [level, energy] of energies.entries()) {
    const shift = energy - Math.max(1e-8, Math.abs(energy) * 1e-9, Number.EPSILON*Math.abs(off)*32);
    const state = Float64Array.from(diagonal, (_,i) => Math.sin((level+1)*(i+1)*Math.PI/(diagonal.length+1)) +
      .05*Math.cos((i+1)*1.61803398875));
    for (let step = 0; step < 8; step++) {
      shiftedSolve(diagonal,off,shift,state);
      for (const previous of result) {
        const projection = state.reduce((sum,value,i)=>sum+value*previous.state[i],0)*dx;
        for (let i=0;i<state.length;i++) state[i] -= projection*previous.state[i];
      }
      const norm = Math.sqrt(state.reduce((sum,value) => sum+value**2,0)*dx);
      if (!Number.isFinite(norm) || norm===0) throw new Error('Dirichlet inverse iteration failed to normalize.');
      for (let i=0;i<state.length;i++) state[i] /= norm;
    }
    const residual = Math.sqrt(state.reduce((sum,value,i) => sum +
      ((diagonal[i]-energy)*value + off*((state[i-1] ?? 0)+(state[i+1] ?? 0))) ** 2,0) * dx);
    result.push({state,residual});
  }
  return result;
}

export function dirichletGroundState(potential: ArrayLike<number>, dx: number, energy: number) {
  return dirichletStates(potential,dx,1,[energy])[0];
}

/** Tensor-product Dirichlet states for additive V(x,y), with explicit separability check. */
export function separableDirichletStates(potential: Float64Array, n: number, dx: number, mass: number, count: number) {
  const vx = potential.slice(0,n);
  const vy = Float64Array.from({length:n},(_,i)=>potential[i*n]-potential[0]);
  const scale = potential.reduce((maximum,value) => Math.max(maximum,Math.abs(value)),1);
  let mismatch = 0;
  for (let i=0;i<potential.length;i++) mismatch = Math.max(mismatch,Math.abs(potential[i]-vx[i%n]-vy[Math.floor(i/n)]));
  if (mismatch > 1e-10*scale) return null;
  const ex = dirichletEnergies(vx,dx,mass,count), ey = dirichletEnergies(vy,dx,mass,count);
  const sx = dirichletStates(vx,dx,mass,ex), sy = dirichletStates(vy,dx,mass,ey);
  return ex.flatMap((a,i) => ey.map((b,j) => ({energy:a+b,i,j})))
    .sort((a,b)=>a.energy-b.energy).slice(0,count).map(({energy,i,j}) => ({
      energy, indices:[i,j], residual:sx[i].residual+sy[j].residual+mismatch,
      state:Float32Array.from({length:n*n},(_,k)=>sx[i].state[k%n]*sy[j].state[Math.floor(k/n)]),
    }));
}
