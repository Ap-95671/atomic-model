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

/** Inverse iteration below the smallest eigenvalue of the same tridiagonal matrix. */
export function dirichletGroundState(potential: ArrayLike<number>, dx: number, energy: number) {
  const off = -.5 / dx ** 2;
  const shift = energy - Math.max(1e-8, Math.abs(energy) * 1e-9);
  const n = potential.length;
  const diagonal = Array.from(potential, value => value - 2 * off);
  const pivot = new Float64Array(n), upper = new Float64Array(n), state = new Float64Array(n).fill(1);
  for (let i = 0; i < n; i++) {
    pivot[i] = diagonal[i] - shift - off * (upper[i - 1] ?? 0);
    upper[i] = off / pivot[i];
  }
  for (let step = 0; step < 6; step++) {
    for (let i = 0; i < n; i++) state[i] = (state[i] - off * (state[i - 1] ?? 0)) / pivot[i];
    for (let i = n - 2; i >= 0; i--) state[i] -= upper[i] * state[i + 1];
    const norm = Math.sqrt(state.reduce((sum,value) => sum + value ** 2,0) * dx);
    for (let i = 0; i < n; i++) state[i] /= norm;
  }
  const residual = Math.sqrt(state.reduce((sum,value,i) => sum +
    ((diagonal[i]-energy)*value + off*((state[i-1] ?? 0)+(state[i+1] ?? 0))) ** 2,0) * dx);
  return {state,residual};
}
